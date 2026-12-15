import { z } from "zod";
import { answerWithPortfolioContext, type ChatMessage } from "@/lib/rag";

const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().max(10000),
});

export const assistantRequestSchema = z.object({
  question: z.string().trim().min(1, "Please ask a question.").max(4000),
  locale: z.string().max(16).optional(),
  history: z.array(chatMessageSchema).max(60).optional(),
  messages: z.array(chatMessageSchema).max(60).optional(),
});

export type AssistantResponseResult = {
  answer: string;
  sources: { id: string; title: string }[];
};

/** Validates and executes an assistant chat request shared by /api/assistant and /api/chat. */
export async function executeAssistantRequest(rawBody: unknown): Promise<
  | { ok: true; data: AssistantResponseResult }
  | { ok: false; status: number; error: string }
> {
  const parsed = assistantRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || "Please ask a question.";
    return { ok: false, status: 400, error: firstIssue };
  }

  const { question, locale, history, messages } = parsed.data;
  const conversationHistory: ChatMessage[] = history ?? messages ?? [];
  const result = await answerWithPortfolioContext(question, locale, conversationHistory);

  return {
    ok: true,
    data: {
      answer: result.answer,
      sources: result.sources.map((source) => ({
        id: source.id,
        title: source.title,
      })),
    },
  };
}
