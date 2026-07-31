import { NextResponse } from "next/server";
import { contactMessageInputSchema } from "@/lib/message-schema";
import { addMessage } from "@/lib/messages-store";
import nodemailer from "nodemailer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = contactMessageInputSchema.parse(body);
    const saved = await addMessage(parsed);

    // Send email notification using Nodemailer
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: Number(process.env.EMAIL_PORT) || 465,
        secure: true,
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS,
        },
      });

      await transporter.sendMail({
        from: `${parsed.name} <${process.env.EMAIL_USER}>`,
        to: process.env.EMAIL_USER,
        subject: "New Contact Message",
        text: `Name: ${parsed.name}\nEmail: ${parsed.email}\nMessage:\n${parsed.message}`,
      });
    } catch (emailErr) {
      console.error("Failed to send contact email:", emailErr);
    }

    return NextResponse.json({ message: "Message received.", id: saved.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save message.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
