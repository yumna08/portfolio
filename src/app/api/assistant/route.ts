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
        path: "/api/assistant",
        method: "POST",
        ip,
        reason: "Invalid assistant payload",
      });
      return safeErrorResponse(result.status, result.error);
    }

    return NextResponse.json(result.data);
  } catch {
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/assistant",
      method: "POST",
      ip,
      reason: "Assistant execution error",
    });
    return safeErrorResponse(500, "The assistant could not answer right now.");
  }
}
