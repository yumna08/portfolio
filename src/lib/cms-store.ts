import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defaultProfile } from "@/data/profile";
import {
  cmsDocumentSchema,
  filterPublishedPortfolio,
  normalizePortfolioProfile,
  portfolioSchema,
  type AdminActivityEntry,
  type CmsDocument,
  type PortfolioProfile,
} from "./portfolio-schema";

const storageDir = path.join(/*turbopackIgnore: true*/ process.cwd(), "folio-data");
const cmsFile = path.join(/*turbopackIgnore: true*/ storageDir, "cms.json");
const portfolioFile = path.join(/*turbopackIgnore: true*/ storageDir, "portfolio.json");
const fallbackCmsFile = path.join(/*turbopackIgnore: true*/ os.tmpdir(), "folio-cms.json");

const REDIS_CMS_KEY = "folio:cms:document";

export class CmsConflictError extends Error {
  currentVersion: number;

  constructor(currentVersion: number) {
    super("Content was modified elsewhere. Please refresh to load the latest version.");
    this.name = "CmsConflictError";
    this.currentVersion = currentVersion;
  }
}

export class StoragePersistenceError extends Error {
  constructor(message = "Unable to persist CMS content to storage.") {
    super(message);
    this.name = "StoragePersistenceError";
  }
}

export type StorageDiagnostics = {
  backend: "upstash-redis" | "local-filesystem";
  writable: boolean;
  cmsStorage: "upstash-redis" | "local-filesystem";
  uploadsStorage: "local-filesystem-only";
  durableUploads: boolean;
  serverlessDetected: boolean;
  warning?: string;
};

const REDIS_CMS_CAS_LUA = `
local current = redis.call('GET', KEYS[1])
local expected = tonumber(ARGV[1])
if not current then
  if expected and expected ~= 0 then
    return {'CONFLICT', '0'}
  end
  redis.call('SET', KEYS[1], ARGV[2])
  return {'OK', '0'}
end
local curVer = nil
if cjson then
  local ok, doc = pcall(cjson.decode, current)
  if ok and type(doc) == 'table' then
    curVer = tonumber(doc.version)
  end
end
if not curVer then
  local m = string.match(current, '"version"%s*:%s*(%d+)')
  curVer = tonumber(m)
end
if not curVer or (expected and curVer ~= expected) then
  return {'CONFLICT', tostring(curVer or 0)}
end
redis.call('SET', KEYS[1], ARGV[2])
return {'OK', tostring(curVer)}
`;

function isServerlessRuntime(): boolean {
  return Boolean(
    process.env.VERCEL === "1" ||
      process.env.CF_PAGES === "1" ||
      process.env.CF_WORKER === "1" ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NETLIFY === "true",
  );
}

// In-process mutex to serialize read-modify-write operations on local filesystem
let localMutex: Promise<void> = Promise.resolve();

async function withLocalLock<T>(task: () => Promise<T>): Promise<T> {
  const prev = localMutex;
  let release!: () => void;
  localMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    return await task();
  } finally {
    release();
  }
}

function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

async function upstashCommand<T = unknown>(command: unknown[]): Promise<T | null> {
  const baseUrl = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!baseUrl || !token) return null;

  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([command]),
  });

  if (!res.ok) {
    throw new StoragePersistenceError("Distributed storage request failed.");
  }
  const payload = (await res.json()) as { result?: T; error?: string }[];
  if (payload?.[0]?.error) {
    throw new StoragePersistenceError("Distributed storage command failed.");
  }
  return (payload?.[0]?.result ?? null) as T | null;
}

async function atomicWriteFile(targetPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = path.join(
    /*turbopackIgnore: true*/ dir,
    `.${path.basename(targetPath)}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`,
  );
  await fs.writeFile(/*turbopackIgnore: true*/ tempPath, content, "utf8");
  await fs.rename(/*turbopackIgnore: true*/ tempPath, /*turbopackIgnore: true*/ targetPath);
}

function buildInitialCmsDocument(seedProfile: PortfolioProfile): CmsDocument {
  const normalized = normalizePortfolioProfile(seedProfile);
  const now = new Date().toISOString();
  return {
    version: 1,
    updatedAt: now,
    publishedAt: now,
    draft: normalized,
    published: normalized,
    activityLog: [
      {
        id: `init-${Date.now()}`,
        timestamp: now,
        action: "cms.initialized",
        summary: "Initialized CMS document from verified portfolio data.",
      },
    ],
  };
}

function normalizeCmsDocument(doc: CmsDocument): CmsDocument {
  return {
    ...doc,
    draft: normalizePortfolioProfile(doc.draft),
    published: normalizePortfolioProfile(doc.published),
    activityLog: doc.activityLog.slice(0, 200),
  };
}

async function loadLegacyPortfolioSeed(): Promise<PortfolioProfile> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ portfolioFile, "utf8");
    const parsed = portfolioSchema.parse(JSON.parse(raw));
    return normalizePortfolioProfile(parsed);
  } catch {
    return normalizePortfolioProfile(defaultProfile);
  }
}

async function readLocalCmsDocument(): Promise<CmsDocument> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ cmsFile, "utf8");
    const parsed = cmsDocumentSchema.parse(JSON.parse(raw));
    return normalizeCmsDocument(parsed);
  } catch {
    try {
      const rawFallback = await fs.readFile(/*turbopackIgnore: true*/ fallbackCmsFile, "utf8");
      const parsedFallback = cmsDocumentSchema.parse(JSON.parse(rawFallback));
      return normalizeCmsDocument(parsedFallback);
    } catch {
      const seed = await loadLegacyPortfolioSeed();
      return buildInitialCmsDocument(seed);
    }
  }
}

async function writeLocalCmsDocument(doc: CmsDocument): Promise<void> {
  const serializedCms = `${JSON.stringify(doc, null, 2)}\n`;
  const serializedPortfolio = `${JSON.stringify(doc.published, null, 2)}\n`;

  try {
    await atomicWriteFile(cmsFile, serializedCms);
    await atomicWriteFile(portfolioFile, serializedPortfolio);
    return;
  } catch {
    if (isServerlessRuntime()) {
      try {
        await atomicWriteFile(fallbackCmsFile, serializedCms);
        throw new StoragePersistenceError(
          "Local filesystem is read-only in serverless mode. Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for durable production writes.",
        );
      } catch (err) {
        if (err instanceof StoragePersistenceError) throw err;
      }
    }
    throw new StoragePersistenceError("Unable to write CMS data to local storage.");
  }
}

export async function getCmsDocument(): Promise<CmsDocument> {
  if (isUpstashConfigured()) {
    try {
      const raw = await upstashCommand<string>(["GET", REDIS_CMS_KEY]);
      if (typeof raw === "string" && raw.length > 0) {
        return normalizeCmsDocument(cmsDocumentSchema.parse(JSON.parse(raw)));
      }
      const seed = await readLocalCmsDocument();
      // Set only if still absent (NX) to avoid racing another cold instance
      await upstashCommand(["SET", REDIS_CMS_KEY, JSON.stringify(seed), "NX"]);
      const afterSeed = await upstashCommand<string>(["GET", REDIS_CMS_KEY]);
      if (typeof afterSeed === "string" && afterSeed.length > 0) {
        return normalizeCmsDocument(cmsDocumentSchema.parse(JSON.parse(afterSeed)));
      }
      return seed;
    } catch {
      // Fallback to local seed read if Redis read fails transiently
    }
  }

  return readLocalCmsDocument();
}

function appendActivity(
  existing: AdminActivityEntry[],
  action: string,
  summary: string,
): AdminActivityEntry[] {
  const entry: AdminActivityEntry = {
    id: `${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    timestamp: new Date().toISOString(),
    action,
    summary: summary.slice(0, 280),
  };
  return [entry, ...existing].slice(0, 200);
}

async function commitCmsDocument(
  expectedVersion: number | undefined,
  updater: (current: CmsDocument) => CmsDocument,
): Promise<CmsDocument> {
  if (isUpstashConfigured()) {
    const raw = await upstashCommand<string>(["GET", REDIS_CMS_KEY]);
    const current =
      typeof raw === "string" && raw.length > 0
        ? normalizeCmsDocument(cmsDocumentSchema.parse(JSON.parse(raw)))
        : await readLocalCmsDocument();
    const expectedRedisVersion = raw ? current.version : 0;

    if (expectedVersion !== undefined && current.version !== expectedVersion) {
      throw new CmsConflictError(current.version);
    }

    const next = normalizeCmsDocument(updater(current));
    const casResult = await upstashCommand<[string, string]>([
      "EVAL",
      REDIS_CMS_CAS_LUA,
      "1",
      REDIS_CMS_KEY,
      String(expectedVersion ?? expectedRedisVersion),
      JSON.stringify(next),
    ]);

    if (!Array.isArray(casResult) || casResult[0] !== "OK") {
      const actualVersion = Number(casResult?.[1] ?? current.version);
      throw new CmsConflictError(
        Number.isFinite(actualVersion) && actualVersion > 0 ? actualVersion : current.version,
      );
    }

    // Best-effort local sync when filesystem is writable
    try {
      await atomicWriteFile(cmsFile, `${JSON.stringify(next, null, 2)}\n`);
      await atomicWriteFile(portfolioFile, `${JSON.stringify(next.published, null, 2)}\n`);
    } catch {
      // ignore on read-only serverless
    }
    return next;
  }

  return withLocalLock(async () => {
    const current = await readLocalCmsDocument();
    if (expectedVersion !== undefined && current.version !== expectedVersion) {
      throw new CmsConflictError(current.version);
    }
    const next = normalizeCmsDocument(updater(current));
    await writeLocalCmsDocument(next);
    return next;
  });
}

export async function saveCmsDraft(params: {
  draft: PortfolioProfile;
  expectedVersion?: number;
  summary?: string;
}): Promise<CmsDocument> {
  const validatedDraft = normalizePortfolioProfile(portfolioSchema.parse(params.draft));
  return commitCmsDocument(params.expectedVersion, (current) => ({
    ...current,
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    draft: validatedDraft,
    activityLog: appendActivity(
      current.activityLog,
      "draft.saved",
      params.summary || "Saved draft portfolio changes.",
    ),
  }));
}

export async function publishCmsDraft(params?: {
  expectedVersion?: number;
  summary?: string;
}): Promise<CmsDocument> {
  return commitCmsDocument(params?.expectedVersion, (current) => {
    const now = new Date().toISOString();
    return {
      ...current,
      version: current.version + 1,
      updatedAt: now,
      publishedAt: now,
      published: normalizePortfolioProfile(current.draft),
      activityLog: appendActivity(
        current.activityLog,
        "cms.published",
        params?.summary || "Published draft changes to live portfolio.",
      ),
    };
  });
}

export async function discardCmsDraft(params?: {
  expectedVersion?: number;
}): Promise<CmsDocument> {
  return commitCmsDocument(params?.expectedVersion, (current) => ({
    ...current,
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    draft: normalizePortfolioProfile(current.published),
    activityLog: appendActivity(
      current.activityLog,
      "draft.discarded",
      "Discarded unpublished draft changes and restored published state.",
    ),
  }));
}

export async function saveAndPublishPortfolio(params: {
  profile: PortfolioProfile;
  expectedVersion?: number;
  summary?: string;
}): Promise<CmsDocument> {
  const validated = normalizePortfolioProfile(portfolioSchema.parse(params.profile));
  return commitCmsDocument(params.expectedVersion, (current) => {
    const now = new Date().toISOString();
    return {
      ...current,
      version: current.version + 1,
      updatedAt: now,
      publishedAt: now,
      draft: validated,
      published: validated,
      activityLog: appendActivity(
        current.activityLog,
        "cms.published",
        params.summary || "Updated and published portfolio content.",
      ),
    };
  });
}

export async function restoreCmsFromBackup(params: {
  cms: CmsDocument;
  expectedVersion?: number;
}): Promise<CmsDocument> {
  const validated = normalizeCmsDocument(cmsDocumentSchema.parse(params.cms));
  return commitCmsDocument(params.expectedVersion, (current) => ({
    ...validated,
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    activityLog: appendActivity(
      current.activityLog,
      "backup.restored",
      "Restored portfolio CMS state from validated backup.",
    ),
  }));
}

export async function getPublishedPortfolio(): Promise<PortfolioProfile> {
  const doc = await getCmsDocument();
  return filterPublishedPortfolio(doc.published);
}

export async function getStorageDiagnostics(): Promise<StorageDiagnostics> {
  const serverlessDetected = isServerlessRuntime();

  if (isUpstashConfigured()) {
    return {
      backend: "upstash-redis",
      writable: true,
      cmsStorage: "upstash-redis",
      uploadsStorage: "local-filesystem-only",
      durableUploads: !serverlessDetected,
      serverlessDetected,
      warning: serverlessDetected
        ? "CMS and inbox use Upstash Redis, but uploaded media (public/uploads) and RAG documents (folio-data/rag) use ephemeral local disk and are not durable across serverless deployments."
        : undefined,
    };
  }

  let writable = false;
  try {
    await fs.mkdir(/*turbopackIgnore: true*/ storageDir, { recursive: true });
    await fs.access(/*turbopackIgnore: true*/ storageDir, fs.constants.W_OK);
    writable = true;
  } catch {
    writable = false;
  }

  return {
    backend: "local-filesystem",
    writable,
    cmsStorage: "local-filesystem",
    uploadsStorage: "local-filesystem-only",
    durableUploads: writable && !serverlessDetected,
    serverlessDetected,
    warning:
      !writable || serverlessDetected
        ? "Running without Upstash Redis on a serverless or read-only filesystem. Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for durable CMS and inbox writes; local media/RAG uploads remain non-durable in serverless environments."
        : undefined,
  };
}

export async function resetCmsStoreForTests(): Promise<void> {
  try {
    await fs.unlink(/*turbopackIgnore: true*/ cmsFile);
  } catch {
    // ignore if missing
  }
  try {
    await fs.unlink(/*turbopackIgnore: true*/ fallbackCmsFile);
  } catch {
    // ignore if missing
  }
}
