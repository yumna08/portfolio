import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { embedText } from "../src/lib/embeddings";
import {
  answerWithPortfolioContext,
  retrievePortfolioContext,
  syncRagIndex,
} from "../src/lib/rag";
import {
  clearVectorStoreForTests,
  queryVectors,
  readAllStoredVectors,
} from "../src/lib/vector-store";

const LIVE_ENABLED = process.env.RUN_LIVE_RAG_TEST === "1";

function loadEnvLocalIfMissing(key: string) {
  if (process.env[key]) return;
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  const match = content.match(new RegExp(`^\\s*${key}\\s*=\\s*(.*)\\s*$`, "m"));
  if (match) {
    process.env[key] = match[1].trim().replace(/^["']|["']$/g, "");
  }
}

describe("Live Gemini Embedding & RAG Integration (opt-in via RUN_LIVE_RAG_TEST=1)", () => {
  const vectorsPath = path.join(process.cwd(), "folio-data", "vectors.json");
  const hadVectorsBefore = fs.existsSync(vectorsPath);
  const vectorsBackup = hadVectorsBefore ? fs.readFileSync(vectorsPath, "utf8") : null;

  after(async () => {
    if (!LIVE_ENABLED) return;
    if (vectorsBackup !== null) {
      fs.writeFileSync(vectorsPath, vectorsBackup, "utf8");
    } else {
      await clearVectorStoreForTests();
    }
  });

  it(
    "generates real Gemini embeddings, persists & queries vectors, and answers via live RAG",
    { skip: !LIVE_ENABLED },
    async () => {
      loadEnvLocalIfMissing("GEMINI_API_KEY");
      loadEnvLocalIfMissing("OPENAI_API_KEY");
      assert.ok(
        process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY,
        "GEMINI_API_KEY or OPENAI_API_KEY must be configured when RUN_LIVE_RAG_TEST=1",
      );

      // 1. Live embedding check
      const queryVec = await embedText("Retrieval augmented generation semantic search project");
      assert.ok(Array.isArray(queryVec) && queryVec.length >= 256, "Expected non-empty real vector");

      // 2. Sync & persist real embeddings to vector store
      const syncResult = await syncRagIndex();
      assert.ok(syncResult.totalChunks > 0);
      assert.equal(syncResult.embeddedChunks, syncResult.totalChunks);

      const stored = await readAllStoredVectors();
      assert.ok(stored.some((item) => Array.isArray(item.embedding) && item.embedding.length === queryVec.length));

      // 3. Direct vector similarity query
      const vectorHits = await queryVectors(queryVec, 3);
      assert.ok(vectorHits.length > 0 && vectorHits[0].score > 0.4);

      // 4. Hybrid retrieval + live assistant answer
      const retrieved = await retrievePortfolioContext("Which project uses RAG and LangChain?");
      assert.ok(retrieved.some((c) => c.title.toLowerCase().includes("mastewal")));

      const answerRes = await answerWithPortfolioContext("Which project by Siham uses RAG and LangChain?");
      assert.ok(answerRes.answer.toLowerCase().includes("mastewal"));
    },
  );
});
