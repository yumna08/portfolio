import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { contactMessageInputSchema } from "@/lib/message-schema";
import { addMessage } from "@/lib/messages-store";
import {
  RATE_LIMIT_RULES,
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { readJsonBodySafe, safeErrorResponse, validateCsrfOrigin } from "@/lib/request-security";
import { logSecurityEvent } from "@/lib/security-log";

function stripHeaderNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export async function POST(request: Request) {
  const csrf = validateCsrfOrigin(request);
  if (!csrf.ok) return csrf.response;

  const rateLimit = await checkRateLimit(request, RATE_LIMIT_RULES.contact);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit);
  }

  const ip = getClientIp(request);

  try {
    const parsedBody = await readJsonBodySafe(request, 32_768);
    if (!parsedBody.ok) return parsedBody.response;
    const body = parsedBody.data;

    const parsed = contactMessageInputSchema.safeParse(body);
    if (!parsed.success) {
      logSecurityEvent({
        event: "api.validation_failed",
        path: "/api/contact",
        method: "POST",
        ip,
        reason: "Invalid contact form payload",
      });
      return safeErrorResponse(400, "Please provide a valid name, email, and message.");
    }

    const saved = await addMessage(parsed.data);

    // Send email notification asynchronously in background (non-blocking)
    if (process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: Number(process.env.EMAIL_PORT) || 465,
        secure: true,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      const safeName = stripHeaderNewlines(parsed.data.name);
      const safeEmail = stripHeaderNewlines(parsed.data.email);

      transporter
        .sendMail({
          from: `Portfolio Contact <${process.env.EMAIL_USER}>`,
          to: process.env.EMAIL_USER,
          replyTo: safeEmail,
          subject: `New Portfolio Message from ${safeName}`,
          text: `Name: ${safeName}\nEmail: ${safeEmail}\n\nMessage:\n${parsed.data.message}`,
        })
        .catch(() => {
          console.error("Failed to send contact email notification.");
        });
    }

    return NextResponse.json({ message: "Message received.", id: saved.id });
  } catch {
    logSecurityEvent({
      event: "api.server_error",
      path: "/api/contact",
      method: "POST",
      ip,
      reason: "Contact submission failed",
    });
    return safeErrorResponse(500, "Unable to save message.");
  }
}
