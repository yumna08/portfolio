import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import {
  contactMessageDeleteQuerySchema,
  contactMessagePatchSchema,
} from "@/lib/message-schema";
import {
  deleteMessage,
  listMessages,
  queryMessages,
  setMessageRead,
} from "@/lib/messages-store";
import { getClientIp } from "@/lib/rate-limit";
import { readJsonBodySafe, safeErrorResponse, validateCsrfOrigin } from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

const messageQuerySchema = z.object({
  search: z.string().max(120).optional(),
  status: z.enum(["all", "read", "unread"]).optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  pageSize: z.coerce.number().int().min(1).max(50).optional(),
  paginated: z.enum(["0", "1"]).optional(),
});

export async function GET(request: Request) {
  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const sp = new URL(request.url).searchParams;
  const parsedQuery = messageQuerySchema.safeParse({
    search: sp.get("search") ?? undefined,
    status: sp.get("status") ?? undefined,
    page: sp.get("page") ?? undefined,
    pageSize: sp.get("pageSize") ?? undefined,
    paginated: sp.get("paginated") ?? undefined,
  });

  if (!parsedQuery.success) {
    return safeErrorResponse(400, "Invalid message query parameters.");
  }

  if (parsedQuery.data.paginated === "1") {
    const result = await queryMessages({
      search: parsedQuery.data.search,
      status: parsedQuery.data.status,
      page: parsedQuery.data.page,
      pageSize: parsedQuery.data.pageSize,
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  const messages = await listMessages();
  return NextResponse.json(messages, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PATCH(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const ip = getClientIp(request);

  try {
    const parsedBody = await readJsonBodySafe(request, 8_192);
    if (!parsedBody.ok) return parsedBody.response;
    const rawBody = parsedBody.data;

    const parsed = contactMessagePatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      logSecurityEvent({
        event: "api.validation_failed",
        path: "/api/admin/messages",
        method: "PATCH",
        ip,
        reason: "Invalid message patch payload",
      });
      return safeErrorResponse(400, "Invalid message update payload.");
    }

    const updated = await setMessageRead(parsed.data.id, parsed.data.read);
    if (!updated) {
      return safeErrorResponse(404, "Message not found.");
    }

    return NextResponse.json(
      { message: "Message updated.", item: updated },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/admin/messages",
      method: "PATCH",
      ip,
      reason: "Message update error",
    });
    return safeErrorResponse(500, "Unable to update message.");
  }
}

export async function DELETE(request: Request) {
  const csrf = validateCsrfOrigin(request, { requireOriginHeader: true });
  if (!csrf.ok) return csrf.response;

  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const ip = getClientIp(request);

  try {
    const rawId = new URL(request.url).searchParams.get("id");
    const parsed = contactMessageDeleteQuerySchema.safeParse({ id: rawId ?? "" });
    if (!parsed.success) {
      logSecurityEvent({
        event: "api.validation_failed",
        path: "/api/admin/messages",
        method: "DELETE",
        ip,
        reason: "Missing or invalid message id",
      });
      return safeErrorResponse(400, "Valid message id is required.");
    }

    const removed = await deleteMessage(parsed.data.id);
    if (!removed) {
      return safeErrorResponse(404, "Message not found.");
    }

    return NextResponse.json(
      { message: "Message deleted." },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/admin/messages",
      method: "DELETE",
      ip,
      reason: "Message delete error",
    });
    return safeErrorResponse(500, "Unable to delete message.");
  }
}
