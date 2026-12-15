export type SecurityEventType =
  | "auth.login_failed"
  | "auth.login_succeeded"
  | "auth.logout"
  | "auth.unauthorized"
  | "auth.rate_limited"
  | "csrf.rejected"
  | "upload.rejected"
  | "upload.accepted"
  | "api.rate_limited"
  | "api.validation_failed"
  | "api.server_error";

export type SecurityEventInput = {
  event: SecurityEventType;
  path: string;
  method?: string;
  ip?: string;
  reason?: string;
  meta?: Record<string, string | number | boolean | undefined>;
};

const REDACTED_KEYS = new Set([
  "secret",
  "password",
  "token",
  "authorization",
  "cookie",
  "apikey",
  "api_key",
  "message",
  "email",
  "body",
]);

function sanitizeMeta(
  meta?: Record<string, string | number | boolean | undefined>,
): Record<string, string | number | boolean> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined) continue;
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      clean[key] = "[REDACTED]";
    } else {
      clean[key] = value;
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

const INFO_EVENTS = new Set<SecurityEventType>([
  "auth.login_succeeded",
  "auth.logout",
  "upload.accepted",
]);

export function logSecurityEvent(input: SecurityEventInput): void {
  if (process.env.NODE_ENV === "test" || process.env.DISABLE_SECURITY_LOGS === "1") {
    return;
  }

  const record = {
    ts: new Date().toISOString(),
    type: "security_event",
    event: input.event,
    path: input.path,
    method: input.method,
    ip: input.ip ?? "unknown",
    reason: input.reason,
    meta: sanitizeMeta(input.meta),
  };

  const serialized = JSON.stringify(record);
  if (INFO_EVENTS.has(input.event)) {
    console.info(serialized);
  } else {
    console.warn(serialized);
  }
}
