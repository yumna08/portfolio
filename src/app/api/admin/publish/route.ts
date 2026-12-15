import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import {
  CmsConflictError,
  StoragePersistenceError,
  discardCmsDraft,
  publishCmsDraft,
} from "@/lib/cms-store";
import { syncRagIndex } from "@/lib/rag/retrieval";
import { getClientIp } from "@/lib/rate-limit";
import { readJsonBodySafe, safeErrorResponse, validateCsrfOrigin } from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

const publishRequestSchema = z.object({
  action: z.enum(["publish", "discard"]).default("publish"),
  expectedVersion: z.number().int().min(1).optional(),
  summary: z.string().trim().min(1).max(240).optional(),
});

function safeRevalidatePublicSite() {
  try {
    revalidatePath("/");
    revalidatePath("/admin");
  } catch {
    // Ignore outside Next.js request context (e.g. unit tests)
  }
}

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const ip = getClientIp(request);

  try {
    const parsedBody = await readJsonBodySafe(request, 16_384, { allowEmpty: true });
    if (!parsedBody.ok) return parsedBody.response;
    const rawBody = parsedBody.data;

    const parsed = publishRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return safeErrorResponse(400, "Invalid publish action.");
    }

    const updated =
      parsed.data.action === "discard"
        ? await discardCmsDraft({ expectedVersion: parsed.data.expectedVersion })
        : await publishCmsDraft({
            expectedVersion: parsed.data.expectedVersion,
            summary: parsed.data.summary,
          });

    if (parsed.data.action === "publish") {
      safeRevalidatePublicSite();
      await syncRagIndex().catch(() => undefined);
    }

    return NextResponse.json(
      {
        message:
          parsed.data.action === "discard"
            ? "Draft reverted to published version."
            : "Portfolio published live.",
        cms: updated,
      },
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
      path: "/api/admin/publish",
      method: "POST",
      ip,
      reason: "Publish error",
    });
    return safeErrorResponse(500, "Unable to complete publish operation.");
  }
}
