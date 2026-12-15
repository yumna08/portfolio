import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_GATE_HEADER,
  computeAdminGateToken,
  getConfiguredAdminPanelPath,
  isDirectAdminPageRequest,
  isSecretAdminRouteRequest,
} from "@/lib/admin-route";
import { buildSecurityHeaders, type SecurityHeaderOptions } from "@/lib/security-headers";

const GENERIC_404_HTML =
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>404: This page could not be found.</title></head><body style="margin:0;background:#000;color:#fff;font-family:system-ui,-apple-system,sans-serif;height:100vh;display:flex;align-items:center;justify-content:center"><div style="display:flex;align-items:center;gap:16px"><h1 style="margin:0;padding-right:16px;border-right:1px solid rgba(255,255,255,.3);font-size:24px;font-weight:500">404</h1><p style="margin:0;font-size:14px">This page could not be found.</p></div></body></html>';

function resolveIsHttps(request: NextRequest): boolean {
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return (
    process.env.NODE_ENV === "production" &&
    (forwardedProto === "https" ||
      request.nextUrl.protocol === "https:" ||
      process.env.VERCEL === "1" ||
      process.env.CF_PAGES === "1" ||
      process.env.FORCE_HTTPS === "true")
  );
}

function applySecurityHeaders(
  response: NextResponse,
  request: NextRequest,
  options: { noStore?: boolean; nonce?: string; isUploadedPdf?: boolean } = {},
): NextResponse {
  const headerOpts: SecurityHeaderOptions = {
    isHttps: resolveIsHttps(request),
    nonce: options.nonce,
    isUploadedPdf: options.isUploadedPdf,
  };

  for (const header of buildSecurityHeaders(headerOpts)) {
    response.headers.set(header.key, header.value);
  }

  if (options.noStore) {
    response.headers.set("Cache-Control", "no-store");
  }

  return response;
}

function createGeneric404Response(request: NextRequest): NextResponse {
  const response = new NextResponse(GENERIC_404_HTML, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
  return applySecurityHeaders(response, request, { noStore: true });
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Strip internal trust/nonce headers supplied by external clients on every request
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(ADMIN_GATE_HEADER);
  requestHeaders.delete("x-nonce");

  // Always hide direct /admin paths without emitting an x-middleware-rewrite header
  if (isDirectAdminPageRequest(pathname)) {
    return createGeneric404Response(request);
  }

  const isHttps = resolveIsHttps(request);
  const configuredAdminPath = getConfiguredAdminPanelPath();

  // Rewrite only exact, validly configured ADMIN_PANEL_PATH internally to /admin
  if (isSecretAdminRouteRequest(pathname, configuredAdminPath) && configuredAdminPath) {
    const gateToken = computeAdminGateToken(configuredAdminPath);
    if (!gateToken) {
      return createGeneric404Response(request);
    }

    const nonce = crypto.randomBytes(16).toString("base64");
    const pageHeaders = buildSecurityHeaders({ isHttps, nonce });
    const cspHeader = pageHeaders.find((h) => h.key === "Content-Security-Policy")?.value;

    requestHeaders.set(ADMIN_GATE_HEADER, gateToken);
    requestHeaders.set("x-nonce", nonce);
    if (cspHeader) {
      requestHeaders.set("Content-Security-Policy", cspHeader);
    }

    const rewriteUrl = new URL("/admin", request.url);
    rewriteUrl.search = request.nextUrl.search;

    const response = NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
    return applySecurityHeaders(response, request, { noStore: true, nonce });
  }

  // Isolate uploaded PDFs under /uploads/*.pdf as sandboxed attachments
  if (pathname.startsWith("/uploads/") && pathname.toLowerCase().endsWith(".pdf")) {
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    return applySecurityHeaders(response, request, { isUploadedPdf: true });
  }

  // Attach per-request CSP nonce for dynamic HTML pages (skip /api/* JSON endpoints)
  const isApiRoute = pathname.startsWith("/api/");
  const nonce = isApiRoute ? undefined : crypto.randomBytes(16).toString("base64");
  if (nonce) {
    const pageHeaders = buildSecurityHeaders({ isHttps, nonce });
    const cspHeader = pageHeaders.find((h) => h.key === "Content-Security-Policy")?.value;
    requestHeaders.set("x-nonce", nonce);
    if (cspHeader) {
      requestHeaders.set("Content-Security-Policy", cspHeader);
    }
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  return applySecurityHeaders(response, request, { noStore: false, nonce });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
