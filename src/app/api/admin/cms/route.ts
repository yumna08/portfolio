import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import {
  CmsConflictError,
  StoragePersistenceError,
  getCmsDocument,
  getStorageDiagnostics,
  saveCmsDraft,
} from "@/lib/cms-store";
import { queryMessages } from "@/lib/messages-store";
import { portfolioSchema } from "@/lib/portfolio-schema";
import { getClientIp } from "@/lib/rate-limit";
import { readJsonBodySafe, safeErrorResponse, validateCsrfOrigin } from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

const saveCmsDraftSchema = z.object({
  draft: portfolioSchema,
  expectedVersion: z.number().int().min(1).optional(),
  summary: z.string().trim().min(1).max(240).optional(),
});

export async function GET(request: Request) {
  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const [cms, storage, msgSummary] = await Promise.all([
    getCmsDocument(),
    getStorageDiagnostics(),
    queryMessages({ page: 1, pageSize: 1 }),
  ]);

  return NextResponse.json(
    {
      cms,
      storage,
      messageStats: {
        total: msgSummary.totalAll,
        unreadCount: msgSummary.unreadCount,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const ip = getClientIp(request);

  try {
    const parsedBody = await readJsonBodySafe(request, 2 * 1024 * 1024);
    if (!parsedBody.ok) return parsedBody.response;
    const rawBody = parsedBody.data;

    const parsed = saveCmsDraftSchema.safeParse(rawBody);
    if (!parsed.success) {
      logSecurityEvent({
        event: "api.validation_failed",
        path: "/api/admin/cms",
        method: "PATCH",
        ip,
        reason: "Invalid CMS draft payload",
      });
      return safeErrorResponse(400, "Invalid portfolio draft payload.");
    }

    const updated = await saveCmsDraft(parsed.data);
    return NextResponse.json(
      { message: "Draft saved.", cms: updated },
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
      path: "/api/admin/cms",
      method: "PATCH",
      ip,
      reason: "CMS draft save error",
    });
    return safeErrorResponse(500, "Unable to save draft.");
  }
}
