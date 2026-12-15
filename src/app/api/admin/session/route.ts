import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_SESSION_COOKIE,
  LEGACY_ADMIN_COOKIE,
  createAdminSessionToken,
  getAdminCookieOptions,
  readAdminSessionTokenFromRequest,
  revokeAdminSessionToken,
  verifyAdminSecret,
} from "@/lib/admin-auth";
import {
  RATE_LIMIT_RULES,
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { readJsonBodySafe, safeErrorResponse, validateCsrfOrigin } from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

const loginSchema = z.object({
  secret: z.string().min(1).max(512),
});

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return csrf.response;

  const rateLimit = await checkRateLimit(request, RATE_LIMIT_RULES.adminLogin);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit);
  }

  const ip = getClientIp(request);

  try {
    const parsedBody = await readJsonBodySafe(request, 8_192);
    if (!parsedBody.ok) return parsedBody.response;
    const rawBody = parsedBody.data;

    const parsed = loginSchema.safeParse(rawBody);
    if (!parsed.success) {
      logSecurityEvent({
        event: "auth.login_failed",
        path: "/api/admin/session",
        method: "POST",
        ip,
        reason: "Malformed login payload",
      });
      return safeErrorResponse(400, "Invalid login request.");
    }

    if (!process.env.ADMIN_SECRET) {
      logSecurityEvent({
        event: "auth.login_failed",
        path: "/api/admin/session",
        method: "POST",
        ip,
        reason: "ADMIN_SECRET not configured",
      });
      return safeErrorResponse(503, "Admin authentication is not configured.");
    }

    if (!verifyAdminSecret(parsed.data.secret)) {
      logSecurityEvent({
        event: "auth.login_failed",
        path: "/api/admin/session",
        method: "POST",
        ip,
        reason: "Invalid admin credentials",
      });
      return safeErrorResponse(401, "Invalid credentials.");
    }

    const sessionToken = createAdminSessionToken();
    logSecurityEvent({
      event: "auth.login_succeeded",
      path: "/api/admin/session",
      method: "POST",
      ip,
    });

    const response = NextResponse.json(
      { message: "Signed in." },
      { headers: { "Cache-Control": "no-store" } },
    );
    response.cookies.set(ADMIN_SESSION_COOKIE, sessionToken, getAdminCookieOptions());
    response.cookies.set(LEGACY_ADMIN_COOKIE, "", getAdminCookieOptions(0));
    return response;
  } catch {
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/admin/session",
      method: "POST",
      ip,
      reason: "Session creation failed",
    });
    return safeErrorResponse(500, "Unable to sign in.");
  }
}

export async function DELETE(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const ip = getClientIp(request);
  const currentToken = await readAdminSessionTokenFromRequest(request);

  await revokeAdminSessionToken(currentToken);
  logSecurityEvent({
    event: "auth.logout",
    path: "/api/admin/session",
    method: "DELETE",
    ip,
  });

  const response = NextResponse.json(
    { message: "Signed out." },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(ADMIN_SESSION_COOKIE, "", getAdminCookieOptions(0));
  response.cookies.set(LEGACY_ADMIN_COOKIE, "", getAdminCookieOptions(0));
  return response;
}
