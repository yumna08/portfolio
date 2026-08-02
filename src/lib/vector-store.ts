/**
 * vector-store.ts
 *
 * A small adapter layer that supports two backends:
 * - ChromaDB HTTP server when `CHROMA_URL` is set
 * - Local JSON file vector store as a fallback
 *
 * The VectorStore implementation below stores embeddings internally but never
 * exposes raw vector values to callers of the public retrieval APIs.
 */

import fs from "fs/promises";
import path from "path";
import type { Embedding } from "./embeddings";

export type Metadata = { file: string; title?: string; category?: string; [k: string]: unknown };

export type VectorItem = {
  id: string;
  // `embedding` is stored internally but intentionally not exposed by public APIs
  embedding?: Embedding;
  text: string;
  metadata: Metadata;
  createdAt: string;
};

const localStorePath = path.join(process.cwd(), "folio-data", "vectors.json");

/**
 * Upsert a batch of vector items into the configured backend.
 * Stores embeddings internally; callers should not rely on receiving embeddings back.
 */
export async function upsertVectors(items: VectorItem[]): Promise<void> {
  const chromaUrl = process.env.CHROMA_URL;
  if (chromaUrl) {
    // Minimal Chroma HTTP adapter (assumes a compatible REST endpoint)
    try {
      await fetch(new URL("/collections/upsert", chromaUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      return;
    } catch (err) {
      console.error("vector-store: Chroma upsert failed, falling back to local store", err);
    }
  }

  // Fallback: write to local JSON file
  try {
    await fs.mkdir(path.dirname(localStorePath), { recursive: true });
    let existing: VectorItem[] = [];
    try {
      const raw = await fs.readFile(localStorePath, "utf8");
      existing = JSON.parse(raw) as VectorItem[];
    } catch {}

    // Merge/replace items by id
    const byId = new Map(existing.map((i) => [i.id, i]));
    for (const it of items) byId.set(it.id, it);
    const merged = Array.from(byId.values());
    await fs.writeFile(localStorePath, JSON.stringify(merged, null, 2), "utf8");
  } catch (err) {
    console.error("vector-store: failed to write local vector store", err);
    throw err;
  }
}

/**
 * Query for the top K nearest items. This function never exposes raw embeddings in its response.
 * It returns the item id, metadata, a relevance score, and the stored text (used internally by RAG).
 */
export async function queryVectors(queryEmbedding: Embedding, topK = 5): Promise<{ id: string; score: number; text: string; metadata: Metadata }[]> {
  const chromaUrl = process.env.CHROMA_URL;
  if (chromaUrl) {
    try {
      const res = await fetch(new URL("/collections/query", chromaUrl).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ embedding: queryEmbedding, k: topK }),
      });
      if (!res.ok) throw new Error(`Chroma query failed: ${res.status}`);
      const data = await res.json();
      // Expect items: [{id, score, metadata, text}] adapt if needed
      return (data.items || []).map((it: any) => ({ id: it.id, score: it.score ?? 0, text: it.text ?? "", metadata: it.metadata ?? {} }));
    } catch (err) {
      console.error("vector-store: Chroma query failed, falling back to local store", err);
    }
  }

  // Local fallback: brute-force cosine similarity against stored vectors
  try {
    const raw = await fs.readFile(localStorePath, "utf8");
    const items = (JSON.parse(raw) as VectorItem[]).filter(Boolean);

    // Compute cosine similarity
    const scores = items.map((it) => {
      const emb = it.embedding || [];
      const score = cosineSimilarity(queryEmbedding, emb);
      return { id: it.id, score, text: it.text, metadata: it.metadata };
    });

    scores.sort((a, b) => b.score - a.score);
    return scores.slice(0, topK);
  } catch (err) {
    console.error("vector-store: local query failed", err);
    return [];
  }
}

function cosineSimilarity(a: number[], b: number[]) {
  if (!a || !b || a.length === 0 || b.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
