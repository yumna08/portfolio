import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  resetSessionRevocationStoreForTests,
} from "../src/lib/admin-auth";
import {
  getCmsDocument,
  getPublishedPortfolio,
  resetCmsStoreForTests,
} from "../src/lib/cms-store";
import { UploadValidationError } from "../src/lib/document-parser";
import { MAX_MEDIA_UPLOAD_BYTES, validateMediaUpload } from "../src/lib/media-store";
import { filterPublishedPortfolio } from "../src/lib/portfolio-schema";
import { resetRateLimitStoreForTests } from "../src/lib/rate-limit";
import { GET as cmsGet, PATCH as cmsPatch } from "../src/app/api/admin/cms/route";
import { POST as publishPost } from "../src/app/api/admin/publish/route";
import {
  GET as backupGet,
  POST as backupPost,
} from "../src/app/api/admin/backup/route";
import {
  GET as mediaGet,
  POST as mediaPost,
  DELETE as mediaDelete,
} from "../src/app/api/admin/media/route";
import {
  GET as messagesGet,
  PATCH as messagesPatch,
  DELETE as messagesDelete,
} from "../src/app/api/admin/messages/route";
import { POST as contactPost } from "../src/app/api/contact/route";

const DATA_DIR = path.join(process.cwd(), "folio-data");
const PORTFOLIO_PATH = path.join(DATA_DIR, "portfolio.json");
const MESSAGES_PATH = path.join(DATA_DIR, "messages.json");
const CMS_PATH = path.join(DATA_DIR, "cms.json");
const VECTORS_PATH = path.join(DATA_DIR, "vectors.json");

let snapshotPortfolio: string | null = null;
let snapshotMessages: string | null = null;
let snapshotCms: string | null = null;
let snapshotVectors: string | null = null;

const ORIG_ENV = {
  ADMIN_SECRET: process.env.ADMIN_SECRET,
  ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
  DISABLE_SECURITY_LOGS: process.env.DISABLE_SECURITY_LOGS,
};

function adminHeaders(token: string, extra: Record<string, string> = {}) {
  return {
    "Content-Type": "application/json",
    Origin: "http://localhost:3000",
    Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
    ...extra,
  };
}

describe("Stage 3 - Admin Content Management System", () => {
  before(() => {
    snapshotPortfolio = fs.existsSync(PORTFOLIO_PATH)
      ? fs.readFileSync(PORTFOLIO_PATH, "utf8")
      : null;
    snapshotMessages = fs.existsSync(MESSAGES_PATH)
      ? fs.readFileSync(MESSAGES_PATH, "utf8")
      : null;
    snapshotCms = fs.existsSync(CMS_PATH) ? fs.readFileSync(CMS_PATH, "utf8") : null;
    snapshotVectors = fs.existsSync(VECTORS_PATH) ? fs.readFileSync(VECTORS_PATH, "utf8") : null;
  });

  beforeEach(async () => {
    process.env.ADMIN_SECRET = "test-cms-admin-secret-12345";
    process.env.ADMIN_SESSION_SECRET = "test-cms-session-secret-67890";
    process.env.DISABLE_SECURITY_LOGS = "1";
    await resetRateLimitStoreForTests();
    await resetSessionRevocationStoreForTests();
    await resetCmsStoreForTests();
    if (snapshotPortfolio !== null) fs.writeFileSync(PORTFOLIO_PATH, snapshotPortfolio, "utf8");
    if (snapshotMessages !== null) fs.writeFileSync(MESSAGES_PATH, snapshotMessages, "utf8");
  });

  after(async () => {
    await resetRateLimitStoreForTests();
    await resetSessionRevocationStoreForTests();
    if (snapshotPortfolio !== null) fs.writeFileSync(PORTFOLIO_PATH, snapshotPortfolio, "utf8");
    if (snapshotMessages !== null) fs.writeFileSync(MESSAGES_PATH, snapshotMessages, "utf8");
    if (snapshotCms !== null) {
      fs.writeFileSync(CMS_PATH, snapshotCms, "utf8");
    } else if (fs.existsSync(CMS_PATH)) {
      fs.unlinkSync(CMS_PATH);
    }
    if (snapshotVectors !== null) {
      fs.writeFileSync(VECTORS_PATH, snapshotVectors, "utf8");
    } else if (fs.existsSync(VECTORS_PATH)) {
      fs.unlinkSync(VECTORS_PATH);
    }
    process.env.ADMIN_SECRET = ORIG_ENV.ADMIN_SECRET;
    process.env.ADMIN_SESSION_SECRET = ORIG_ENV.ADMIN_SESSION_SECRET;
    process.env.DISABLE_SECURITY_LOGS = ORIG_ENV.DISABLE_SECURITY_LOGS;
  });

  describe("1. Authorization on New Admin CMS Endpoints", () => {
    it("rejects unauthorized requests on cms, publish, media, and backup routes", async () => {
      assert.equal(
        (await cmsGet(new Request("http://localhost:3000/api/admin/cms"))).status,
        401,
      );
      assert.equal(
        (
          await cmsPatch(
            new Request("http://localhost:3000/api/admin/cms", {
              method: "PATCH",
              headers: { Origin: "http://localhost:3000", "Content-Type": "application/json" },
              body: JSON.stringify({}),
            }),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await publishPost(
            new Request("http://localhost:3000/api/admin/publish", {
              method: "POST",
              headers: { Origin: "http://localhost:3000" },
            }),
          )
        ).status,
        401,
      );
      assert.equal(
        (await mediaGet(new Request("http://localhost:3000/api/admin/media"))).status,
        401,
      );
      assert.equal(
        (
          await mediaPost(
            new Request("http://localhost:3000/api/admin/media", {
              method: "POST",
              headers: { Origin: "http://localhost:3000" },
            }),
          )
        ).status,
        401,
      );
      assert.equal(
        (
          await mediaDelete(
            new Request("http://localhost:3000/api/admin/media?name=x.png", {
              method: "DELETE",
              headers: { Origin: "http://localhost:3000" },
            }),
          )
        ).status,
        401,
      );
      assert.equal(
        (await backupGet(new Request("http://localhost:3000/api/admin/backup"))).status,
        401,
      );
      assert.equal(
        (
          await backupPost(
            new Request("http://localhost:3000/api/admin/backup", {
              method: "POST",
              headers: { Origin: "http://localhost:3000", "Content-Type": "application/json" },
              body: JSON.stringify({}),
            }),
          )
        ).status,
        401,
      );
    });
  });

  describe("2. CRUD, Draft/Publish Workflow, Visibility & Optimistic Concurrency", () => {
    it("saves draft edits without exposing them publicly until published, and hides draft/hidden items", async () => {
      const token = createAdminSessionToken();
      const getRes = await cmsGet(
        new Request("http://localhost:3000/api/admin/cms", {
          headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        }),
      );
      assert.equal(getRes.status, 200);
      const initial = (await getRes.json()) as {
        cms: Awaited<ReturnType<typeof getCmsDocument>>;
      };

      const initialPublished = await getPublishedPortfolio();
      const initialProjectCount = initialPublished.projects.length;

      // Save a draft change: update tagline + add a draft project + add a published certification
      const updatedDraft = {
        ...initial.cms.draft,
        tagline: "Draft updated tagline — not live yet",
        projects: [
          ...initial.cms.draft.projects,
          {
            id: "secret-draft-project",
            title: "Secret Draft Project",
            description: "Should not appear publicly while status is draft.",
            tags: ["Draft"],
            color: "#111111",
            liveUrl: "",
            githubUrl: "",
            imageUrl: "",
            category: "AI",
            featured: false,
            status: "draft" as const,
            visible: true,
            order: initial.cms.draft.projects.length,
          },
          {
            id: "public-new-project",
            title: "Public New Project",
            description: "Should appear publicly once published.",
            tags: ["Next.js"],
            color: "#22c55e",
            liveUrl: "https://example.com",
            githubUrl: "",
            imageUrl: "",
            category: "Full-Stack",
            featured: true,
            status: "published" as const,
            visible: true,
            order: initial.cms.draft.projects.length + 1,
          },
        ],
        certifications: [
          {
            id: "cert-1",
            title: "AWS Cloud Practitioner",
            issuer: "AWS",
            date: "2026",
            description: "Verified cloud certification.",
            url: "https://aws.amazon.com/verification",
            imageUrl: "",
            status: "published" as const,
            visible: true,
            order: 0,
          },
        ],
      };

      const patchRes = await cmsPatch(
        new Request("http://localhost:3000/api/admin/cms", {
          method: "PATCH",
          headers: adminHeaders(token),
          body: JSON.stringify({
            draft: updatedDraft,
            expectedVersion: initial.cms.version,
            summary: "Added draft and public projects",
          }),
        }),
      );
      assert.equal(patchRes.status, 200);
      const patched = (await patchRes.json()) as {
        cms: Awaited<ReturnType<typeof getCmsDocument>>;
      };
      assert.equal(patched.cms.version, initial.cms.version + 1);

      // Stale version update must fail with 409 Conflict
      const staleRes = await cmsPatch(
        new Request("http://localhost:3000/api/admin/cms", {
          method: "PATCH",
          headers: adminHeaders(token),
          body: JSON.stringify({
            draft: updatedDraft,
            expectedVersion: initial.cms.version,
          }),
        }),
      );
      assert.equal(staleRes.status, 409);

      // Public site must STILL reflect the old published version before publishing
      const beforePublish = await getPublishedPortfolio();
      assert.notEqual(beforePublish.tagline, "Draft updated tagline — not live yet");
      assert.equal(beforePublish.projects.length, initialProjectCount);

      // Publish live
      const pubRes = await publishPost(
        new Request("http://localhost:3000/api/admin/publish", {
          method: "POST",
          headers: adminHeaders(token),
          body: JSON.stringify({
            action: "publish",
            expectedVersion: patched.cms.version,
          }),
        }),
      );
      assert.equal(pubRes.status, 200);

      // Public site now includes the new tagline, certification, and published project — NEVER the draft project
      const afterPublish = await getPublishedPortfolio();
      assert.equal(afterPublish.tagline, "Draft updated tagline — not live yet");
      assert.ok(afterPublish.projects.some((p) => p.id === "public-new-project"));
      assert.ok(!afterPublish.projects.some((p) => p.id === "secret-draft-project"));
      assert.equal(afterPublish.certifications?.length, 1);

      // Also verify filterPublishedPortfolio excludes hidden visible=false items
      const withHidden = filterPublishedPortfolio({
        ...afterPublish,
        projects: afterPublish.projects.map((p, idx) =>
          idx === 0 ? { ...p, visible: false } : p,
        ),
      });
      assert.equal(withHidden.projects.length, afterPublish.projects.length - 1);
    });

    it("discards unpublished draft edits back to the published snapshot", async () => {
      const token = createAdminSessionToken();
      const cms = await getCmsDocument();

      const patchRes = await cmsPatch(
        new Request("http://localhost:3000/api/admin/cms", {
          method: "PATCH",
          headers: adminHeaders(token),
          body: JSON.stringify({
            draft: { ...cms.draft, tagline: "Temporary draft to discard" },
            expectedVersion: cms.version,
          }),
        }),
      );
      const patched = (await patchRes.json()) as {
        cms: Awaited<ReturnType<typeof getCmsDocument>>;
      };

      const discardRes = await publishPost(
        new Request("http://localhost:3000/api/admin/publish", {
          method: "POST",
          headers: adminHeaders(token),
          body: JSON.stringify({
            action: "discard",
            expectedVersion: patched.cms.version,
          }),
        }),
      );
      assert.equal(discardRes.status, 200);
      const discarded = (await discardRes.json()) as {
        cms: Awaited<ReturnType<typeof getCmsDocument>>;
      };
      assert.equal(discarded.cms.draft.tagline, discarded.cms.published.tagline);
      assert.notEqual(discarded.cms.draft.tagline, "Temporary draft to discard");
    });

    it("rejects invalid draft payloads (e.g. javascript: URL or invalid color)", async () => {
      const token = createAdminSessionToken();
      const cms = await getCmsDocument();

      const badRes = await cmsPatch(
        new Request("http://localhost:3000/api/admin/cms", {
          method: "PATCH",
          headers: adminHeaders(token),
          body: JSON.stringify({
            draft: {
              ...cms.draft,
              links: { ...cms.draft.links, github: "javascript:alert(1)" },
            },
            expectedVersion: cms.version,
          }),
        }),
      );
      assert.equal(badRes.status, 400);
    });
  });

  describe("3. Backup & Restore", () => {
    it("exports a validated backup without secrets and restores it safely", async () => {
      const token = createAdminSessionToken();
      const exportRes = await backupGet(
        new Request("http://localhost:3000/api/admin/backup", {
          headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        }),
      );
      assert.equal(exportRes.status, 200);
      const backupText = await exportRes.text();
      assert.ok(!backupText.includes(process.env.ADMIN_SECRET!));
      assert.ok(!backupText.includes(process.env.ADMIN_SESSION_SECRET!));

      const backupJson = JSON.parse(backupText) as {
        format: string;
        cms: Awaited<ReturnType<typeof getCmsDocument>>;
        messages: unknown[];
      };
      assert.equal(backupJson.format, "folio-cms-backup-v1");

      // Mutate draft & publish, then restore from earlier backup
      const modified = { ...backupJson.cms.draft, city: "Hawassa, Ethiopia" };
      const patchRes = await cmsPatch(
        new Request("http://localhost:3000/api/admin/cms", {
          method: "PATCH",
          headers: adminHeaders(token),
          body: JSON.stringify({
            draft: modified,
            expectedVersion: backupJson.cms.version,
          }),
        }),
      );
      const patched = (await patchRes.json()) as {
        cms: Awaited<ReturnType<typeof getCmsDocument>>;
      };
      assert.equal(patched.cms.draft.city, "Hawassa, Ethiopia");

      const restoreRes = await backupPost(
        new Request("http://localhost:3000/api/admin/backup", {
          method: "POST",
          headers: adminHeaders(token),
          body: JSON.stringify({
            ...backupJson,
            expectedVersion: patched.cms.version,
          }),
        }),
      );
      assert.equal(restoreRes.status, 200);
      const restored = (await restoreRes.json()) as {
        cms: Awaited<ReturnType<typeof getCmsDocument>>;
      };
      assert.equal(restored.cms.draft.city, backupJson.cms.draft.city);

      // Invalid backup payload must be rejected cleanly
      const invalidRestore = await backupPost(
        new Request("http://localhost:3000/api/admin/backup", {
          method: "POST",
          headers: adminHeaders(token),
          body: JSON.stringify({ format: "wrong-format" }),
        }),
      );
      assert.equal(invalidRestore.status, 400);
    });
  });

  describe("4. Inbox Search, Filtering, Pagination, Read Toggle & Deletion", () => {
    it("supports searching, read/unread filtering, pagination, status toggle, and deletion", async () => {
      const token = createAdminSessionToken();

      // Submit a unique test message via /api/contact
      const uniqueKey = `cms-test-${Date.now()}`;
      const submitRes = await contactPost(
        new Request("http://localhost:3000/api/contact", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.42",
          },
          body: JSON.stringify({
            name: "Recruiter Test",
            email: "recruiter@example.com",
            message: `Inquiry reference ${uniqueKey}`,
          }),
        }),
      );
      assert.equal(submitRes.status, 200);
      const created = (await submitRes.json()) as { id: string };

      // Search for the unique message (unread)
      const searchUnread = await messagesGet(
        new Request(
          `http://localhost:3000/api/admin/messages?paginated=1&status=unread&search=${encodeURIComponent(uniqueKey)}`,
          { headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${token}` } },
        ),
      );
      assert.equal(searchUnread.status, 200);
      const unreadData = (await searchUnread.json()) as {
        items: { id: string; read: boolean }[];
        total: number;
      };
      assert.equal(unreadData.total, 1);
      assert.equal(unreadData.items[0].id, created.id);
      assert.equal(unreadData.items[0].read, false);

      // Mark message read
      const patchRes = await messagesPatch(
        new Request("http://localhost:3000/api/admin/messages", {
          method: "PATCH",
          headers: adminHeaders(token),
          body: JSON.stringify({ id: created.id, read: true }),
        }),
      );
      assert.equal(patchRes.status, 200);

      // Verify filter status=read finds it and status=unread excludes it
      const searchRead = await messagesGet(
        new Request(
          `http://localhost:3000/api/admin/messages?paginated=1&status=read&search=${encodeURIComponent(uniqueKey)}`,
          { headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${token}` } },
        ),
      );
      const readData = (await searchRead.json()) as { total: number };
      assert.equal(readData.total, 1);

      // Delete the test message
      const delRes = await messagesDelete(
        new Request(
          `http://localhost:3000/api/admin/messages?id=${encodeURIComponent(created.id)}`,
          {
            method: "DELETE",
            headers: {
              Origin: "http://localhost:3000",
              Cookie: `${ADMIN_SESSION_COOKIE}=${token}`,
            },
          },
        ),
      );
      assert.equal(delRes.status, 200);
    });
  });

  describe("5. Media Upload Signature & Size Validation", () => {
    it("rejects SVG, oversized files, and spoofed PNG magic bytes, while accepting valid PNG/PDF", () => {
      assert.throws(
        () =>
          validateMediaUpload({
            fileName: "xss.svg",
            mimeType: "image/svg+xml",
            buffer: Buffer.from("<svg onload=alert(1)></svg>"),
          }),
        UploadValidationError,
      );

      assert.throws(
        () =>
          validateMediaUpload({
            fileName: "spoof.png",
            mimeType: "image/png",
            buffer: Buffer.from("not-a-real-png"),
          }),
        UploadValidationError,
      );

      assert.throws(
        () =>
          validateMediaUpload({
            fileName: "huge.png",
            mimeType: "image/png",
            buffer: Buffer.alloc(MAX_MEDIA_UPLOAD_BYTES + 1, 0x89),
          }),
        UploadValidationError,
      );

      const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
      const pngResult = validateMediaUpload({
        fileName: "avatar.png",
        mimeType: "image/png",
        buffer: validPng,
      });
      assert.equal(pngResult.kind, "image");
      assert.equal(pngResult.extension, ".png");

      const pdfResult = validateMediaUpload({
        fileName: "Siham_CV.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n"),
      });
      assert.equal(pdfResult.kind, "pdf");
      assert.equal(pdfResult.extension, ".pdf");
    });
  });
});
