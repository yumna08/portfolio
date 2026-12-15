import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import { CmsConflictError, StoragePersistenceError } from "@/lib/cms-store";
import { portfolioSchema } from "@/lib/portfolio-schema";
import { getPortfolio, savePortfolio } from "@/lib/portfolio-store";
import { syncRagIndex } from "@/lib/rag/retrieval";
import { getClientIp } from "@/lib/rate-limit";
import {
  RequestBodyTooLargeError,
  parseBoundedJson,
  safeErrorResponse,
  validateCsrfOrigin,
} from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

const MAX_PORTFOLIO_JSON_BYTES = 2 * 1024 * 1024; // 2 MB

const legacyWrappedSchema = z.object({
  profile: portfolioSchema,
  expectedVersion: z.number().int().min(1).optional(),
});

export async function GET(request: Request) {
  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const portfolio = await getPortfolio();
  return NextResponse.json(portfolio, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const ip = getClientIp(request);

  try {
    let body: unknown;
    try {
      body = await parseBoundedJson(request, MAX_PORTFOLIO_JSON_BYTES);
    } catch (err) {
      if (err instanceof RequestBodyTooLargeError) {
        return safeErrorResponse(413, "Portfolio payload exceeds allowed size limit.");
      }
      return safeErrorResponse(400, "Invalid JSON payload.");
    }

    const headerExpectedVersionRaw = request.headers.get("x-cms-expected-version");
    const headerExpectedVersion = headerExpectedVersionRaw
      ? Number(headerExpectedVersionRaw)
      : undefined;
    if (
      headerExpectedVersionRaw !== null &&
      (!Number.isInteger(headerExpectedVersion) || (headerExpectedVersion ?? 0) < 1)
    ) {
      return safeErrorResponse(400, "Invalid expected version header.");
    }

    let profileData = body;
    let bodyExpectedVersion: number | undefined;

    const wrapped = legacyWrappedSchema.safeParse(body);
    if (wrapped.success) {
      profileData = wrapped.data.profile;
      bodyExpectedVersion = wrapped.data.expectedVersion;
    } else if (body && typeof body === "object" && !Array.isArray(body) && "expectedVersion" in body) {
      const rawVer = (body as { expectedVersion?: unknown }).expectedVersion;
      if (rawVer !== undefined) {
        if (typeof rawVer !== "number" || !Number.isInteger(rawVer) || rawVer < 1) {
          return safeErrorResponse(400, "Invalid expected version.");
        }
        bodyExpectedVersion = rawVer;
      }
    }

    const parsed = portfolioSchema.safeParse(profileData);
    if (!parsed.success) {
      logSecurityEvent({
        event: "api.validation_failed",
        path: "/api/admin/portfolio",
        method: "POST",
        ip,
        reason: "Portfolio schema validation failed",
      });
      return safeErrorResponse(400, "Invalid portfolio payload.");
    }

    const saved = await savePortfolio(
      parsed.data,
      bodyExpectedVersion ?? headerExpectedVersion,
    );
    try {
      revalidatePath("/");
      revalidatePath("/admin");
    } catch {
      // ignore outside Next.js request context
    }
    await syncRagIndex().catch(() => undefined);
    return NextResponse.json(
      { message: "Portfolio saved.", portfolio: saved },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof CmsConflictError) {
      return NextResponse.json(
        { error: error.message, currentVersion: error.currentVersion },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (error instanceof StoragePersistenceError) {
      return safeErrorResponse(503, error.message);
    }
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/admin/portfolio",
      method: "POST",
      ip,
      reason: "Portfolio save error",
    });
    return safeErrorResponse(500, "Unable to save portfolio.");
  }
}
