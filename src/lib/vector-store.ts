/**
 * vector-store.ts
 *
 * Stores and queries indexed chunks across:
 * - ChromaDB HTTP server when `CHROMA_URL` is set
 * - Upstash Redis when `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` are set
 * - Local JSON file (`folio-data/vectors.json`) with atomic writes and mutex locking
 *
 * Raw embeddings are stored internally and never returned by public retrieval APIs.
 */

import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Embedding } from "./embeddings";

export type Metadata = {
  file: string;
  title?: string;
  category?: string;
  sourceType?: "portfolio" | "knowledge" | "uploaded";
  sourceId?: string;
  contentHash?: string;
  [k: string]: unknown;
};

export type VectorItem = {
  id: string;
  embedding?: Embedding;
  text: string;
  metadata: Metadata;
  createdAt: string;
};

export type StoredVectorEnvelope = {
  indexVersion: number;
  updatedAt: string | null;
  items: VectorItem[];
};

export class VectorIndexConflictError extends Error {
  currentVersion: number;

  constructor(currentVersion: number) {
    super("Vector index was updated concurrently by a newer operation.");
    this.name = "VectorIndexConflictError";
    this.currentVersion = currentVersion;
  }
}

export class VectorStorePersistenceError extends Error {
  constructor(message = "Unable to persist vector index to configured storage.") {
    super(message);
    this.name = "VectorStorePersistenceError";
  }
}

export type VectorStoreDiagnostics = {
  backend: "upstash-redis" | "local-filesystem";
  indexVersion: number;
  updatedAt: string | null;
  totalItems: number;
  embeddedItems: number;
  corruptedDetected: boolean;
  concurrencyModel: "distributed-redis-lua-cas" | "single-process-mutex-and-atomic-rename";
};

const primaryStorePath = path.join(/*turbopackIgnore: true*/ process.cwd(), "folio-data", "vectors.json");
const fallbackStorePath = path.join(/*turbopackIgnore: true*/ os.tmpdir(), "folio-vectors.json");
const REDIS_VECTORS_KEY = "folio:rag:vectors:v1";

const REDIS_VECTORS_CAS_LUA = `
local current = redis.call('GET', KEYS[1])
local expected = tonumber(ARGV[1])
local curVer = 0
if current then
  if cjson then
    local ok, parsed = pcall(cjson.decode, current)
    if ok and type(parsed) == 'table' and parsed.indexVersion then
      curVer = tonumber(parsed.indexVersion) or 0
    end
  end
  if curVer == 0 then
    local m = string.match(current, '"indexVersion"%s*:%s*(%d+)')
    curVer = tonumber(m) or 0
  end
end
if expected and expected >= 0 and curVer ~= expected then
  return {'CONFLICT', tostring(curVer)}
end
redis.call('SET', KEYS[1], ARGV[2])
return {'OK', tostring(curVer + 1)}
`;

let vectorMutex: Promise<void> = Promise.resolve();
let memoryEnvelope: StoredVectorEnvelope | null = null;
let lastCorruptedDetected = false;

async function withVectorLock<T>(task: () => Promise<T>): Promise<T> {
  const prev = vectorMutex;
  let release!: () => void;
  vectorMutex = new Promise<void>((resolve) => {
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

  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([command]),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: T }[];
    return (data?.[0]?.result ?? null) as T | null;
  } catch {
    return null;
  }
}

async function atomicWriteFile(targetPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(/*turbopackIgnore: true*/ dir, { recursive: true });
  const tmpPath = path.join(
    /*turbopackIgnore: true*/ dir,
    `.${path.basename(targetPath)}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`,
  );
  await fs.writeFile(/*turbopackIgnore: true*/ tmpPath, content, "utf8");
  await fs.rename(/*turbopackIgnore: true*/ tmpPath, /*turbopackIgnore: true*/ targetPath);
}

function isValidVectorItem(raw: unknown): raw is VectorItem {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const candidate = raw as Partial<VectorItem>;
  if (typeof candidate.id !== "string" || !candidate.id) return false;
  if (typeof candidate.text !== "string") return false;
  if (
    candidate.embedding !== undefined &&
    (!Array.isArray(candidate.embedding) ||
      candidate.embedding.some((n) => typeof n !== "number" || !Number.isFinite(n)))
  ) {
    return false;
  }
  if (!candidate.metadata || typeof candidate.metadata !== "object") return false;
  return true;
}

function parseStoredVectorPayload(rawValue: unknown): StoredVectorEnvelope | null {
  if (Array.isArray(rawValue)) {
    const validItems = rawValue.filter(isValidVectorItem);
    if (validItems.length !== rawValue.length) {
      lastCorruptedDetected = true;
    }
    return {
      indexVersion: 0,
      updatedAt: null,
      items: validItems,
    };
  }
  if (rawValue && typeof rawValue === "object") {
    const candidate = rawValue as Partial<StoredVectorEnvelope>;
    if (Array.isArray(candidate.items)) {
      const validItems = candidate.items.filter(isValidVectorItem);
      if (validItems.length !== candidate.items.length) {
        lastCorruptedDetected = true;
      }
      return {
        indexVersion:
          typeof candidate.indexVersion === "number" && Number.isFinite(candidate.indexVersion)
            ? candidate.indexVersion
            : 0,
        updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : null,
        items: validItems,
      };
    }
  }
  return null;
}

function logCorruptionOnce(source: string): void {
  lastCorruptedDetected = true;
  if (process.env.NODE_ENV !== "test" && process.env.DISABLE_SECURITY_LOGS !== "1") {
    console.warn(`vector-store: corrupted vector store detected (${source}); using safe fallback.`);
  }
}

export async function readStoredVectorState(): Promise<StoredVectorEnvelope> {
  if (isUpstashConfigured()) {
    const raw = await upstashCommand<string>(["GET", REDIS_VECTORS_KEY]);
    if (typeof raw === "string" && raw.length > 0) {
      try {
        const envelope = parseStoredVectorPayload(JSON.parse(raw));
        if (envelope) {
          memoryEnvelope = envelope;
          return envelope;
        }
        logCorruptionOnce("upstash-redis");
      } catch {
        logCorruptionOnce("upstash-redis");
      }
    }
  }

  if (memoryEnvelope !== null) {
    return memoryEnvelope;
  }

  for (const candidate of [primaryStorePath, fallbackStorePath]) {
    try {
      const raw = await fs.readFile(/*turbopackIgnore: true*/ candidate, "utf8");
      const envelope = parseStoredVectorPayload(JSON.parse(raw));
      if (envelope) {
        memoryEnvelope = envelope;
        return envelope;
      }
      logCorruptionOnce(path.basename(candidate));
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code && code !== "ENOENT") {
        logCorruptionOnce(path.basename(candidate));
      } else if (err instanceof SyntaxError) {
        logCorruptionOnce(path.basename(candidate));
      }
    }
  }

  return { indexVersion: 0, updatedAt: null, items: [] };
}

export async function readAllStoredVectors(): Promise<VectorItem[]> {
  const state = await readStoredVectorState();
  return state.items;
}

async function writeStoredEnvelope(
  items: VectorItem[],
  expectedVersion?: number,
): Promise<StoredVectorEnvelope> {
  const current = await readStoredVectorState();
  if (expectedVersion !== undefined && current.indexVersion !== expectedVersion) {
    throw new VectorIndexConflictError(current.indexVersion);
  }

  const nextEnvelope: StoredVectorEnvelope = {
    indexVersion: current.indexVersion + 1,
    updatedAt: new Date().toISOString(),
    items,
  };
  const serialized = JSON.stringify(nextEnvelope);

  if (isUpstashConfigured()) {
    const cas = await upstashCommand<[string, string]>([
      "EVAL",
      REDIS_VECTORS_CAS_LUA,
      "1",
      REDIS_VECTORS_KEY,
      String(expectedVersion ?? current.indexVersion),
      serialized,
    ]);
    if (cas === null) {
      throw new VectorStorePersistenceError(
        "Distributed vector store (Upstash Redis) is unavailable; index write was aborted.",
      );
    }
    if (Array.isArray(cas) && cas[0] === "CONFLICT") {
      const actualVer = Number(cas[1] ?? current.indexVersion);
      throw new VectorIndexConflictError(Number.isFinite(actualVer) ? actualVer : current.indexVersion);
    }
  }

  lastCorruptedDetected = false;
  memoryEnvelope = nextEnvelope;

  try {
    await atomicWriteFile(primaryStorePath, serialized);
  } catch {
    try {
      await atomicWriteFile(fallbackStorePath, serialized);
    } catch {
      if (!isUpstashConfigured()) {
        throw new VectorStorePersistenceError("Unable to write vector index to local storage.");
      }
    }
  }

  return nextEnvelope;
}

export async function getVectorStoreDiagnostics(): Promise<VectorStoreDiagnostics> {
  const state = await readStoredVectorState();
  const embeddedItems = state.items.filter(
    (item) => Array.isArray(item.embedding) && item.embedding.length > 0,
  ).length;

  return {
    backend: isUpstashConfigured() ? "upstash-redis" : "local-filesystem",
    indexVersion: state.indexVersion,
    updatedAt: state.updatedAt,
    totalItems: state.items.length,
    embeddedItems,
    corruptedDetected: lastCorruptedDetected,
    concurrencyModel: isUpstashConfigured()
      ? "distributed-redis-lua-cas"
      : "single-process-mutex-and-atomic-rename",
  };
}

export async function replaceAllVectors(
  items: VectorItem[],
  options?: { expectedVersion?: number },
): Promise<StoredVectorEnvelope> {
  const chromaUrl = process.env.CHROMA_URL;
  if (chromaUrl) {
    try {
      await fetch(new URL("/collections/replace", chromaUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // also maintain local/Redis store cleanly
    }
  }

  return withVectorLock(() => writeStoredEnvelope(items, options?.expectedVersion));
}

export async function deleteVectorsBySourceId(sourceId: string): Promise<void> {
  await withVectorLock(async () => {
    const current = await readStoredVectorState();
    const filtered = current.items.filter((item) => item.metadata?.sourceId !== sourceId);
    if (filtered.length !== current.items.length) {
      await writeStoredEnvelope(filtered, current.indexVersion);
    }
  });
}

export async function upsertVectors(items: VectorItem[]): Promise<void> {
  const chromaUrl = process.env.CHROMA_URL;
  if (chromaUrl) {
    try {
      await fetch(new URL("/collections/upsert", chromaUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
        signal: AbortSignal.timeout(5000),
      });
      return;
    } catch {
      // fallback to local/Redis store
    }
  }

  await withVectorLock(async () => {
    const current = await readStoredVectorState();
    const byId = new Map(current.items.map((i) => [i.id, i]));
    for (const it of items) byId.set(it.id, it);
    await writeStoredEnvelope(Array.from(byId.values()), current.indexVersion);
  });
}

export async function queryVectors(
  queryEmbedding: Embedding,
  topK = 5,
): Promise<{ id: string; score: number; text: string; metadata: Metadata }[]> {
  if (!queryEmbedding || queryEmbedding.length === 0) {
    return [];
  }

  const chromaUrl = process.env.CHROMA_URL;
  if (chromaUrl) {
    try {
      const res = await fetch(new URL("/collections/query", chromaUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ embedding: queryEmbedding, k: topK }),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          items?: {
            id: string;
            score?: number;
            text?: string;
            metadata?: Metadata;
          }[];
        };
        return (data.items || []).map((it) => ({
          id: it.id,
          score: it.score ?? 0,
          text: it.text ?? "",
          metadata: it.metadata ?? { file: "unknown" },
        }));
      }
    } catch {
      // fall through to local/Redis cosine query
    }
  }

  const items = await readAllStoredVectors();
  const scores = items
    .filter((it) => Array.isArray(it.embedding) && it.embedding.length === queryEmbedding.length)
    .map((it) => ({
      id: it.id,
      score: cosineSimilarity(queryEmbedding, it.embedding ?? []),
      text: it.text,
      metadata: it.metadata,
    }))
    .sort((a, b) => b.score - a.score);

  return scores.slice(0, topK);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function clearVectorStoreForTests(): Promise<void> {
  memoryEnvelope = null;
  lastCorruptedDetected = false;
  for (const target of [primaryStorePath, fallbackStorePath]) {
    await fs.unlink(/*turbopackIgnore: true*/ target).catch(() => undefined);
  }
}
