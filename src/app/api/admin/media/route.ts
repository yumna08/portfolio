import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import { UploadValidationError } from "@/lib/document-parser";
import {
  MAX_MEDIA_UPLOAD_BYTES,
  deleteUploadedMedia,
  listMediaAssets,
  saveMediaUpload,
} from "@/lib/media-store";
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

const deleteMediaSchema = z.object({
  name: z.string().trim().min(1).max(180),
});

export async function GET(request: Request) {
  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const assets = await listMediaAssets();
  return NextResponse.json(
    { assets },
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
      const len = Number(contentLengthHeader);
      if (Number.isFinite(len) && len > MAX_MEDIA_UPLOAD_BYTES + 65_536) {
        logSecurityEvent({
          event: "upload.rejected",
          path: "/api/admin/media",
          method: "POST",
          ip,
          reason: "Media upload content-length exceeded limit",
        });
        return safeErrorResponse(413, "Media file exceeds 5 MB limit.");
      }
    }

    const formData = await parseBoundedFormData(request, MAX_MEDIA_UPLOAD_BYTES + 65_536);
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return safeErrorResponse(400, "Please select an image or PDF file.");
    }

    if (file.size <= 0) {
      throw new UploadValidationError("Uploaded file is empty.");
    }
    if (file.size > MAX_MEDIA_UPLOAD_BYTES) {
      throw new UploadValidationError("Media file exceeds 5 MB limit.", 413);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await saveMediaUpload({
      fileName: file.name,
      mimeType: file.type,
      buffer,
    });

    logSecurityEvent({
      event: "upload.accepted",
      path: "/api/admin/media",
      method: "POST",
      ip,
      meta: { kind: saved.kind, size: saved.sizeBytes },
    });

    return NextResponse.json(
      { message: `Uploaded ${saved.name}.`, asset: saved },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      logSecurityEvent({
        event: "upload.rejected",
        path: "/api/admin/media",
        method: "POST",
        ip,
        reason: "Media upload exceeded limit",
      });
      return safeErrorResponse(413, "Media file exceeds 5 MB limit.");
    }
    if (error instanceof UploadValidationError) {
      logSecurityEvent({
        event: "upload.rejected",
        path: "/api/admin/media",
        method: "POST",
        ip,
        reason: error.message,
      });
      return safeErrorResponse(error.status, error.message);
    }
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/admin/media",
      method: "POST",
      ip,
      reason: "Media upload storage failure",
    });
    return safeErrorResponse(500, "Unable to store uploaded media.");
  }
}

export async function DELETE(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const name = new URL(request.url).searchParams.get("name") ?? "";
  const parsed = deleteMediaSchema.safeParse({ name });
  if (!parsed.success) {
    return safeErrorResponse(400, "Valid asset name is required.");
  }

  const deleted = await deleteUploadedMedia(parsed.data.name);
  if (!deleted) {
    return safeErrorResponse(404, "Uploaded asset not found.");
  }

  return NextResponse.json(
    { message: "Asset deleted." },
    { headers: { "Cache-Control": "no-store" } },
  );
}
