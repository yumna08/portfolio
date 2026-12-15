import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  getCmsDocument,
  getPublishedPortfolio,
  saveAndPublishPortfolio,
} from "./cms-store";
import {
  ALLOWED_RAG_EXTENSIONS,
  extractTextFromMarkdownOrTxt,
  extractTextFromPdfBuffer,
  sanitizeUploadFilename,
} from "./document-parser";
import type { PortfolioProfile } from "./portfolio-schema";

const storageDir = path.join(/*turbopackIgnore: true*/ process.cwd(), "folio-data");
const ragDir = path.join(/*turbopackIgnore: true*/ storageDir, "rag");
const ragCacheDir = path.join(/*turbopackIgnore: true*/ ragDir, ".extracted");

type CachedRagEntry = {
  sizeBytes: number;
  mtimeMs: number;
  content: string;
};

const ragTextCache = new Map<string, CachedRagEntry>();
let ragParseCountForTests = 0;

export function getRagParseCountForTests(): number {
  return ragParseCountForTests;
}

export function clearRagDocumentCacheForTests(): void {
  ragTextCache.clear();
  ragParseCountForTests = 0;
}

async function ensureStorage() {
  try {
    await fs.mkdir(/*turbopackIgnore: true*/ ragDir, { recursive: true });
  } catch {
    // ignore filesystem errors on read-only environments
  }
}

/** Returns the published, publicly visible portfolio profile. */
export async function getPortfolio(): Promise<PortfolioProfile> {
  return getPublishedPortfolio();
}

/** Saves and publishes a full PortfolioProfile via the atomic CMS store. */
export async function savePortfolio(
  profile: PortfolioProfile,
  expectedVersion?: number,
) {
  const doc = await saveAndPublishPortfolio({ profile, expectedVersion });
  return doc.published;
}

/** Re-export CMS document reader for admin routes. */
export { getCmsDocument };

export type RagDocumentSummary = {
  id: string;
  title: string;
  sizeBytes: number;
  updatedAt: string;
};

async function writeRagExtractedCache(
  id: string,
  sizeBytes: number,
  mtimeMs: number,
  content: string,
): Promise<void> {
  ragTextCache.set(id, { sizeBytes, mtimeMs, content });
  try {
    await fs.mkdir(/*turbopackIgnore: true*/ ragCacheDir, { recursive: true });
    const cachePath = path.join(/*turbopackIgnore: true*/ ragCacheDir, `${id}.json`);
    const resolved = path.resolve(cachePath);
    if (!resolved.startsWith(path.resolve(ragCacheDir) + path.sep)) return;
    await fs.writeFile(
      /*turbopackIgnore: true*/ resolved,
      JSON.stringify({ sizeBytes, mtimeMs, content }),
      "utf8",
    );
  } catch {
    // Non-fatal on read-only environments; in-memory cache still works
  }
}

async function readRagExtractedCache(
  id: string,
  sizeBytes: number,
  mtimeMs: number,
): Promise<string | null> {
  const mem = ragTextCache.get(id);
  if (mem && mem.sizeBytes === sizeBytes && mem.mtimeMs === mtimeMs) {
    return mem.content;
  }

  try {
    const cachePath = path.join(/*turbopackIgnore: true*/ ragCacheDir, `${id}.json`);
    const resolved = path.resolve(cachePath);
    if (!resolved.startsWith(path.resolve(ragCacheDir) + path.sep)) return null;
    const raw = await fs.readFile(/*turbopackIgnore: true*/ resolved, "utf8");
    const parsed = JSON.parse(raw) as Partial<CachedRagEntry>;
    if (
      parsed.sizeBytes === sizeBytes &&
      parsed.mtimeMs === mtimeMs &&
      typeof parsed.content === "string" &&
      parsed.content.length > 0
    ) {
      ragTextCache.set(id, { sizeBytes, mtimeMs, content: parsed.content });
      return parsed.content;
    }
  } catch {
    // cache miss
  }
  return null;
}

export async function readRagDocuments() {
  try {
    await ensureStorage();
    const entries = await fs.readdir(/*turbopackIgnore: true*/ ragDir, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile());

    const docs = await Promise.all(
      files.map(async (entry) => {
        const ext = path.extname(entry.name).toLowerCase();
        if (!ALLOWED_RAG_EXTENSIONS.has(ext)) {
          return null;
        }

        const filePath = path.join(/*turbopackIgnore: true*/ ragDir, entry.name);
        const resolved = path.resolve(filePath);
        if (!resolved.startsWith(path.resolve(ragDir) + path.sep)) {
          return null;
        }

        try {
          const stat = await fs.stat(/*turbopackIgnore: true*/ resolved);
          const cached = await readRagExtractedCache(entry.name, stat.size, stat.mtimeMs);
          if (cached !== null) {
            return {
              id: entry.name,
              title: entry.name,
              content: cached,
            };
          }

          ragParseCountForTests++;
          const buffer = await fs.readFile(/*turbopackIgnore: true*/ resolved);
          const content =
            ext === ".pdf"
              ? extractTextFromPdfBuffer(buffer)
              : extractTextFromMarkdownOrTxt(buffer);

          await writeRagExtractedCache(entry.name, stat.size, stat.mtimeMs, content);

          return {
            id: entry.name,
            title: entry.name,
            content,
          };
        } catch {
          return null;
        }
      }),
    );

    return docs.filter((doc): doc is { id: string; title: string; content: string } => doc !== null);
  } catch {
    return [];
  }
}

export async function listRagDocumentSummaries(): Promise<RagDocumentSummary[]> {
  try {
    await ensureStorage();
    const entries = await fs.readdir(/*turbopackIgnore: true*/ ragDir, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile());

    const summaries = await Promise.all(
      files.map(async (entry) => {
        const ext = path.extname(entry.name).toLowerCase();
        if (!ALLOWED_RAG_EXTENSIONS.has(ext)) return null;
        const resolved = path.resolve(ragDir, entry.name);
        if (!resolved.startsWith(path.resolve(ragDir) + path.sep)) return null;
        try {
          const stat = await fs.stat(/*turbopackIgnore: true*/ resolved);
          return {
            id: entry.name,
            title: entry.name,
            sizeBytes: stat.size,
            updatedAt: stat.mtime.toISOString(),
          };
        } catch {
          return null;
        }
      }),
    );

    return summaries
      .filter((item): item is RagDocumentSummary => item !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export async function deleteRagDocument(id: string): Promise<boolean> {
  if (!id || id.includes("/") || id.includes("\\") || id.includes("..") || id.includes("\0")) {
    return false;
  }
  const resolvedDir = path.resolve(ragDir);
  const target = path.resolve(resolvedDir, id);
  if (!target.startsWith(resolvedDir + path.sep)) {
    return false;
  }
  ragTextCache.delete(id);
  const cacheTarget = path.resolve(ragCacheDir, `${id}.json`);
  if (cacheTarget.startsWith(path.resolve(ragCacheDir) + path.sep)) {
    await fs.unlink(/*turbopackIgnore: true*/ cacheTarget).catch(() => undefined);
  }
  try {
    await fs.unlink(/*turbopackIgnore: true*/ target);
    return true;
  } catch {
    return false;
  }
}

export async function saveRagDocument(
  fileName: string,
  content: Buffer | string,
  preExtractedText?: string,
) {
  await fs.mkdir(/*turbopackIgnore: true*/ ragDir, { recursive: true });
  const { safeBase, extension } = sanitizeUploadFilename(fileName);
  const storedName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeBase}${extension}`;

  const resolvedDir = path.resolve(ragDir);
  const targetPath = path.resolve(resolvedDir, storedName);
  if (!targetPath.startsWith(resolvedDir + path.sep)) {
    throw new Error("Invalid upload destination path.");
  }

  if (typeof content === "string") {
    await fs.writeFile(/*turbopackIgnore: true*/ targetPath, content, "utf8");
  } else {
    await fs.writeFile(/*turbopackIgnore: true*/ targetPath, content);
  }

  const cachedText = preExtractedText ?? (typeof content === "string" ? content : undefined);
  if (cachedText) {
    try {
      const stat = await fs.stat(/*turbopackIgnore: true*/ targetPath);
      await writeRagExtractedCache(storedName, stat.size, stat.mtimeMs, cachedText);
    } catch {
      // non-fatal
    }
  }
  return storedName;
}
