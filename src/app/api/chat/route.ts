import { NextResponse } from "next/server";
import { retrieveForQuestion } from "@/lib/retriever";
import { SYSTEM_PROMPT } from "@/lib/prompt";

type ReqBody = { question?: string };

/**
 * POST /api/chat
 * Body: { question: string }
 *
 * Returns: { answer: string; sources?: string[] }
 * The API will never return embeddings, raw vectors, chunk text, or internal prompts.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReqBody;
    if (!body?.question) return NextResponse.json({ error: "question is required" }, { status: 400 });

    // Retrieve top 5 chunks (internal contains chunk text which we'll use to compose the prompt)
    const { internal, safe } = await retrieveForQuestion(body.question, 5);

    // Build a context block for the LLM prompt. We include short excerpts only for model consumption.
    // IMPORTANT: We will not return these excerpts to the client.
    const contextBlocks = internal.map((ch, i) => {
      // Use a short excerpt to avoid sending huge payloads
      const excerpt = ch.text.length > 800 ? ch.text.slice(0, 800) + "..." : ch.text;
      const src = (ch.metadata?.file as string) || "unknown";
      return `Source: ${src}\nContent excerpt:\n${excerpt}`;
    });

    const system = SYSTEM_PROMPT;
    const prompt = [
      { role: "system", content: system },
      { role: "user", content: `Context:\n${contextBlocks.join("\n---\n")}\n\nQuestion: ${body.question}` },
    ];

    // Call the configured Gemini / LLM endpoint if present
    const llmUrl = process.env.GEMINI_API_URL;
    const apiKey = process.env.GEMINI_API_KEY;

    let finalAnswer = "";
    if (llmUrl && apiKey) {
      try {
        const res = await fetch(llmUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ model: "gemini-2.5-flash", messages: prompt }),
        });

        if (!res.ok) {
          const txt = await res.text();
          throw new Error(`LLM error: ${res.status} ${txt}`);
        }

        const data = await res.json();
        // adapt to actual provider response shape
        finalAnswer = data?.output?.[0]?.content || data?.choices?.[0]?.message?.content || data?.answer || String(data);
      } catch (err) {
        console.error("chat route: LLM call failed", err);
        // Fall back to a safe canned reply referencing that LLM failed
        finalAnswer = "I couldn't process the request because the LLM call failed. Please check server logs.";
      }
    } else {
      // No LLM configured — produce a conservative reply derived from retrieved context
      if (!internal || internal.length === 0) {
        finalAnswer = "I couldn't find that information in Siham's portfolio.";
      } else {
        // Attempt to produce a short answer by echoing metadata (do NOT expose chunk text directly)
        const sources = Array.from(new Set(internal.map((c) => (c.metadata?.file as string) || "unknown")));
        finalAnswer = `I found relevant information in the portfolio. Please enable an LLM (GEMINI_API_KEY / GEMINI_API_URL) for a full answer. Sources: ${sources.join(", ")}`;
      }
    }

    // Prepare safe response for clients: never include chunk text or embeddings.
    const sources = Array.from(new Set(safe.map((s) => (s.metadata?.file as string) || "unknown")));
    return NextResponse.json({ answer: finalAnswer, sources });
  } catch (err) {
    console.error("/api/chat error", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
