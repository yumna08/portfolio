import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getClientIp } from "./rate-limit";
import { logSecurityEvent } from "./security-log";

type CsrfOptions = {
  /** Require an explicit Origin or Referer header (recommended for cookie-auth routes). */
  requireOriginHeader?: boolean;
};

export class RequestBodyTooLargeError extends Error {
  constructor(message = "Request body exceeds allowed size limit.") {
    super(message);
    this.name = "RequestBodyTooLargeError";
  }
}

export function hasValidTrustedProxySecret(request: Request): boolean {
  const configuredSecret = process.env.TRUSTED_PROXY_SECRET?.trim();
  if (!configuredSecret) return true;

  const supplied = request.headers.get("x-trusted-proxy-secret")?.trim() ?? "";
  if (!supplied) return false;

  const a = crypto.createHash("sha256").update(supplied, "utf8").digest();
  const b = crypto.createHash("sha256").update(configuredSecret, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

function isTrustedProxyEnabledForHost(request: Request): boolean {
  const trustProxy = process.env.TRUST_PROXY?.trim().toLowerCase();
  if (trustProxy === "false" || trustProxy === "none") return false;

  if (trustProxy === "cloudflare") {
    return Boolean(request.headers.get("cf-ray")) && hasValidTrustedProxySecret(request);
  }
  if (trustProxy === "vercel" || (!trustProxy && process.env.VERCEL === "1")) {
    return hasValidTrustedProxySecret(request);
  }
  if (trustProxy === "reverse-proxy" || trustProxy === "true") {
    return hasValidTrustedProxySecret(request);
  }
  return false;
}

function getConfiguredHostAllowlist(): Set<string> {
  const allowed = new Set<string>();
  const addHost = (raw: string) => {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return;
    try {
      if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        allowed.add(new URL(trimmed).host.toLowerCase());
      } else {
        allowed.add(trimmed);
      }
    } catch {
      // ignore malformed host entry
    }
  };

  for (const item of (process.env.PUBLIC_ORIGIN ?? "").split(",")) addHost(item);
  for (const item of (process.env.ALLOWED_HOSTS ?? "").split(",")) addHost(item);
  for (const item of (process.env.ALLOWED_ORIGINS ?? "").split(",")) addHost(item);
  return allowed;
}

function getExpectedHosts(request: Request): Set<string> {
  const hosts = new Set<string>();
  const host = request.headers.get("host")?.trim().toLowerCase();
  if (host) hosts.add(host);

  try {
    const reqUrlHost = new URL(request.url).host.toLowerCase();
    if (reqUrlHost) hosts.add(reqUrlHost);
  } catch {
    // ignore malformed request.url
  }

  const configuredHosts = getConfiguredHostAllowlist();
  for (const configured of configuredHosts) {
    hosts.add(configured);
  }

  // Only honor X-Forwarded-Host when an explicit trusted proxy is configured and verified.
  if (isTrustedProxyEnabledForHost(request)) {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase();
    if (forwardedHost) {
      if (configuredHosts.size === 0 || configuredHosts.has(forwardedHost)) {
        hosts.add(forwardedHost);
      }
    }
  }

  return hosts;
}

function getAllowedExtraOrigins(): Set<string> {
  const combined = [process.env.ALLOWED_ORIGINS ?? "", process.env.PUBLIC_ORIGIN ?? ""]
    .join(",")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return new Set(combined);
}

function isOriginAllowed(
  rawUrl: string,
  expectedHosts: Set<string>,
  extraOrigins: Set<string>,
): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    if (extraOrigins.has(parsed.origin.toLowerCase())) {
      return true;
    }
    return expectedHosts.has(parsed.host.toLowerCase());
  } catch {
    return false;
  }
}

export function validateCsrfOrigin(
  request: Request,
  options: CsrfOptions = {},
): { ok: true } | { ok: false; response: NextResponse } {
  const ip = getClientIp(request);
  const path = (() => {
    try {
      return new URL(request.url).pathname;
    } catch {
      return "/api";
    }
  })();

  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    logSecurityEvent({
      event: "csrf.rejected",
      path,
      method: request.method,
      ip,
      reason: "Cross-site Sec-Fetch-Site rejected",
    });
    return {
      ok: false,
      response: safeErrorResponse(403, "Forbidden."),
    };
  }

  const expectedHosts = getExpectedHosts(request);
  const extraOrigins = getAllowedExtraOrigins();
  const origin = request.headers.get("origin")?.trim();
  const referer = request.headers.get("referer")?.trim();

  if (origin) {
    if (!isOriginAllowed(origin, expectedHosts, extraOrigins)) {
      logSecurityEvent({
        event: "csrf.rejected",
        path,
        method: request.method,
        ip,
        reason: "Origin mismatch",
      });
      return { ok: false, response: safeErrorResponse(403, "Forbidden.") };
    }
    return { ok: true };
  }

  if (referer) {
    if (!isOriginAllowed(referer, expectedHosts, extraOrigins)) {
      logSecurityEvent({
        event: "csrf.rejected",
        path,
        method: request.method,
        ip,
        reason: "Referer mismatch",
      });
      return { ok: false, response: safeErrorResponse(403, "Forbidden.") };
    }
    return { ok: true };
  }

  if (options.requireOriginHeader) {
    logSecurityEvent({
      event: "csrf.rejected",
      path,
      method: request.method,
      ip,
      reason: "Missing Origin and Referer headers on protected mutation",
    });
    return { ok: false, response: safeErrorResponse(403, "Forbidden.") };
  }

  return { ok: true };
}

export function safeErrorResponse(status: number, message: string): NextResponse {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

/**
 * Reads a request stream with a strict byte cap before parsing JSON or multipart payloads,
 * blocking chunked transfers that omit Content-Length.
 */
export async function readBoundedRequestBuffer(
  request: Request,
  maxBytes: number,
): Promise<Buffer> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const len = Number(contentLengthHeader);
    if (Number.isFinite(len) && len > maxBytes) {
      throw new RequestBodyTooLargeError();
    }
  }

  if (!request.body) {
    return Buffer.alloc(0);
  }

  const reader = request.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // ignore stream cancel errors
        }
        throw new RequestBodyTooLargeError();
      }
      chunks.push(Buffer.from(value));
    }
  }

  return Buffer.concat(chunks, total);
}

export async function parseBoundedFormData(
  request: Request,
  maxBytes: number,
): Promise<FormData> {
  const bodyBuffer = await readBoundedRequestBuffer(request, maxBytes);
  const contentType = request.headers.get("content-type") ?? "";
  const boundedRequest = new Request(request.url, {
    method: request.method,
    headers: { "content-type": contentType },
    body: new Uint8Array(bodyBuffer),
  });
  return boundedRequest.formData();
}

export async function parseBoundedJson(
  request: Request,
  maxBytes: number,
): Promise<unknown> {
  const bodyBuffer = await readBoundedRequestBuffer(request, maxBytes);
  const text = bodyBuffer.toString("utf8");
  return JSON.parse(text) as unknown;
}

/**
 * Parses a bounded JSON body and returns uniform 413 / 400 safe error responses on failure.
 */
export async function readJsonBodySafe(
  request: Request,
  maxBytes: number,
  options: { allowEmpty?: boolean } = {},
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const bodyBuffer = await readBoundedRequestBuffer(request, maxBytes);
    const text = bodyBuffer.toString("utf8");
    if (!text.trim() && options.allowEmpty) {
      return { ok: true, data: {} };
    }
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch (err) {
    if (err instanceof RequestBodyTooLargeError) {
      return { ok: false, response: safeErrorResponse(413, "Request payload exceeds allowed limit.") };
    }
    return { ok: false, response: safeErrorResponse(400, "Invalid JSON payload.") };
  }
}
