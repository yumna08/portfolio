import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { logSecurityEvent } from "./security-log";

export type RateLimitRule = {
  id: string;
  limit: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  backend: "upstash" | "local";
};

export const RATE_LIMIT_RULES = {
  adminLogin: { id: "admin-login", limit: 5, windowMs: 15 * 60 * 1000 },
  adminUpload: { id: "admin-upload", limit: 15, windowMs: 10 * 60 * 1000 },
  contact: { id: "contact", limit: 5, windowMs: 10 * 60 * 1000 },
  assistant: { id: "assistant", limit: 20, windowMs: 60 * 1000 },
} as const satisfies Record<string, RateLimitRule>;

type WindowEntry = {
  count: number;
  resetAt: number;
};

const memoryBuckets = new Map<string, WindowEntry>();
let warnedMissingDistributedStore = false;
let localRateLimitMutex: Promise<void> = Promise.resolve();

async function withRateLimitLock<T>(task: () => Promise<T>): Promise<T> {
  const prev = localRateLimitMutex;
  let release!: () => void;
  localRateLimitMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await task();
  } finally {
    release();
  }
}

const primaryRateLimitFile = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  "folio-data",
  "rate-limits.json",
);
const fallbackRateLimitFile = path.join(
  /*turbopackIgnore: true*/ os.tmpdir(),
  "folio-rate-limits.json",
);

function normalizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let trimmed = raw.trim();
  if (!trimmed) return null;
  // Strip IPv6 brackets or IPv4 :port if present
  if (trimmed.startsWith("[")) {
    const close = trimmed.indexOf("]");
    if (close > 1) trimmed = trimmed.slice(1, close);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(trimmed)) {
    trimmed = trimmed.split(":")[0] ?? trimmed;
  }
  return net.isIP(trimmed) !== 0 ? trimmed.slice(0, 64) : null;
}

function hasValidProxySecret(request: Request): boolean {
  const configured = process.env.TRUSTED_PROXY_SECRET?.trim();
  if (!configured) return true;
  const supplied = request.headers.get("x-trusted-proxy-secret")?.trim() ?? "";
  if (!supplied) return false;
  const a = crypto.createHash("sha256").update(supplied, "utf8").digest();
  const b = crypto.createHash("sha256").update(configured, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Extracts client IP strictly according to configured trusted proxy topology.
 * Never trusts client-supplied X-Forwarded-For / CF-Connecting-IP headers by default.
 */
export function getClientIp(request: Request): string {
  const trustProxy = process.env.TRUST_PROXY?.trim().toLowerCase();

  if (trustProxy === "cloudflare") {
    // Only accept CF-Connecting-IP when Cloudflare edge metadata + optional shared proxy secret verify.
    if (request.headers.get("cf-ray") && hasValidProxySecret(request)) {
      const cfIp = normalizeIpCandidate(request.headers.get("cf-connecting-ip"));
      if (cfIp) return cfIp;
    }
    return "unverified-proxy";
  }

  if (trustProxy === "vercel" || (!trustProxy && process.env.VERCEL === "1")) {
    if (hasValidProxySecret(request)) {
      const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
      if (vercelForwarded) {
        const parts = vercelForwarded.split(",").map((s) => s.trim()).filter(Boolean);
        for (let i = parts.length - 1; i >= 0; i--) {
          const valid = normalizeIpCandidate(parts[i]);
          if (valid) return valid;
        }
      }
      const realIp = normalizeIpCandidate(request.headers.get("x-real-ip"));
      if (realIp) return realIp;
    }
    return "unverified-proxy";
  }

  if (trustProxy === "reverse-proxy" || trustProxy === "true") {
    if (!hasValidProxySecret(request)) {
      return "unverified-proxy";
    }
    const hopsRaw = Number(process.env.TRUSTED_PROXY_HOPS ?? "1");
    const hops = Number.isInteger(hopsRaw) && hopsRaw >= 1 ? Math.min(hopsRaw, 10) : 1;

    const forwardedFor = request.headers.get("x-forwarded-for");
    if (forwardedFor) {
      const parts = forwardedFor.split(",").map((s) => s.trim()).filter(Boolean);
      if (parts.length > 0) {
        // Select from the right side (closest trusted proxy) so client-prepended values are ignored.
        const idx = Math.max(0, parts.length - hops);
        const valid = normalizeIpCandidate(parts[idx]);
        if (valid) return valid;
      }
    }

    const realIp = normalizeIpCandidate(request.headers.get("x-real-ip"));
    if (realIp) return realIp;
  }

  return "direct";
}

function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

async function checkUpstashRateLimit(
  bucketKey: string,
  rule: RateLimitRule,
): Promise<RateLimitResult | null> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!baseUrl || !token) return null;

  const redisKey = `ratelimit:${bucketKey}`;
  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, rule.windowMs, "NX"],
        ["PTTL", redisKey],
      ]),
    });

    if (!res.ok) return null;
    const pipeline = (await res.json()) as { result?: number }[];
    const count = Number(pipeline?.[0]?.result ?? 1);
    const pttlRaw = Number(pipeline?.[2]?.result ?? rule.windowMs);
    const pttl = pttlRaw > 0 ? pttlRaw : rule.windowMs;
    const resetAt = Date.now() + pttl;
    const remaining = Math.max(0, rule.limit - count);

    return {
      allowed: count <= rule.limit,
      limit: rule.limit,
      remaining,
      resetAt,
      retryAfterSeconds: Math.max(1, Math.ceil(pttl / 1000)),
      backend: "upstash",
    };
  } catch {
    return null;
  }
}

async function readLocalBuckets(): Promise<Record<string, WindowEntry>> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ primaryRateLimitFile, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, WindowEntry>;
    }
  } catch {
    try {
      const raw = await fs.readFile(/*turbopackIgnore: true*/ fallbackRateLimitFile, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, WindowEntry>;
      }
    } catch {
      // ignore missing/unreadable local store
    }
  }
  return {};
}

async function writeLocalBuckets(buckets: Record<string, WindowEntry>): Promise<void> {
  const serialized = JSON.stringify(buckets);
  try {
    await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(primaryRateLimitFile), { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ primaryRateLimitFile, serialized, "utf8");
    return;
  } catch {
    // fallback to tmpdir on read-only environments
  }

  try {
    await fs.writeFile(/*turbopackIgnore: true*/ fallbackRateLimitFile, serialized, "utf8");
  } catch {
    // memoryBuckets still tracks state for this instance
  }
}

async function checkLocalRateLimit(
  bucketKey: string,
  rule: RateLimitRule,
  now = Date.now(),
): Promise<RateLimitResult> {
  return withRateLimitLock(async () => {
    if (
      (process.env.VERCEL === "1" || process.env.CF_PAGES === "1") &&
      !warnedMissingDistributedStore &&
      !isUpstashConfigured()
    ) {
      warnedMissingDistributedStore = true;
      console.warn(
        "rate-limit: UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set; falling back to instance-local rate limiting.",
      );
    }

    const persisted = await readLocalBuckets();
    for (const [k, v] of Object.entries(persisted)) {
      if (!memoryBuckets.has(k) && v && typeof v.resetAt === "number" && v.resetAt > now) {
        memoryBuckets.set(k, v);
      }
    }

    // Prune expired buckets
    for (const [k, v] of memoryBuckets.entries()) {
      if (v.resetAt <= now) {
        memoryBuckets.delete(k);
      }
    }

    const existing = memoryBuckets.get(bucketKey);
    const current: WindowEntry =
      existing && existing.resetAt > now
        ? { count: existing.count + 1, resetAt: existing.resetAt }
        : { count: 1, resetAt: now + rule.windowMs };

    memoryBuckets.set(bucketKey, current);

    const snapshot: Record<string, WindowEntry> = {};
    for (const [k, v] of memoryBuckets.entries()) {
      if (v.resetAt > now) snapshot[k] = v;
    }
    await writeLocalBuckets(snapshot);

    const remaining = Math.max(0, rule.limit - current.count);
    const msLeft = Math.max(1, current.resetAt - now);

    return {
      allowed: current.count <= rule.limit,
      limit: rule.limit,
      remaining,
      resetAt: current.resetAt,
      retryAfterSeconds: Math.max(1, Math.ceil(msLeft / 1000)),
      backend: "local",
    };
  });
}

export async function checkRateLimit(
  request: Request,
  rule: RateLimitRule,
  keySuffix?: string,
): Promise<RateLimitResult> {
  const ip = getClientIp(request);
  const bucketKey = `${rule.id}:${keySuffix ?? ip}`;

  if (isUpstashConfigured()) {
    const remote = await checkUpstashRateLimit(bucketKey, rule);
    if (remote) {
      if (!remote.allowed) {
        logSecurityEvent({
          event: rule.id === "admin-login" ? "auth.rate_limited" : "api.rate_limited",
          path: new URL(request.url).pathname,
          method: request.method,
          ip,
          reason: `Rate limit exceeded for ${rule.id}`,
        });
      }
      return remote;
    }
  }

  const local = await checkLocalRateLimit(bucketKey, rule);
  if (!local.allowed) {
    logSecurityEvent({
      event: rule.id === "admin-login" ? "auth.rate_limited" : "api.rate_limited",
      path: new URL(request.url).pathname,
      method: request.method,
      ip,
      reason: `Rate limit exceeded for ${rule.id}`,
    });
  }
  return local;
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function resetRateLimitStoreForTests(): Promise<void> {
  memoryBuckets.clear();
  try {
    await fs.unlink(/*turbopackIgnore: true*/ primaryRateLimitFile);
  } catch {
    // ignore if missing
  }
  try {
    await fs.unlink(/*turbopackIgnore: true*/ fallbackRateLimitFile);
  } catch {
    // ignore if missing
  }
}
