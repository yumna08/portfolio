import { NextResponse } from "next/server";
import { answerWithPortfolioContext } from "@/lib/rag";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { question?: string; locale?: string };
    const question = body.question?.trim();

    if (!question) {
      return NextResponse.json(
        { error: "Please ask a question." },
        { status: 400 },
      );
    }

    const result = await answerWithPortfolioContext(question, body.locale);

    return NextResponse.json({
      answer: result.answer,
      sources: result.sources.map((source) => ({
        id: source.id,
        title: source.title,
      })),
    });
  } catch (err) {
    console.error("Assistant API error:", err);
    return NextResponse.json(
      { error: "The assistant could not answer right now." },
      { status: 500 },
    );
  }
}

