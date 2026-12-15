import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import {
  CmsConflictError,
  StoragePersistenceError,
  getCmsDocument,
  restoreCmsFromBackup,
} from "@/lib/cms-store";
import { contactMessageSchema } from "@/lib/message-schema";
import { listMessages, replaceMessagesForRestore } from "@/lib/messages-store";
import { cmsDocumentSchema } from "@/lib/portfolio-schema";
import { syncRagIndex } from "@/lib/rag/retrieval";
import { getClientIp } from "@/lib/rate-limit";
import {
  RequestBodyTooLargeError,
  parseBoundedJson,
  safeErrorResponse,
  validateCsrfOrigin,
} from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

const MAX_BACKUP_RESTORE_BYTES = 5 * 1024 * 1024; // 5 MB

const backupRestoreSchema = z
  .object({
    format: z.literal("folio-cms-backup-v1"),
    exportedAt: z.string().max(64).optional(),
    cms: cmsDocumentSchema,
    messages: z.array(contactMessageSchema).max(5000).optional(),
    expectedVersion: z.number().int().min(1).optional(),
  })
  .strict();

function safeRevalidate() {
  try {
    revalidatePath("/");
    revalidatePath("/admin");
  } catch {
    // ignore outside Next.js request context
  }
}

export async function GET(request: Request) {
  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const [cms, messages] = await Promise.all([getCmsDocument(), listMessages()]);
  const exportedAt = new Date().toISOString();
  const payload = {
    format: "folio-cms-backup-v1",
    exportedAt,
    cms,
    messages,
  };

  const dateSlug = exportedAt.slice(0, 10);
  return new NextResponse(`${JSON.stringify(payload, null, 2)}\n`, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="folio-backup-${dateSlug}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const ip = getClientIp(request);

  try {
    let rawBody: unknown;
    try {
      rawBody = await parseBoundedJson(request, MAX_BACKUP_RESTORE_BYTES);
    } catch (err) {
      if (err instanceof RequestBodyTooLargeError) {
        return safeErrorResponse(413, "Backup payload exceeds 5 MB limit.");
      }
      return safeErrorResponse(400, "Invalid JSON backup file.");
    }

    const parsed = backupRestoreSchema.safeParse(rawBody);
    if (!parsed.success) {
      logSecurityEvent({
        event: "api.validation_failed",
        path: "/api/admin/backup",
        method: "POST",
        ip,
        reason: "Invalid backup restore payload",
      });
      return safeErrorResponse(400, "Backup validation failed. Check file format.");
    }

    const restoredCms = await restoreCmsFromBackup({
      cms: parsed.data.cms,
      expectedVersion: parsed.data.expectedVersion,
    });

    let restoredMessagesCount: number | undefined;
    if (parsed.data.messages) {
      const savedMessages = await replaceMessagesForRestore(parsed.data.messages);
      restoredMessagesCount = savedMessages.length;
    }

    safeRevalidate();
    await syncRagIndex().catch(() => undefined);

    return NextResponse.json(
      {
        message: "Backup restored safely.",
        cms: restoredCms,
        restoredMessagesCount,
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
      path: "/api/admin/backup",
      method: "POST",
      ip,
      reason: "Backup restore error",
    });
    return safeErrorResponse(500, "Unable to restore backup.");
  }
}
