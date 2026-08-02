import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { deleteMessage, listMessages, setMessageRead } from "@/lib/messages-store";

export async function GET() {
  if (!(await isAdminAuthorized())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const messages = await listMessages();
  return NextResponse.json(messages);
}

export async function PATCH(request: Request) {
  try {
    if (!(await isAdminAuthorized())) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = (await request.json()) as { id?: string; read?: boolean };
    if (!body.id || typeof body.read !== "boolean") {
      return NextResponse.json({ error: "id and read are required." }, { status: 400 });
    }

    const updated = await setMessageRead(body.id, body.read);
    if (!updated) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    return NextResponse.json({ message: "Message updated.", item: updated });
  } catch {
    return NextResponse.json({ error: "Unable to update message." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isAdminAuthorized())) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const id = new URL(request.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required." }, { status: 400 });
    }

    const removed = await deleteMessage(id);
    if (!removed) {
      return NextResponse.json({ error: "Message not found." }, { status: 404 });
    }

    return NextResponse.json({ message: "Message deleted." });
  } catch {
    return NextResponse.json({ error: "Unable to delete message." }, { status: 500 });
  }
}
