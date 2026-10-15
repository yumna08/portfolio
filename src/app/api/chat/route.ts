import { NextResponse } from "next/server";
import { answerWithPortfolioContext, type ChatMessage } from "@/lib/rag";

type ReqBody = {
  question?: string;
  locale?: string;
  messages?: ChatMessage[];
  history?: ChatMessage[];
};

/**
 * POST /api/chat
 * Body: { question: string; locale?: string; history?: ChatMessage[]; messages?: ChatMessage[] }
 *
 * Returns: { answer: string; sources?: string[] }
 * The API will never return embeddings, raw vectors, chunk text, or internal prompts.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReqBody;
    const question = body.question?.trim();
    if (!question) {
      return NextResponse.json({ error: "question is required" }, { status: 400 });
    }

    const history = body.history || body.messages || [];
    const result = await answerWithPortfolioContext(question, body.locale, history);

    const sources = Array.from(new Set(result.sources.map((s) => s.title || s.id)));
    return NextResponse.json({ answer: result.answer, sources });
  } catch (err) {
    console.error("/api/chat error", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
