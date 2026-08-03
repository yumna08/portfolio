import { NextResponse } from "next/server";
import { answerWithPortfolioContext } from "@/lib/rag";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      question?: string;
      messages?: { role: "user" | "assistant"; content: string }[];
    };
    const question = body.question?.trim();

    if (!question) {
      return NextResponse.json(
        { error: "Please ask a question." },
        { status: 400 },
      );
    }

    const result = await answerWithPortfolioContext(question, body.messages || []);

    return NextResponse.json({
      answer: result.answer,
      sources: result.sources.map((source) => ({
        id: source.id,
        title: source.title,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "The assistant could not answer right now." },
      { status: 500 },
    );
  }
}
