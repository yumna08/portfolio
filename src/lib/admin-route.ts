import crypto from "node:crypto";

export const ADMIN_GATE_HEADER = "x-folio-admin-gate";
export const MIN_ADMIN_PATH_SLUG_LENGTH = 16;

const PATH_FORMAT_RE = /^\/[A-Za-z0-9][A-Za-z0-9._~/-]*$/;

const RESERVED_PREFIXES = [
  "/admin",
  "/api",
  "/uploads",
  "/_next",
  "/.well-known",
];

const RESERVED_EXACT = new Set([
  "/",
  "/robots.txt",
  "/sitemap.xml",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
  "/og-image.png",
]);

const PREDICTABLE_SLUGS = new Set([
  "administrator",
  "administrator-panel",
  "admin-panel",
  "admin-dashboard",
  "secret-admin-panel",
  "control-panel",
  "superadmin-panel",
  "dashboard-login",
  "management-console",
  "replace-with-your-secret-admin-path",
  "replace-with-random-secret-path",
  "changeme-secret-path",
]);

let warnedInvalidAdminPath = false;

export function validateAdminPanelPath(raw: string | undefined): string | null {
  if (!raw) return null;
  if (raw !== raw.trim()) return null;

  const slug = raw.slice(1);
  if (slug.length < MIN_ADMIN_PATH_SLUG_LENGTH || raw.length > 128) return null;
  if (!PATH_FORMAT_RE.test(raw)) return null;
  if (raw.endsWith("/") || raw.includes("//") || raw.includes("..")) return null;

  const lower = raw.toLowerCase();
  const lowerSlug = slug.toLowerCase();
  if (RESERVED_EXACT.has(lower)) return null;
  for (const prefix of RESERVED_PREFIXES) {
    if (lower === prefix || lower.startsWith(`${prefix}/`)) {
      return null;
    }
  }

  // Reject dictionary placeholders, all-digit strings, or single-character repetition.
  if (
    PREDICTABLE_SLUGS.has(lowerSlug) ||
    /^(.)\1+$/.test(lowerSlug) ||
    /^[0-9/-]+$/.test(lowerSlug)
  ) {
    return null;
  }

  return raw;
}

export function getConfiguredAdminPanelPath(): string | null {
  const raw = process.env.ADMIN_PANEL_PATH;
  const validated = validateAdminPanelPath(raw);
  if (raw && !validated && !warnedInvalidAdminPath && process.env.NODE_ENV !== "test") {
    warnedInvalidAdminPath = true;
    console.warn("ADMIN_PANEL_PATH is malformed and will be ignored; admin panel stays disabled.");
  }
  return validated;
}

function decodePathnameSafe(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

export function isDirectAdminPageRequest(pathname: string): boolean {
  const candidates = [pathname, decodePathnameSafe(pathname)];
  for (const candidate of candidates) {
    const normalized = candidate.replace(/\/+/g, "/").toLowerCase();
    if (normalized === "/admin" || normalized.startsWith("/admin/")) {
      return true;
    }
  }
  return false;
}

export function isSecretAdminRouteRequest(
  pathname: string,
  configuredPath: string | null,
): boolean {
  if (!configuredPath) return false;

  const actualBuf = Buffer.from(pathname, "utf8");
  const expectedBuf = Buffer.from(configuredPath, "utf8");
  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function getGateSigningSecret(): string | null {
  const sessionSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (sessionSecret) return sessionSecret;

  const adminSecret = process.env.ADMIN_SECRET?.trim();
  return adminSecret || null;
}

export function computeAdminGateToken(configuredPath: string): string | null {
  const secretSeed = getGateSigningSecret();
  if (!secretSeed) return null;

  return crypto
    .createHmac("sha256", secretSeed)
    .update(`folio-admin-gate:${configuredPath}`, "utf8")
    .digest("base64url");
}

export function verifyAdminGateToken(
  headerValue: string | null,
  configuredPath: string | null,
): boolean {
  if (!headerValue || !configuredPath) return false;
  const expected = computeAdminGateToken(configuredPath);
  if (!expected) return false;

  const actualBuf = Buffer.from(headerValue, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
