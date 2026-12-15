/**
 * rag.ts
 *
 * Orchestrates portfolio RAG retrieval, LLM provider calls, and multilingual fallback responses.
 */

import { getPortfolio } from "@/lib/portfolio-store";
import { SYSTEM_PROMPT } from "@/lib/prompt";
import {
  buildOfflineFallbackAnswer,
  isPromptInjectionOrPrivateProbe,
} from "./rag/fallback";
import {
  classifyHistoryRecall,
  formatHistoryForProvider,
  isHistoryRecallText,
} from "./rag/history";
import { detectRequestedLanguage } from "./rag/language";
import { callGemini, callOpenAI } from "./rag/providers";
import {
  buildPublishedCorpusChunks,
  expandMultilingualTokens,
  ingestKnowledge,
  removeDocumentFromRagIndex,
  retrievePortfolioContext,
  syncRagIndex,
} from "./rag/retrieval";
import type { ChatMessage, RagChunk } from "./rag/types";

export type {
  ChatMessage,
  Chunk,
  DetectedLang,
  HistoryRecallType,
  RagChunk,
} from "./rag/types";
export {
  buildPublishedCorpusChunks,
  classifyHistoryRecall,
  detectRequestedLanguage,
  expandMultilingualTokens,
  formatHistoryForProvider,
  ingestKnowledge,
  isHistoryRecallText,
  isPromptInjectionOrPrivateProbe,
  removeDocumentFromRagIndex,
  retrievePortfolioContext,
  syncRagIndex,
};

export async function answerWithPortfolioContext(
  question: string,
  clientLocale?: string,
  history: ChatMessage[] = [],
): Promise<{ answer: string; sources: RagChunk[] }> {
  const lang = detectRequestedLanguage(question, clientLocale, history);
  const recallType = classifyHistoryRecall(question);
  const profile = await getPortfolio();

  // Immediately refuse prompt-injection or private-data exfiltration probes without invoking LLMs
  if (!recallType && isPromptInjectionOrPrivateProbe(question)) {
    return buildOfflineFallbackAnswer({
      question,
      lang,
      recallType: null,
      history,
      context: [],
      profile,
    });
  }

  // Skip portfolio context documents for conversation-history recall turns.
  let context: RagChunk[] = [];
  let contextText = "";

  if (!recallType) {
    context = await retrievePortfolioContext(question, 5, history);
    contextText = context
      .map((chunk) => `[${chunk.title}]\n${chunk.content}`)
      .join("\n\n");
  } else {
    contextText =
      "NOTE: The user is asking about the conversation history. Do not use portfolio projects to invent user questions; answer strictly using the conversation messages.";
  }

  let aiAnswer = await callGemini(
    SYSTEM_PROMPT,
    history,
    question,
    contextText,
    lang,
  );
  if (!aiAnswer) {
    aiAnswer = await callOpenAI(
      SYSTEM_PROMPT,
      history,
      question,
      contextText,
      lang,
    );
  }

  if (aiAnswer) {
    return { answer: aiAnswer.trim(), sources: context };
  }

  return buildOfflineFallbackAnswer({
    question,
    lang,
    recallType,
    history,
    context,
    profile,
  });
}
