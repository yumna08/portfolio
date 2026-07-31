/**
 * embeddings.ts
 *
 * Responsible for generating vector embeddings for text. This implementation supports:
 * - Calling an external embedding API when `GEMINI_EMBEDDING_URL` and `GEMINI_API_KEY` are provided
 * - A lightweight local deterministic fallback embedding (useful for development without external API)
 *
 * The exported function `embedText` returns a numeric vector for the given input text.
 */

import crypto from "crypto";

// Type for a generic vector embedding
export type Embedding = number[];

/**
 * Calls an external embedding API if configured, otherwise uses a deterministic local embedding.
 *
 * External API expectations (set in environment):
 * - GEMINI_EMBEDDING_URL: full URL for embedding endpoint
 * - GEMINI_API_KEY: API key (sent as Authorization Bearer)
 */
export async function embedText(text: string): Promise<Embedding> {
  const url = process.env.GEMINI_EMBEDDING_URL;
  const key = process.env.GEMINI_API_KEY;

  if (url && key) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({ model: "gemini-embedding-001", input: text }),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Embedding API error: ${res.status} ${txt}`);
      }

      const data = await res.json();
      // Expect response to include an embedding array; adapt if your provider differs.
      if (Array.isArray(data?.embedding)) return data.embedding as Embedding;
      if (Array.isArray(data?.data?.[0]?.embedding)) return data.data[0].embedding as Embedding;

      throw new Error("Unexpected embedding API response format.");
    } catch (err) {
      console.error("embedText: external API failed, falling back to local embedding:", err);
      return localEmbed(text);
    }
  }

  // No external API configured — use deterministic local embedding
  return localEmbed(text);
}

/**
 * Deterministic local embedding: converts the input into a fixed-size pseudo-vector.
 * This is NOT a replacement for real model embeddings but helps development & tests.
 */
function localEmbed(text: string, dim = 128): Embedding {
  const hash = crypto.createHash("sha256").update(text).digest();
  const vec: number[] = new Array(dim).fill(0);

  for (let i = 0; i < dim; i++) {
    // Turn two bytes into a signed-ish float in [-1,1]
    const a = hash[i % hash.length];
    const b = hash[(i + 7) % hash.length];
    const n = ((a << 8) | b) & 0xffff;
    vec[i] = (n / 65535) * 2 - 1;
  }

  return vec;
}
