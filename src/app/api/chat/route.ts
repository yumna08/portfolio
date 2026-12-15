import { NextResponse } from "next/server";
import { executeAssistantRequest } from "@/lib/assistant-handler";
import {
  RATE_LIMIT_RULES,
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { readJsonBodySafe, safeErrorResponse, validateCsrfOrigin } from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

/**
 * POST /api/chat
 * Body: { question: string; locale?: string; history?: ChatMessage[]; messages?: ChatMessage[] }
 *
 * Returns: { answer: string; sources?: string[] }
 * The API will never return embeddings, raw vectors, chunk text, or internal prompts.
 */
export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return csrf.response;

  const rateLimit = await checkRateLimit(request, RATE_LIMIT_RULES.assistant);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit);
  }

  const ip = getClientIp(request);

  try {
    const parsedBody = await readJsonBodySafe(request, 65_536);
    if (!parsedBody.ok) return parsedBody.response;
    const body = parsedBody.data;

    const result = await executeAssistantRequest(body);

    if (!result.ok) {
      logSecurityEvent({
        event: "api.validation_failed",
        path: "/api/chat",
        method: "POST",
        ip,
        reason: "Invalid chat payload",
      });
      return safeErrorResponse(result.status, result.error);
    }

    const sources = Array.from(
      new Set(result.data.sources.map((s) => s.title || s.id)),
    );
    return NextResponse.json({ answer: result.data.answer, sources });
  } catch {
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/chat",
      method: "POST",
      ip,
      reason: "Chat execution error",
    });
    return safeErrorResponse(500, "Unable to process request.");
  }
}
