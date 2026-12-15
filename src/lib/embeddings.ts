/**
 * embeddings.ts
 *
 * Generates real vector embeddings via configured provider APIs:
 * - Custom GEMINI_EMBEDDING_URL (if set alongside GEMINI_API_KEY)
 * - Google Gemini REST embedContent API (when GEMINI_API_KEY is set)
 * - OpenAI Embeddings API (when OPENAI_API_KEY is set)
 *
 * Returns `null` when no embedding provider is configured or reachable so retrieval
 * falls back cleanly to lexical/BM25 scoring without generating fake hash vectors.
 */

import crypto from "node:crypto";
import dns from "node:dns";
import net from "node:net";

export type Embedding = number[];

const GEMINI_EMBEDDING_MODELS = ["gemini-embedding-001", "gemini-embedding-2"];
const EMBED_TIMEOUT_MS = 12_000;

let networkConfigured = false;

/**
 * Improves Node.js connectivity on dual-stack hosts with unreachable IPv6 or >250ms IPv4 handshakes.
 */
export function ensureReliableOutboundNetwork(): void {
  if (networkConfigured) return;
  networkConfigured = true;
  try {
    dns.setDefaultResultOrder("ipv4first");
  } catch {
    // ignore in runtimes without dns.setDefaultResultOrder
  }
  try {
    if (
      typeof net.getDefaultAutoSelectFamilyAttemptTimeout === "function" &&
      typeof net.setDefaultAutoSelectFamilyAttemptTimeout === "function" &&
      net.getDefaultAutoSelectFamilyAttemptTimeout() < 1500
    ) {
      net.setDefaultAutoSelectFamilyAttemptTimeout(2000);
    }
  } catch {
    // ignore in runtimes without Happy Eyeballs tuning
  }
}

function logSafeEmbeddingFailure(provider: string, detail: string): void {
  if (process.env.NODE_ENV === "test" || process.env.DISABLE_SECURITY_LOGS === "1") {
    return;
  }
  const sanitized = detail
    .replace(/key=[^&\s]+/gi, "key=[REDACTED]")
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .slice(0, 160);
  console.warn(`embeddings: ${provider} failed (${sanitized}); falling back cleanly.`);
}

function hasUsableKey(value: string | undefined): value is string {
  return Boolean(value && value.trim() && !value.includes("your_"));
}

export function isEmbeddingProviderConfigured(): boolean {
  return hasUsableKey(process.env.GEMINI_API_KEY) || hasUsableKey(process.env.OPENAI_API_KEY);
}

export function hashTextForEmbeddingCache(text: string): string {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

async function embedWithCustomUrl(text: string, url: string, key: string): Promise<Embedding | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ model: "gemini-embedding-001", input: text }),
      signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
    });
    if (!res.ok) {
      logSafeEmbeddingFailure("custom-url", `HTTP ${res.status}`);
      return null;
    }
    const data = (await res.json()) as {
      embedding?: number[] | { values?: number[] };
      data?: { embedding?: number[] }[];
    };
    if (Array.isArray(data?.embedding)) return data.embedding;
    if (data?.embedding && !Array.isArray(data.embedding) && Array.isArray(data.embedding.values)) {
      return data.embedding.values;
    }
    if (Array.isArray(data?.data?.[0]?.embedding)) return data.data[0].embedding;
    logSafeEmbeddingFailure("custom-url", "unexpected response shape");
    return null;
  } catch (err) {
    const code = err instanceof Error ? err.name : "network_error";
    logSafeEmbeddingFailure("custom-url", code);
    return null;
  }
}

async function embedWithGemini(text: string, key: string): Promise<Embedding | null> {
  for (const model of GEMINI_EMBEDDING_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": key,
          },
          body: JSON.stringify({
            model: `models/${model}`,
            content: { parts: [{ text }] },
          }),
          signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
        },
      );
      if (!res.ok) {
        logSafeEmbeddingFailure(`gemini:${model}`, `HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as { embedding?: { values?: number[] } };
      if (Array.isArray(data?.embedding?.values) && data.embedding.values.length > 0) {
        return data.embedding.values;
      }
      logSafeEmbeddingFailure(`gemini:${model}`, "unexpected empty embedding response");
    } catch (err) {
      const code = (err as { cause?: { code?: string }; name?: string } | null)?.cause?.code ??
        (err instanceof Error ? err.name : "network_error");
      logSafeEmbeddingFailure(`gemini:${model}`, String(code));
      continue;
    }
  }
  return null;
}

async function embedWithOpenAI(text: string, key: string): Promise<Embedding | null> {
  try {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "text-embedding-3-small",
        input: text,
      }),
      signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
    });
    if (!res.ok) {
      logSafeEmbeddingFailure("openai", `HTTP ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { data?: { embedding?: number[] }[] };
    const values = data?.data?.[0]?.embedding;
    return Array.isArray(values) && values.length > 0 ? values : null;
  } catch (err) {
    const code = err instanceof Error ? err.name : "network_error";
    logSafeEmbeddingFailure("openai", code);
    return null;
  }
}

export async function embedText(text: string): Promise<Embedding | null> {
  const clean = text.trim();
  if (!clean) return null;

  ensureReliableOutboundNetwork();

  const customUrl = process.env.GEMINI_EMBEDDING_URL?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (customUrl && hasUsableKey(geminiKey)) {
    const customVec = await embedWithCustomUrl(clean, customUrl, geminiKey);
    if (customVec) return customVec;
  }

  if (hasUsableKey(geminiKey)) {
    const geminiVec = await embedWithGemini(clean, geminiKey);
    if (geminiVec) return geminiVec;
  }

  if (hasUsableKey(openaiKey)) {
    const openaiVec = await embedWithOpenAI(clean, openaiKey);
    if (openaiVec) return openaiVec;
  }

  return null;
}

async function batchEmbedWithGemini(
  texts: string[],
  key: string,
): Promise<(Embedding | null)[] | null> {
  const BATCH_SIZE = 20;
  const BATCH_TIMEOUT_MS = 20_000;
  const results: (Embedding | null)[] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const slice = texts.slice(i, i + BATCH_SIZE);
    let sliceResult: (Embedding | null)[] | null = null;

    for (const model of GEMINI_EMBEDDING_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": key,
            },
            body: JSON.stringify({
              requests: slice.map((text) => ({
                model: `models/${model}`,
                content: { parts: [{ text }] },
              })),
            }),
            signal: AbortSignal.timeout(BATCH_TIMEOUT_MS),
          },
        );
        if (!res.ok) {
          logSafeEmbeddingFailure(`gemini:${model}:batch`, `HTTP ${res.status}`);
          continue;
        }
        const data = (await res.json()) as {
          embeddings?: { values?: number[] }[];
        };
        if (Array.isArray(data?.embeddings) && data.embeddings.length === slice.length) {
          sliceResult = data.embeddings.map((e) =>
            Array.isArray(e?.values) && e.values.length > 0 ? e.values : null,
          );
          break;
        }
      } catch (err) {
        const code = err instanceof Error ? err.name : "network_error";
        logSafeEmbeddingFailure(`gemini:${model}:batch`, code);
      }
    }

    if (!sliceResult) return null;
    results.push(...sliceResult);
  }

  return results;
}

/**
 * Generates embeddings for multiple texts efficiently using batch endpoints where supported,
 * falling back cleanly to per-item `embedText` when batching is unsupported or mocked.
 */
export async function embedTextsBatch(texts: string[]): Promise<(Embedding | null)[]> {
  if (texts.length === 0) return [];
  if (texts.length === 1) return [await embedText(texts[0])];

  ensureReliableOutboundNetwork();

  const customUrl = process.env.GEMINI_EMBEDDING_URL?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  if (!customUrl && hasUsableKey(geminiKey)) {
    const batch = await batchEmbedWithGemini(texts, geminiKey);
    if (batch && batch.some((v) => v !== null)) {
      return batch;
    }
  }

  if (hasUsableKey(openaiKey) && !hasUsableKey(geminiKey)) {
    try {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "text-embedding-3-small",
          input: texts,
        }),
        signal: AbortSignal.timeout(EMBED_TIMEOUT_MS),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          data?: { index?: number; embedding?: number[] }[];
        };
        if (Array.isArray(data?.data) && data.data.length === texts.length) {
          return data.data.map((d) =>
            Array.isArray(d?.embedding) && d.embedding.length > 0 ? d.embedding : null,
          );
        }
      }
    } catch {
      // fall back to individual embedText calls below
    }
  }

  const out: (Embedding | null)[] = new Array(texts.length).fill(null);
  const concurrency = 4;
  for (let i = 0; i < texts.length; i += concurrency) {
    const chunk = texts.slice(i, i + concurrency);
    const vecs = await Promise.all(chunk.map((t) => embedText(t)));
    for (let j = 0; j < vecs.length; j++) {
      out[i + j] = vecs[j];
    }
  }
  return out;
}
