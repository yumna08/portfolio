import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getClientIp } from "./rate-limit";
import { safeErrorResponse } from "./request-security";
import { logSecurityEvent } from "./security-log";

export const ADMIN_SESSION_COOKIE = "folio-admin-session";
export const LEGACY_ADMIN_COOKIE = "folio-admin-secret";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours
export const MIN_RECOMMENDED_SECRET_LENGTH = 16;

let warnedWeakSecrets = false;

export function isStrongSecret(secret: string | undefined): boolean {
  return Boolean(secret && secret.trim().length >= MIN_RECOMMENDED_SECRET_LENGTH);
}

function checkSecretStrengthOnce() {
  if (warnedWeakSecrets || process.env.NODE_ENV === "test") return;
  const adminSecret = process.env.ADMIN_SECRET?.trim();
  const sessionSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if ((adminSecret && !isStrongSecret(adminSecret)) || !isStrongSecret(sessionSecret)) {
    warnedWeakSecrets = true;
    console.warn(
      `admin-auth: ADMIN_SECRET and ADMIN_SESSION_SECRET should each be at least ${MIN_RECOMMENDED_SECRET_LENGTH} characters.`,
    );
  }
}

export type AdminSessionPayload = {
  sub: "admin";
  iat: number;
  exp: number;
  jti: string;
};

type VerifyTokenResult =
  | { valid: true; payload: AdminSessionPayload }
  | { valid: false; reason: string };

const primaryRevokedFile = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  "folio-data",
  "revoked-sessions.json",
);
const fallbackRevokedFile = path.join(
  /*turbopackIgnore: true*/ os.tmpdir(),
  "folio-revoked-sessions.json",
);
const revokedMemory = new Map<string, number>();

function getBaseSigningSecret(): string | null {
  checkSecretStrengthOnce();
  const sessionSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (sessionSecret) {
    if (process.env.ENFORCE_STRONG_ADMIN_SECRETS === "true" && !isStrongSecret(sessionSecret)) {
      return null;
    }
    return sessionSecret;
  }

  const adminSecret = process.env.ADMIN_SECRET?.trim();
  if (!adminSecret) return null;
  if (process.env.ENFORCE_STRONG_ADMIN_SECRETS === "true" && !isStrongSecret(adminSecret)) {
    return null;
  }
  return adminSecret;
}

function getSigningKey(): Buffer | null {
  const base = getBaseSigningSecret();
  if (!base) return null;
  return crypto
    .createHmac("sha256", "folio-admin-session-v1-key")
    .update(base, "utf8")
    .digest();
}

function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

async function readRevokedFromDisk(): Promise<Record<string, number>> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ primaryRevokedFile, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, number>;
    }
  } catch {
    try {
      const raw = await fs.readFile(/*turbopackIgnore: true*/ fallbackRevokedFile, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, number>;
      }
    } catch {
      // ignore missing/unreadable local store
    }
  }
  return {};
}

async function writeRevokedToDisk(entries: Record<string, number>): Promise<void> {
  const serialized = JSON.stringify(entries);
  try {
    await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(primaryRevokedFile), { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ primaryRevokedFile, serialized, "utf8");
    return;
  } catch {
    // fallback to tmpdir on read-only environments
  }

  try {
    await fs.writeFile(/*turbopackIgnore: true*/ fallbackRevokedFile, serialized, "utf8");
  } catch {
    // keep in-memory revocation set
  }
}

export async function revokeSessionId(jti: string, expSeconds: number): Promise<void> {
  const nowMs = Date.now();
  const expMs = expSeconds * 1000;
  if (expMs <= nowMs) return;

  revokedMemory.set(jti, expMs);

  const ttlMs = Math.max(1000, expMs - nowMs);
  if (isUpstashConfigured()) {
    const baseUrl = process.env.UPSTASH_REDIS_REST_URL!;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
    try {
      await fetch(`${baseUrl.replace(/\/+$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([["SET", `revoked:session:${jti}`, "1", "PX", ttlMs]]),
      });
    } catch {
      // still persist locally
    }
  }

  const disk = await readRevokedFromDisk();
  const merged: Record<string, number> = {};
  for (const [key, val] of Object.entries(disk)) {
    if (typeof val === "number" && val > nowMs) merged[key] = val;
  }
  for (const [key, val] of revokedMemory.entries()) {
    if (val > nowMs) merged[key] = val;
    else revokedMemory.delete(key);
  }
  await writeRevokedToDisk(merged);
}

async function isSessionRevoked(jti: string, nowMs = Date.now()): Promise<boolean> {
  const cachedExp = revokedMemory.get(jti);
  if (cachedExp !== undefined) {
    if (cachedExp > nowMs) return true;
    revokedMemory.delete(jti);
  }

  if (isUpstashConfigured()) {
    const baseUrl = process.env.UPSTASH_REDIS_REST_URL!;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
    try {
      const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([["GET", `revoked:session:${jti}`]]),
      });
      if (!res.ok) {
        // Fail closed when distributed revocation lookup fails
        return true;
      }
      const data = (await res.json()) as { result?: string | null }[];
      if (data?.[0]?.result) return true;
    } catch {
      // Fail closed when distributed revocation lookup is unreachable
      return true;
    }
  }

  const disk = await readRevokedFromDisk();
  const expOnDisk = disk[jti];
  if (typeof expOnDisk === "number" && expOnDisk > nowMs) {
    revokedMemory.set(jti, expOnDisk);
    return true;
  }
  return false;
}

export function verifyAdminSecret(candidate: string): boolean {
  checkSecretStrengthOnce();
  const configured = process.env.ADMIN_SECRET;
  if (!configured || !candidate) return false;
  if (process.env.ENFORCE_STRONG_ADMIN_SECRETS === "true" && !isStrongSecret(configured)) {
    return false;
  }

  const candidateHash = crypto.createHash("sha256").update(candidate, "utf8").digest();
  const configuredHash = crypto.createHash("sha256").update(configured, "utf8").digest();
  return crypto.timingSafeEqual(candidateHash, configuredHash);
}

export function createAdminSessionToken(
  ttlSeconds = ADMIN_SESSION_TTL_SECONDS,
  nowMs = Date.now(),
): string {
  const key = getSigningKey();
  if (!key) {
    throw new Error("Admin session signing secret is not configured.");
  }

  const iat = Math.floor(nowMs / 1000);
  const payload: AdminSessionPayload = {
    sub: "admin",
    iat,
    exp: iat + ttlSeconds,
    jti: crypto.randomUUID(),
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signingInput = `v1.${payloadB64}`;
  const signatureB64 = crypto
    .createHmac("sha256", key)
    .update(signingInput, "utf8")
    .digest("base64url");

  return `${signingInput}.${signatureB64}`;
}

export async function verifyAdminSessionToken(
  token: string | undefined,
  nowMs = Date.now(),
): Promise<VerifyTokenResult> {
  if (!token) {
    return { valid: false, reason: "missing_token" };
  }

  const key = getSigningKey();
  if (!key) {
    return { valid: false, reason: "admin_not_configured" };
  }

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || !parts[1] || !parts[2]) {
    return { valid: false, reason: "malformed_token" };
  }

  const [version, payloadB64, sigB64] = parts;
  const signingInput = `${version}.${payloadB64}`;

  const expectedSig = crypto
    .createHmac("sha256", key)
    .update(signingInput, "utf8")
    .digest();

  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, "base64url");
  } catch {
    return { valid: false, reason: "invalid_signature_encoding" };
  }

  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    return { valid: false, reason: "invalid_signature" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return { valid: false, reason: "invalid_payload_json" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { valid: false, reason: "invalid_payload_shape" };
  }

  const candidate = parsed as Partial<AdminSessionPayload>;
  if (
    candidate.sub !== "admin" ||
    typeof candidate.iat !== "number" ||
    typeof candidate.exp !== "number" ||
    !Number.isFinite(candidate.iat) ||
    !Number.isFinite(candidate.exp) ||
    typeof candidate.jti !== "string" ||
    candidate.jti.length < 8
  ) {
    return { valid: false, reason: "invalid_claims" };
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (candidate.exp <= candidate.iat || nowSec >= candidate.exp) {
    return { valid: false, reason: "expired_token" };
  }
  if (candidate.iat > nowSec + 60) {
    return { valid: false, reason: "token_issued_in_future" };
  }

  if (await isSessionRevoked(candidate.jti, nowMs)) {
    return { valid: false, reason: "revoked_token" };
  }

  return {
    valid: true,
    payload: {
      sub: "admin",
      iat: candidate.iat,
      exp: candidate.exp,
      jti: candidate.jti,
    },
  };
}

export async function revokeAdminSessionToken(token: string | undefined): Promise<void> {
  const verified = await verifyAdminSessionToken(token);
  if (verified.valid) {
    await revokeSessionId(verified.payload.jti, verified.payload.exp);
  }
}

export function getCookieFromHeader(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIndex + 1).trim());
    }
  }
  return undefined;
}

export async function readAdminSessionTokenFromRequest(
  request?: Request,
): Promise<string | undefined> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  } catch {
    if (request) {
      return getCookieFromHeader(request.headers.get("cookie"), ADMIN_SESSION_COOKIE);
    }
    return undefined;
  }
}

export async function isAdminAuthorized(request?: Request): Promise<boolean> {
  const token = await readAdminSessionTokenFromRequest(request);
  const result = await verifyAdminSessionToken(token);
  return result.valid;
}

export async function requireAdminApiAuth(request: Request): Promise<NextResponse | null> {
  const authorized = await isAdminAuthorized(request);
  if (authorized) return null;

  logSecurityEvent({
    event: "auth.unauthorized",
    path: new URL(request.url).pathname,
    method: request.method,
    ip: getClientIp(request),
    reason: "Missing or invalid admin session",
  });
  return safeErrorResponse(401, "Unauthorized.");
}

export function getAdminCookieOptions(maxAge = ADMIN_SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function resetSessionRevocationStoreForTests(): Promise<void> {
  revokedMemory.clear();
  try {
    await fs.unlink(/*turbopackIgnore: true*/ primaryRevokedFile);
  } catch {
    // ignore if missing
  }
  try {
    await fs.unlink(/*turbopackIgnore: true*/ fallbackRevokedFile);
  } catch {
    // ignore if missing
  }
}
