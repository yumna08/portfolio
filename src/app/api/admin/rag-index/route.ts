import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiAuth } from "@/lib/admin-auth";
import { isEmbeddingProviderConfigured } from "@/lib/embeddings";
import { buildPublishedCorpusChunks, syncRagIndex } from "@/lib/rag/retrieval";
import {
  RATE_LIMIT_RULES,
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import {
  RequestBodyTooLargeError,
  parseBoundedJson,
  safeErrorResponse,
  validateCsrfOrigin,
} from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";
import {
  VectorIndexConflictError,
  VectorStorePersistenceError,
  getVectorStoreDiagnostics,
} from "@/lib/vector-store";

const rebuildSchema = z.object({
  forceReembed: z.boolean().optional(),
});

async function buildRagIndexReport() {
  const [diagnostics, corpusChunks] = await Promise.all([
    getVectorStoreDiagnostics(),
    buildPublishedCorpusChunks(),
  ]);
  const embeddingProviderConfigured = isEmbeddingProviderConfigured();
  const needsSync =
    diagnostics.totalItems !== corpusChunks.length ||
    (embeddingProviderConfigured && diagnostics.embeddedItems === 0) ||
    diagnostics.corruptedDetected;

  return {
    ...diagnostics,
    corpusChunks: corpusChunks.length,
    embeddingProviderConfigured,
    needsSync,
  };
}

export async function GET(request: Request) {
  const authError = await requireAdminApiAuth(request);
  if (authError) return authError;

  const indexStatus = await buildRagIndexReport();
  return NextResponse.json(indexStatus, {
    headers: { "Cache-Control": "no-store" },
  });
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
    let rawBody: unknown = {};
    const contentLength = request.headers.get("content-length");
    if (contentLength !== "0") {
      try {
        const text = (await parseBoundedJson(request, 16_384)) ?? {};
        rawBody = text;
      } catch (err) {
        if (err instanceof RequestBodyTooLargeError) {
          return safeErrorResponse(413, "Request payload is too large.");
        }
        // Treat empty body cleanly as default `{}` while rejecting malformed JSON
        const contentType = request.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
          return safeErrorResponse(400, "Invalid JSON payload.");
        }
      }
    }

    const parsed = rebuildSchema.safeParse(rawBody);
    if (!parsed.success) {
      return safeErrorResponse(400, "Invalid index rebuild payload.");
    }

    const result = await syncRagIndex({ forceReembed: parsed.data.forceReembed });
    const indexStatus = await buildRagIndexReport();

    if (result.superseded) {
      return NextResponse.json(
        {
          message: "Indexing was superseded by a newer update.",
          result,
          indexStatus,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    return NextResponse.json(
      {
        message: `RAG index synchronized (${result.totalChunks} chunks, ${result.embeddedChunks} embedded vectors, v${result.indexVersion}).`,
        result,
        indexStatus,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof VectorIndexConflictError) {
      return NextResponse.json(
        { error: error.message, currentVersion: error.currentVersion },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (error instanceof VectorStorePersistenceError) {
      return safeErrorResponse(503, error.message);
    }
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/admin/rag-index",
      method: "POST",
      ip,
      reason: "RAG index rebuild failed",
    });
    return safeErrorResponse(500, "Unable to rebuild RAG index.");
  }
}
