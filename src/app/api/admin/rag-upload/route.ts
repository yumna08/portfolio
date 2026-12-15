import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import {
  MAX_RAG_UPLOAD_BYTES,
  UploadValidationError,
  parseValidatedRagUpload,
} from "@/lib/document-parser";
import {
  deleteRagDocument,
  listRagDocumentSummaries,
  saveRagDocument,
} from "@/lib/portfolio-store";
import { removeDocumentFromRagIndex, syncRagIndex } from "@/lib/rag/retrieval";
import {
  RATE_LIMIT_RULES,
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import {
  RequestBodyTooLargeError,
  parseBoundedFormData,
  safeErrorResponse,
  validateCsrfOrigin,
} from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

const deleteRagDocSchema = z.object({
  id: z.string().trim().min(1).max(200),
});

export async function GET(request: Request) {
  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const documents = await listRagDocumentSummaries();
  return NextResponse.json(
    { documents },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const rateLimit = await checkRateLimit(request, RATE_LIMIT_RULES.adminUpload);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit);
  }

  const ip = getClientIp(request);

  try {
    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > MAX_RAG_UPLOAD_BYTES + 65_536) {
        logSecurityEvent({
          event: "upload.rejected",
          path: "/api/admin/rag-upload",
          method: "POST",
          ip,
          reason: "Request content-length exceeded upload limit",
        });
        return safeErrorResponse(413, "File exceeds maximum allowed size of 2 MB.");
      }
    }

    const formData = await parseBoundedFormData(request, MAX_RAG_UPLOAD_BYTES + 65_536);
    const file = formData.get("file");

    if (!(file instanceof File)) {
      logSecurityEvent({
        event: "upload.rejected",
        path: "/api/admin/rag-upload",
        method: "POST",
        ip,
        reason: "Missing file field",
      });
      return safeErrorResponse(400, "Please choose a valid file to upload.");
    }

    if (file.size <= 0) {
      throw new UploadValidationError("Uploaded file is empty.");
    }
    if (file.size > MAX_RAG_UPLOAD_BYTES) {
      throw new UploadValidationError("File exceeds maximum allowed size of 2 MB.", 413);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = parseValidatedRagUpload({
      fileName: file.name,
      mimeType: file.type,
      buffer,
    });

    const storedName = await saveRagDocument(
      `${parsed.safeBase}${parsed.extension}`,
      parsed.extension === ".pdf" ? buffer : parsed.extractedText,
      parsed.extractedText,
    );
    await syncRagIndex().catch(() => undefined);

    logSecurityEvent({
      event: "upload.accepted",
      path: "/api/admin/rag-upload",
      method: "POST",
      ip,
      meta: {
        extension: parsed.extension,
        size: buffer.length,
      },
    });

    return NextResponse.json(
      {
        message: `Uploaded ${storedName} for RAG context.`,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      logSecurityEvent({
        event: "upload.rejected",
        path: "/api/admin/rag-upload",
        method: "POST",
        ip,
        reason: "Request payload exceeded upload limit",
      });
      return safeErrorResponse(413, "File exceeds maximum allowed size of 2 MB.");
    }
    if (error instanceof UploadValidationError) {
      logSecurityEvent({
        event: "upload.rejected",
        path: "/api/admin/rag-upload",
        method: "POST",
        ip,
        reason: error.message,
      });
      return safeErrorResponse(error.status, error.message);
    }

    logSecurityEvent({
      event: "api.server_error",
      path: "/api/admin/rag-upload",
      method: "POST",
      ip,
      reason: "Upload storage failed",
    });
    return safeErrorResponse(500, "Upload failed.");
  }
}

export async function DELETE(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const id = new URL(request.url).searchParams.get("id") ?? "";
  const parsed = deleteRagDocSchema.safeParse({ id });
  if (!parsed.success) {
    return safeErrorResponse(400, "Valid document id is required.");
  }

  const deleted = await deleteRagDocument(parsed.data.id);
  if (!deleted) {
    return safeErrorResponse(404, "Document not found.");
  }
  await removeDocumentFromRagIndex(parsed.data.id).catch(() => undefined);
  await syncRagIndex().catch(() => undefined);

  return NextResponse.json(
    { message: "RAG document removed." },
    { headers: { "Cache-Control": "no-store" } },
  );
}
