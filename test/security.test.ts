import { after, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { NextRequest } from "next/server";
import {
  ADMIN_GATE_HEADER,
  computeAdminGateToken,
  getConfiguredAdminPanelPath,
  isDirectAdminPageRequest,
  isSecretAdminRouteRequest,
  validateAdminPanelPath,
  verifyAdminGateToken,
} from "../src/lib/admin-route";
import { proxy } from "../src/proxy";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getAdminCookieOptions,
  resetSessionRevocationStoreForTests,
  revokeAdminSessionToken,
  verifyAdminSecret,
  verifyAdminSessionToken,
} from "../src/lib/admin-auth";
import {
  CmsConflictError,
  getStorageDiagnostics,
  saveCmsDraft,
} from "../src/lib/cms-store";
import {
  MAX_PDF_DECOMPRESSED_STREAM_BYTES,
  MAX_RAG_UPLOAD_BYTES,
  UploadValidationError,
  extractTextFromPdfBuffer,
  parseValidatedRagUpload,
} from "../src/lib/document-parser";
import {
  clearRagDocumentCacheForTests,
  deleteRagDocument,
  getRagParseCountForTests,
  readRagDocuments,
  saveRagDocument,
} from "../src/lib/portfolio-store";
import { portfolioSchema } from "../src/lib/portfolio-schema";
import {
  RATE_LIMIT_RULES,
  checkRateLimit,
  getClientIp,
  resetRateLimitStoreForTests,
} from "../src/lib/rate-limit";
import { buildSecurityHeaders } from "../src/lib/security-headers";
import { defaultProfile } from "../src/data/profile";
import { POST as loginPost, DELETE as logoutDelete } from "../src/app/api/admin/session/route";
import { GET as portfolioGet, POST as portfolioPost } from "../src/app/api/admin/portfolio/route";
import { POST as backupPost } from "../src/app/api/admin/backup/route";
import {
  GET as messagesGet,
  PATCH as messagesPatch,
  DELETE as messagesDelete,
} from "../src/app/api/admin/messages/route";
import { POST as ragUploadPost } from "../src/app/api/admin/rag-upload/route";
import { POST as contactPost } from "../src/app/api/contact/route";
import { POST as assistantPost } from "../src/app/api/assistant/route";
import { POST as chatPost } from "../src/app/api/chat/route";

const ORIG_ENV = {
  ADMIN_SECRET: process.env.ADMIN_SECRET,
  ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
  ADMIN_PANEL_PATH: process.env.ADMIN_PANEL_PATH,
  DISABLE_SECURITY_LOGS: process.env.DISABLE_SECURITY_LOGS,
};

function restoreEnvVar(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
}

function makeJsonRequest(
  url: string,
  method: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Stage 4 - Security Engineering & Hardening", () => {
  beforeEach(async () => {
    process.env.ADMIN_SECRET = "test-strong-admin-secret-value-12345";
    process.env.ADMIN_SESSION_SECRET = "test-session-signing-secret-value-67890";
    process.env.DISABLE_SECURITY_LOGS = "1";
    await resetRateLimitStoreForTests();
    await resetSessionRevocationStoreForTests();
  });

  after(async () => {
    await resetRateLimitStoreForTests();
    await resetSessionRevocationStoreForTests();
    restoreEnvVar("ADMIN_SECRET", ORIG_ENV.ADMIN_SECRET);
    restoreEnvVar("ADMIN_SESSION_SECRET", ORIG_ENV.ADMIN_SESSION_SECRET);
    restoreEnvVar("ADMIN_PANEL_PATH", ORIG_ENV.ADMIN_PANEL_PATH);
    restoreEnvVar("DISABLE_SECURITY_LOGS", ORIG_ENV.DISABLE_SECURITY_LOGS);
  });

  describe("1. Admin Authentication & Signed HMAC Sessions", () => {
    it("verifies valid admin secrets and rejects incorrect secrets", () => {
      assert.equal(verifyAdminSecret("test-strong-admin-secret-value-12345"), true);
      assert.equal(verifyAdminSecret("wrong-secret"), false);
      assert.equal(verifyAdminSecret(""), false);
    });

    it("issues and validates HMAC-SHA256 signed session tokens without exposing raw ADMIN_SECRET", async () => {
      const token = createAdminSessionToken();
      assert.ok(!token.includes(process.env.ADMIN_SECRET!));
      assert.equal(token.split(".").length, 3);

      const verified = await verifyAdminSessionToken(token);
      assert.equal(verified.valid, true);
      if (verified.valid) {
        assert.equal(verified.payload.sub, "admin");
        assert.ok(verified.payload.exp > verified.payload.iat);
      }

      // Raw ADMIN_SECRET must never be accepted as a session token
      const rawRes = await verifyAdminSessionToken(process.env.ADMIN_SECRET);
      assert.equal(rawRes.valid, false);
    });

    it("rejects expired, tampered, and malformed session tokens", async () => {
      const token = createAdminSessionToken(60, Date.now() - 120_000);
      const expired = await verifyAdminSessionToken(token);
      assert.equal(expired.valid, false);
      if (!expired.valid) assert.equal(expired.reason, "expired_token");

      const validToken = createAdminSessionToken();
      const [ver, payload, sig] = validToken.split(".");
      const tamperedPayload = Buffer.from(
        JSON.stringify({ sub: "admin", iat: 1, exp: 9999999999, jti: "tampered-id" }),
      ).toString("base64url");
      const tamperedRes = await verifyAdminSessionToken(`${ver}.${tamperedPayload}.${sig}`);
      assert.equal(tamperedRes.valid, false);

      const tamperedSigRes = await verifyAdminSessionToken(`${ver}.${payload}.${sig.slice(0, -2)}AA`);
      assert.equal(tamperedSigRes.valid, false);

      const malformedRes = await verifyAdminSessionToken("not-a-valid-token");
      assert.equal(malformedRes.valid, false);
    });

    it("invalidates session tokens on logout via revocation", async () => {
      const loginRes = await loginPost(
        makeJsonRequest(
          "http://localhost:3000/api/admin/session",
          "POST",
          { secret: process.env.ADMIN_SECRET },
          { Origin: "http://localhost:3000", "x-forwarded-for": "10.0.0.10" },
        ),
      );
      assert.equal(loginRes.status, 200);

      const setCookie = loginRes.headers.get("set-cookie") || "";
      assert.ok(setCookie.includes(`${ADMIN_SESSION_COOKIE}=`));
      assert.ok(!setCookie.includes(process.env.ADMIN_SECRET!));
      assert.ok(setCookie.toLowerCase().includes("httponly"));

      const match = setCookie.match(new RegExp(`${ADMIN_SESSION_COOKIE}=([^;]+)`));
      assert.ok(match);
      const sessionCookieValue = decodeURIComponent(match[1]);

      const beforeLogout = await portfolioGet(
        new Request("http://localhost:3000/api/admin/portfolio", {
          headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${sessionCookieValue}` },
        }),
      );
      assert.equal(beforeLogout.status, 200);

      const logoutRes = await logoutDelete(
        new Request("http://localhost:3000/api/admin/session", {
          method: "DELETE",
          headers: {
            Origin: "http://localhost:3000",
            Cookie: `${ADMIN_SESSION_COOKIE}=${sessionCookieValue}`,
          },
        }),
      );
      assert.equal(logoutRes.status, 200);

      // Reusing the old signed cookie after logout must fail
      const afterLogout = await portfolioGet(
        new Request("http://localhost:3000/api/admin/portfolio", {
          headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${sessionCookieValue}` },
        }),
      );
      assert.equal(afterLogout.status, 401);

      await revokeAdminSessionToken(sessionCookieValue);
    });
  });

  describe("2. Unauthorized Access to Admin APIs", () => {
    it("rejects unauthenticated requests across all admin endpoints", async () => {
      const sameOrigin = { Origin: "http://localhost:3000" };

      assert.equal(
        (await portfolioGet(new Request("http://localhost:3000/api/admin/portfolio"))).status,
        401,
      );
      assert.equal(
        (
          await portfolioPost(
            makeJsonRequest("http://localhost:3000/api/admin/portfolio", "POST", defaultProfile, sameOrigin),
          )
        ).status,
        401,
      );
      assert.equal(
        (await messagesGet(new Request("http://localhost:3000/api/admin/messages"))).status,
        401,
      );
      assert.equal(
        (
          await messagesPatch(
            makeJsonRequest(
              "http://localhost:3000/api/admin/messages",
              "PATCH",
              { id: "1", read: true },
              sameOrigin,
            ),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await messagesDelete(
            new Request("http://localhost:3000/api/admin/messages?id=1", {
              method: "DELETE",
              headers: sameOrigin,
            }),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await ragUploadPost(
            new Request("http://localhost:3000/api/admin/rag-upload", {
              method: "POST",
              headers: sameOrigin,
            }),
          )
        ).status,
        401,
      );
    });
  });

  describe("3. Rate Limiting (Login, Contact, AI Assistant)", () => {
    it("throttles repeated login attempts on /api/admin/session", async () => {
      for (let i = 0; i < 5; i++) {
        const res = await loginPost(
          makeJsonRequest(
            "http://localhost:3000/api/admin/session",
            "POST",
            { secret: "wrong-guess" },
            { "x-forwarded-for": "203.0.113.5" },
          ),
        );
        assert.equal(res.status, 401);
      }

      const limited = await loginPost(
        makeJsonRequest(
          "http://localhost:3000/api/admin/session",
          "POST",
          { secret: process.env.ADMIN_SECRET },
          { "x-forwarded-for": "203.0.113.5" },
        ),
      );
      assert.equal(limited.status, 429);
      assert.ok(Number(limited.headers.get("retry-after")) >= 1);
    });

    it("throttles /api/contact after 5 requests per IP", async () => {
      for (let i = 0; i < 5; i++) {
        const res = await contactPost(
          makeJsonRequest(
            "http://localhost:3000/api/contact",
            "POST",
            { name: "", email: "invalid", message: "" },
            { "x-forwarded-for": "203.0.113.9" },
          ),
        );
        assert.equal(res.status, 400);
      }

      const limited = await contactPost(
        makeJsonRequest(
          "http://localhost:3000/api/contact",
          "POST",
          { name: "Alice", email: "alice@example.com", message: "Hello" },
          { "x-forwarded-for": "203.0.113.9" },
        ),
      );
      assert.equal(limited.status, 429);
    });

    it("throttles /api/assistant and /api/chat under a shared quota", async () => {
      for (let i = 0; i < 20; i++) {
        const endpoint = i % 2 === 0 ? assistantPost : chatPost;
        const res = await endpoint(
          makeJsonRequest(
            "http://localhost:3000/api/assistant",
            "POST",
            { question: "" },
            { "x-forwarded-for": "203.0.113.15" },
          ),
        );
        assert.equal(res.status, 400);
      }

      const limitedAssistant = await assistantPost(
        makeJsonRequest(
          "http://localhost:3000/api/assistant",
          "POST",
          { question: "Who is Siham?" },
          { "x-forwarded-for": "203.0.113.15" },
        ),
      );
      assert.equal(limitedAssistant.status, 429);

      const limitedChat = await chatPost(
        makeJsonRequest(
          "http://localhost:3000/api/chat",
          "POST",
          { question: "Who is Siham?" },
          { "x-forwarded-for": "203.0.113.15" },
        ),
      );
      assert.equal(limitedChat.status, 429);
    });
  });

  describe("4. File Upload Validation & PDF Extraction", () => {
    it("rejects unsupported extensions, path traversal filenames, binary disguised as txt, and oversized uploads", async () => {
      assert.throws(
        () =>
          parseValidatedRagUpload({
            fileName: "payload.html",
            mimeType: "text/html",
            buffer: Buffer.from("<script>alert(1)</script>"),
          }),
        UploadValidationError,
      );

      assert.throws(
        () =>
          parseValidatedRagUpload({
            fileName: "../../etc/passwd.txt",
            mimeType: "text/plain",
            buffer: Buffer.from("root:x:0:0"),
          }),
        UploadValidationError,
      );

      assert.throws(
        () =>
          parseValidatedRagUpload({
            fileName: "fake.txt",
            mimeType: "text/plain",
            buffer: Buffer.from([0x00, 0xff, 0xfe, 0x01]),
          }),
        UploadValidationError,
      );

      assert.throws(
        () =>
          parseValidatedRagUpload({
            fileName: "fake.pdf",
            mimeType: "application/pdf",
            buffer: Buffer.from("not actually a pdf"),
          }),
        UploadValidationError,
      );

      const token = createAdminSessionToken();
      const form = new FormData();
      const huge = new File([new Uint8Array(MAX_RAG_UPLOAD_BYTES + 10)], "big.txt", {
        type: "text/plain",
      });
      form.append("file", huge);

      const oversizedRes = await ragUploadPost(
        new Request("http://localhost:3000/api/admin/rag-upload", {
          method: "POST",
          headers: {
            Origin: "http://localhost:3000",
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
          body: form,
        }),
      );
      assert.equal(oversizedRes.status, 413);
    });

    it("extracts readable text cleanly from the existing RAG PDF without raw binary headers", () => {
      const pdfPath = path.join(
        process.cwd(),
        "folio-data",
        "rag",
        "1780844080992-Siham_RAG_Knowledge_Base.pdf",
      );
      const buffer = fs.readFileSync(pdfPath);
      const extracted = extractTextFromPdfBuffer(buffer);
      assert.ok(extracted.includes("Siham Yimam"));
      assert.ok(!extracted.includes("endobj"));
      assert.ok(!extracted.includes("FlateDecode"));
    });
  });

  describe("5. URL, Payload Validation & Safe Error Responses", () => {
    it("blocks dangerous URL schemes and path traversal in portfolioSchema", () => {
      const withJsLiveUrl = {
        ...defaultProfile,
        projects: [{ ...defaultProfile.projects[0], liveUrl: "javascript:alert(1)" }],
      };
      assert.equal(portfolioSchema.safeParse(withJsLiveUrl).success, false);

      const withDataGithub = {
        ...defaultProfile,
        projects: [{ ...defaultProfile.projects[0], githubUrl: "data:text/html,<script>" }],
      };
      assert.equal(portfolioSchema.safeParse(withDataGithub).success, false);

      const withProtocolRelativeCv = {
        ...defaultProfile,
        cvUrl: "//evil.example.com/cv.pdf",
      };
      assert.equal(portfolioSchema.safeParse(withProtocolRelativeCv).success, false);

      const withTraversalImage = {
        ...defaultProfile,
        projects: [{ ...defaultProfile.projects[0], imageUrl: "/../secret.png" }],
      };
      assert.equal(portfolioSchema.safeParse(withTraversalImage).success, false);

      assert.equal(portfolioSchema.safeParse(defaultProfile).success, true);
    });

    it("rejects invalid payloads and hides internal details in error responses", async () => {
      const token = createAdminSessionToken();
      const res = await portfolioPost(
        new Request("http://localhost:3000/api/admin/portfolio", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
          body: "{invalid-json",
        }),
      );
      assert.equal(res.status, 400);
      const data = (await res.json()) as { error: string };
      assert.equal(data.error, "Invalid JSON payload.");

      const badPatch = await messagesPatch(
        makeJsonRequest(
          "http://localhost:3000/api/admin/messages",
          "PATCH",
          { id: "", read: "yes" },
          {
            Origin: "http://localhost:3000",
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
        ),
      );
      assert.equal(badPatch.status, 400);
      const patchData = (await badPatch.json()) as { error: string };
      assert.equal(patchData.error, "Invalid message update payload.");
      assert.ok(!JSON.stringify(patchData).includes("Zod"));
    });
  });

  describe("6. CSRF / Origin Validation & Security Headers", () => {
    it("blocks cross-site Origin, cross-site Sec-Fetch-Site, and missing Origin on admin mutations", async () => {
      const token = createAdminSessionToken();

      const crossSiteOrigin = await portfolioPost(
        makeJsonRequest(
          "http://localhost:3000/api/admin/portfolio",
          "POST",
          defaultProfile,
          {
            Origin: "https://evil.example",
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
        ),
      );
      assert.equal(crossSiteOrigin.status, 403);

      const missingOriginAdmin = await messagesDelete(
        new Request("http://localhost:3000/api/admin/messages?id=1", {
          method: "DELETE",
          headers: {
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
        }),
      );
      assert.equal(missingOriginAdmin.status, 403);

      const crossSiteContact = await contactPost(
        makeJsonRequest(
          "http://localhost:3000/api/contact",
          "POST",
          { name: "Bob", email: "bob@example.com", message: "Hi" },
          { "Sec-Fetch-Site": "cross-site" },
        ),
      );
      assert.equal(crossSiteContact.status, 403);
    });

    it("builds complete CSP, HSTS (HTTPS only), and defensive HTTP headers", () => {
      const httpHeaders = buildSecurityHeaders({ isDev: false, isHttps: false });
      const httpsHeaders = buildSecurityHeaders({ isDev: false, isHttps: true });

      const mapHttp = new Map(httpHeaders.map((h) => [h.key, h.value]));
      const mapHttps = new Map(httpsHeaders.map((h) => [h.key, h.value]));

      assert.equal(mapHttp.get("X-Content-Type-Options"), "nosniff");
      assert.equal(mapHttp.get("X-Frame-Options"), "DENY");
      assert.equal(mapHttp.get("Referrer-Policy"), "strict-origin-when-cross-origin");
      assert.ok(mapHttp.get("Content-Security-Policy")?.includes("frame-ancestors 'none'"));
      assert.ok(!mapHttp.has("Strict-Transport-Security"));
      assert.equal(
        mapHttps.get("Strict-Transport-Security"),
        "max-age=31536000; includeSubDomains",
      );
      assert.ok(
        mapHttps.get("Content-Security-Policy")?.includes("upgrade-insecure-requests"),
      );
    });
  });

  describe("7. Secret Admin Route (ADMIN_PANEL_PATH) & /admin Hiding", () => {
    it("validates ADMIN_PANEL_PATH >= 16 chars and rejects missing, short, predictable, or unsafe values", () => {
      assert.equal(validateAdminPanelPath(undefined), null);
      assert.equal(validateAdminPanelPath(""), null);
      assert.equal(validateAdminPanelPath("no-leading-slash-123456"), null);
      assert.equal(validateAdminPanelPath("/ops-gate-9a8b"), null); // < 16 chars after /
      assert.equal(validateAdminPanelPath("/admin-dashboard"), null); // predictable
      assert.equal(validateAdminPanelPath("/replace-with-your-secret-admin-path"), null); // placeholder
      assert.equal(validateAdminPanelPath("/aaaaaaaaaaaaaaaaaaaa"), null); // repetitive
      assert.equal(validateAdminPanelPath("/1234567890123456"), null); // numeric only
      assert.equal(validateAdminPanelPath("/secret-gate-12345678/"), null);
      assert.equal(validateAdminPanelPath("/admin"), null);
      assert.equal(validateAdminPanelPath("/ADMIN/sub-route-12345"), null);
      assert.equal(validateAdminPanelPath("/api/secret-1234567890"), null);
      assert.equal(validateAdminPanelPath("/_next/secret-12345678"), null);
      assert.equal(validateAdminPanelPath("/secret-12345678/../admin"), null);
      assert.equal(validateAdminPanelPath("/secret-12345678?x=1"), null);
      assert.equal(
        validateAdminPanelPath("/ops-gate-9a8b7c6d5e4f"),
        "/ops-gate-9a8b7c6d5e4f",
      );
    });

    it("blocks /admin, /admin/, alternative casing, and encoded /admin paths with 404 and no rewrite header", () => {
      process.env.ADMIN_PANEL_PATH = "/secret-ops-8c4f1a2b3c4d";

      for (const badPath of [
        "/admin",
        "/admin/",
        "/admin/settings",
        "/ADMIN",
        "/Admin/",
        "/%61dmin",
        "/%61%64%6d%69%6e/",
      ]) {
        assert.equal(isDirectAdminPageRequest(badPath), true, `Expected block on ${badPath}`);
        const res = proxy(new NextRequest(`http://localhost:3000${badPath}`));
        assert.equal(res.status, 404, `Expected 404 for ${badPath}`);
        assert.equal(res.headers.get("cache-control"), "no-store");
        assert.equal(res.headers.get("x-frame-options"), "DENY");
        assert.equal(res.headers.get("x-middleware-rewrite"), null);
      }
    });

    it("rewrites only exact ADMIN_PANEL_PATH to /admin and rejects trailing slashes or wrong casing", () => {
      process.env.ADMIN_PANEL_PATH = "/secret-ops-8c4f1a2b3c4d";

      const validRes = proxy(new NextRequest("http://localhost:3000/secret-ops-8c4f1a2b3c4d"));
      assert.equal(validRes.status, 200);
      const rewriteHeader = validRes.headers.get("x-middleware-rewrite");
      assert.ok(rewriteHeader?.endsWith("/admin"));
      assert.equal(validRes.headers.get("cache-control"), "no-store");

      const gateValue = validRes.headers.get(`x-middleware-request-${ADMIN_GATE_HEADER}`);
      assert.equal(
        verifyAdminGateToken(gateValue, getConfiguredAdminPanelPath()),
        true,
      );

      // Trailing slash or wrong casing must NOT match secret admin path
      for (const wrongPath of [
        "/secret-ops-8c4f1a2b3c4d/",
        "/SECRET-OPS-8C4F1A2B3C4D",
        "/secret-ops-wrong-12345",
      ]) {
        assert.equal(
          isSecretAdminRouteRequest(wrongPath, "/secret-ops-8c4f1a2b3c4d"),
          false,
          `Should not match ${wrongPath}`,
        );
        const res = proxy(new NextRequest(`http://localhost:3000${wrongPath}`));
        assert.equal(res.headers.get("x-middleware-rewrite"), null);
      }
    });

    it("strips external x-folio-admin-gate headers and fails closed when signing secrets are missing", () => {
      process.env.ADMIN_PANEL_PATH = "/secret-ops-8c4f1a2b3c4d";

      const passThrough = proxy(
        new NextRequest("http://localhost:3000/", {
          headers: {
            [ADMIN_GATE_HEADER]: "forged-gate",
            "x-nonce": "forged-nonce",
          },
        }),
      );
      assert.equal(passThrough.headers.get(`x-middleware-request-${ADMIN_GATE_HEADER}`), null);
      assert.notEqual(passThrough.headers.get("x-middleware-request-x-nonce"), "forged-nonce");

      const origSession = process.env.ADMIN_SESSION_SECRET;
      const origAdmin = process.env.ADMIN_SECRET;
      try {
        delete process.env.ADMIN_SESSION_SECRET;
        delete process.env.ADMIN_SECRET;
        assert.equal(computeAdminGateToken("/secret-ops-8c4f1a2b3c4d"), null);
        assert.equal(verifyAdminGateToken("anything", "/secret-ops-8c4f1a2b3c4d"), false);

        const failClosedRes = proxy(
          new NextRequest("http://localhost:3000/secret-ops-8c4f1a2b3c4d"),
        );
        assert.equal(failClosedRes.status, 404);
      } finally {
        restoreEnvVar("ADMIN_SESSION_SECRET", origSession);
        restoreEnvVar("ADMIN_SECRET", origAdmin);
      }
    });

    it("fails safely when ADMIN_PANEL_PATH is missing or malformed without exposing /admin", () => {
      delete process.env.ADMIN_PANEL_PATH;
      assert.equal(getConfiguredAdminPanelPath(), null);
      const resMissing = proxy(new NextRequest("http://localhost:3000/admin"));
      assert.equal(resMissing.status, 404);

      process.env.ADMIN_PANEL_PATH = "/admin";
      assert.equal(getConfiguredAdminPanelPath(), null);
      const resMalformed = proxy(new NextRequest("http://localhost:3000/admin"));
      assert.equal(resMalformed.status, 404);
    });

    it("does not leak ADMIN_PANEL_PATH or /admin hints in robots.txt or sitemap.xml", () => {
      process.env.ADMIN_PANEL_PATH = "/ultra-secret-gate-9921aabb";
      const robotsJson = JSON.stringify(robots());
      const sitemapJson = JSON.stringify(sitemap());
      assert.ok(!robotsJson.includes("ultra-secret-gate-9921aabb"));
      assert.ok(!robotsJson.includes("/admin"));
      assert.ok(!sitemapJson.includes("ultra-secret-gate-9921aabb"));
    });
  });

  describe("8. Security Audit Remediation Regressions (H-1..H-3, M-4..M-5, L-1..L-5)", () => {
    it("H-1: ignores spoofed X-Forwarded-Host unless trusted proxy is explicitly configured", async () => {
      const token = createAdminSessionToken();
      const res = await portfolioPost(
        makeJsonRequest("http://localhost:3000/api/admin/portfolio", "POST", defaultProfile, {
          Origin: "https://evil.example",
          "X-Forwarded-Host": "evil.example",
          Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
        }),
      );
      assert.equal(res.status, 403);
    });

    it("H-2: ignores spoofed X-Forwarded-For / CF-Connecting-IP by default and serializes concurrent rate limits", async () => {
      // Spoofing a new IP per request must NOT reset the login rate limit when TRUST_PROXY is unset
      for (let i = 0; i < 5; i++) {
        const res = await loginPost(
          makeJsonRequest(
            "http://localhost:3000/api/admin/session",
            "POST",
            { secret: "wrong-guess" },
            {
              "x-forwarded-for": `198.51.100.${i + 1}`,
              "cf-connecting-ip": `192.0.2.${i + 1}`,
            },
          ),
        );
        assert.equal(res.status, 401);
      }

      const throttled = await loginPost(
        makeJsonRequest(
          "http://localhost:3000/api/admin/session",
          "POST",
          { secret: process.env.ADMIN_SECRET },
          { "x-forwarded-for": "198.51.100.99", "cf-connecting-ip": "192.0.2.99" },
        ),
      );
      assert.equal(throttled.status, 429);

      // Verify Cloudflare IP extraction requires TRUST_PROXY=cloudflare + cf-ray + secret
      const origTrust = process.env.TRUST_PROXY;
      const origSecret = process.env.TRUSTED_PROXY_SECRET;
      try {
        process.env.TRUST_PROXY = "cloudflare";
        process.env.TRUSTED_PROXY_SECRET = "edge-shared-secret";

        assert.equal(
          getClientIp(
            new Request("http://localhost:3000", {
              headers: { "cf-connecting-ip": "203.0.113.77", "cf-ray": "abc123" },
            }),
          ),
          "unverified-proxy",
        );

        assert.equal(
          getClientIp(
            new Request("http://localhost:3000", {
              headers: {
                "cf-connecting-ip": "203.0.113.77",
                "cf-ray": "abc123",
                "x-trusted-proxy-secret": "edge-shared-secret",
              },
            }),
          ),
          "203.0.113.77",
        );
      } finally {
        restoreEnvVar("TRUST_PROXY", origTrust);
        restoreEnvVar("TRUSTED_PROXY_SECRET", origSecret);
      }

      // Concurrent rate limit burst must not race past limit
      await resetRateLimitStoreForTests();
      const burst = await Promise.all(
        Array.from({ length: 10 }, () =>
          checkRateLimit(
            new Request("http://localhost:3000/api/admin/session"),
            RATE_LIMIT_RULES.adminLogin,
            "concurrent-key",
          ),
        ),
      );
      const allowedCount = burst.filter((r) => r.allowed).length;
      assert.equal(allowedCount, 5);
    });

    it("H-3: rejects PDF decompression bombs, bounded chunked streams, and caches extracted RAG text", async () => {
      // Build a valid PDF with a compressed payload exceeding MAX_PDF_DECOMPRESSED_STREAM_BYTES
      const hugePlain = Buffer.alloc(MAX_PDF_DECOMPRESSED_STREAM_BYTES + 4096, 0x41);
      const compressed = zlib.deflateSync(hugePlain);
      const bombPdf = Buffer.concat([
        Buffer.from("%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n", "latin1"),
        compressed,
        Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1"),
      ]);
      assert.ok(bombPdf.length < MAX_RAG_UPLOAD_BYTES);
      assert.throws(() => extractTextFromPdfBuffer(bombPdf), UploadValidationError);

      // Test chunked / missing Content-Length oversized request on rag-upload
      const token = createAdminSessionToken();
      const hugeChunk = new Uint8Array(MAX_RAG_UPLOAD_BYTES + 128 * 1024);
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(hugeChunk);
          controller.close();
        },
      });
      const chunkedRes = await ragUploadPost(
        new Request("http://localhost:3000/api/admin/rag-upload", {
          method: "POST",
          headers: {
            "Content-Type": "multipart/form-data; boundary=----testboundary",
            Origin: "http://localhost:3000",
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
          body: stream,
          duplex: "half",
        } as RequestInit),
      );
      assert.equal(chunkedRes.status, 413);

      // Verify RAG caching avoids re-parsing on repeated assistant turns and invalidates on delete
      clearRagDocumentCacheForTests();
      const samplePdf = fs.readFileSync(
        path.join(process.cwd(), "folio-data", "rag", "1780844080992-Siham_RAG_Knowledge_Base.pdf"),
      );
      const extracted = extractTextFromPdfBuffer(samplePdf);
      const storedId = await saveRagDocument("cache-check.pdf", samplePdf, extracted);
      const sidecarCachePath = path.join(
        process.cwd(),
        "folio-data",
        "rag",
        ".extracted",
        `${storedId}.json`,
      );
      try {
        assert.equal(fs.existsSync(sidecarCachePath), true);
        await readRagDocuments();
        const parsesAfterFirst = getRagParseCountForTests();
        await readRagDocuments();
        assert.equal(getRagParseCountForTests(), parsesAfterFirst);
      } finally {
        const deleted = await deleteRagDocument(storedId);
        assert.equal(deleted, true);
        assert.equal(fs.existsSync(sidecarCachePath), false);
      }
    });

    it("M-4: enforces atomic Upstash Redis Lua CAS version checks and reports serverless upload limitations", async () => {
      const origUrl = process.env.UPSTASH_REDIS_REST_URL;
      const origToken = process.env.UPSTASH_REDIS_REST_TOKEN;
      const origVercel = process.env.VERCEL;
      const origFetch = globalThis.fetch;

      try {
        process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.test";
        process.env.UPSTASH_REDIS_REST_TOKEN = "upstash-test-token";
        process.env.VERCEL = "1";

        const diag = await getStorageDiagnostics();
        assert.equal(diag.cmsStorage, "upstash-redis");
        assert.equal(diag.uploadsStorage, "local-filesystem-only");
        assert.equal(diag.durableUploads, false);
        assert.ok(diag.warning?.includes("not durable across serverless"));

        const storedCms = JSON.stringify({
          version: 3,
          updatedAt: new Date().toISOString(),
          publishedAt: new Date().toISOString(),
          draft: defaultProfile,
          published: defaultProfile,
          activityLog: [],
        });

        let evalCalls = 0;
        globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
          const commands = JSON.parse(String(init?.body ?? "[]")) as unknown[][];
          const cmd = String(commands[0]?.[0] ?? "");
          if (cmd === "GET") {
            return new Response(JSON.stringify([{ result: storedCms }]), { status: 200 });
          }
          if (cmd === "EVAL") {
            evalCalls++;
            const result = evalCalls === 1 ? ["OK", "3"] : ["CONFLICT", "4"];
            return new Response(JSON.stringify([{ result }]), { status: 200 });
          }
          return new Response(JSON.stringify([{ result: "OK" }]), { status: 200 });
        }) as typeof fetch;

        const first = await saveCmsDraft({ draft: defaultProfile, expectedVersion: 3 });
        assert.equal(first.version, 4);

        await assert.rejects(
          () => saveCmsDraft({ draft: defaultProfile, expectedVersion: 3 }),
          CmsConflictError,
        );
      } finally {
        globalThis.fetch = origFetch;
        restoreEnvVar("UPSTASH_REDIS_REST_URL", origUrl);
        restoreEnvVar("UPSTASH_REDIS_REST_TOKEN", origToken);
        restoreEnvVar("VERCEL", origVercel);
      }
    });

    it("M-5: isolates uploaded PDFs under /uploads/*.pdf as sandboxed attachments", () => {
      const pdfRes = proxy(new NextRequest("http://localhost:3000/uploads/sample-cv.pdf"));
      assert.equal(pdfRes.headers.get("content-disposition"), "attachment");
      assert.equal(pdfRes.headers.get("x-content-type-options"), "nosniff");
      const csp = pdfRes.headers.get("content-security-policy") ?? "";
      assert.ok(csp.includes("default-src 'none'"));
      assert.ok(csp.includes("sandbox"));
    });

    it("L-1..L-5: verifies Strict cookie, fail-closed revocation, legacy expectedVersion, backup schema bounds, and nonce CSP", async () => {
      assert.equal(getAdminCookieOptions().sameSite, "strict");

      // L-1: Upstash failure on revocation check fails closed
      const origUrl = process.env.UPSTASH_REDIS_REST_URL;
      const origToken = process.env.UPSTASH_REDIS_REST_TOKEN;
      const origFetch = globalThis.fetch;
      const token = createAdminSessionToken();
      try {
        process.env.UPSTASH_REDIS_REST_URL = "https://upstash.example.test";
        process.env.UPSTASH_REDIS_REST_TOKEN = "upstash-test-token";
        globalThis.fetch = (async () => new Response("error", { status: 503 })) as typeof fetch;

        const revokedResult = await verifyAdminSessionToken(token);
        assert.equal(revokedResult.valid, false);
        if (!revokedResult.valid) assert.equal(revokedResult.reason, "revoked_token");
      } finally {
        globalThis.fetch = origFetch;
        restoreEnvVar("UPSTASH_REDIS_REST_URL", origUrl);
        restoreEnvVar("UPSTASH_REDIS_REST_TOKEN", origToken);
      }

      // L-4: Legacy /api/admin/portfolio rejects stale expectedVersion with 409
      const staleLegacy = await portfolioPost(
        makeJsonRequest(
          "http://localhost:3000/api/admin/portfolio",
          "POST",
          { profile: defaultProfile, expectedVersion: 99999 },
          {
            Origin: "http://localhost:3000",
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
        ),
      );
      assert.equal(staleLegacy.status, 409);

      // L-4: Backup rejects unexpected extra top-level properties or unbounded message fields
      const badBackup = await backupPost(
        makeJsonRequest(
          "http://localhost:3000/api/admin/backup",
          "POST",
          {
            format: "folio-cms-backup-v1",
            extraUnexpectedField: true,
            cms: {
              version: 1,
              updatedAt: new Date().toISOString(),
              publishedAt: null,
              draft: defaultProfile,
              published: defaultProfile,
              activityLog: [],
            },
          },
          {
            Origin: "http://localhost:3000",
            Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
          },
        ),
      );
      assert.equal(badBackup.status, 400);

      // L-5: Dynamic page requests receive nonce-based script-src without 'unsafe-inline'
      const pageRes = proxy(new NextRequest("http://localhost:3000/"));
      const csp = pageRes.headers.get("content-security-policy") ?? "";
      const scriptDirective = csp.split(";").find((d) => d.trim().startsWith("script-src")) ?? "";
      assert.ok(scriptDirective.includes("'nonce-"));
      assert.ok(!scriptDirective.includes("'unsafe-inline'"));
    });
  });
});
