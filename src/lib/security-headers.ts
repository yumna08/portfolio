export type SecurityHeaderOptions = {
  isDev?: boolean;
  isHttps?: boolean;
  nonce?: string;
  isUploadedPdf?: boolean;
};

export function buildContentSecurityPolicy(options: SecurityHeaderOptions = {}): string {
  if (options.isUploadedPdf) {
    return "default-src 'none'; sandbox; frame-ancestors 'none'";
  }

  const isDev = options.isDev ?? process.env.NODE_ENV === "development";
  const scriptSrc = options.nonce
    ? `script-src 'self' 'nonce-${options.nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`
    : `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`;

  const directives = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (options.isHttps) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

export function buildSecurityHeaders(
  options: SecurityHeaderOptions = {},
): { key: string; value: string }[] {
  const headers: { key: string; value: string }[] = [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    {
      key: "Referrer-Policy",
      value: options.isUploadedPdf ? "no-referrer" : "strict-origin-when-cross-origin",
    },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
  ];

  if (options.isUploadedPdf) {
    headers.push({
      key: "Content-Disposition",
      value: "attachment",
    });
  }

  if (options.isHttps) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return headers;
}
