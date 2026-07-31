/**
 * retriever.ts
 *
 * High-level retrieval wrapper:
 * - Creates an embedding for a user query
 * - Queries the vector store for similar chunks
 * - Returns internal results for building LLM prompts and a safe representation for clients
 */

import { embedText } from "./embeddings";
import { queryVectors } from "./vector-store";

export type Retrieved = {
  id: string;
  score: number;
  text: string; // chunk text (internal use only; don't send to clients)
  metadata: Record<string, unknown>;
};

export type SafeRetrieved = {
  id: string;
  score: number;
  metadata: Record<string, unknown>;
};

/**
 * Retrieve top-K relevant chunks for the given question.
 * Returns both `internal` (contains the chunk text) and `safe` (no chunk text) results.
 */
export async function retrieveForQuestion(question: string, topK = 5): Promise<{ internal: Retrieved[]; safe: SafeRetrieved[] }> {
  const embedding = await embedText(question);
  const results = await queryVectors(embedding, topK);

  const internal: Retrieved[] = results.map((r) => ({ id: r.id, score: r.score, text: r.text, metadata: r.metadata }));
  const safe: SafeRetrieved[] = results.map((r) => ({ id: r.id, score: r.score, metadata: r.metadata }));

  return { internal, safe };
}
