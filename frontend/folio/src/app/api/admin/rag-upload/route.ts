import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { saveRagDocument } from "@/lib/portfolio-store";

export async function POST(request: Request) {
  try {
    if (!(await isAdminAuthorized())) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please choose a file to upload." }, { status: 400 });
    }

    const content = await file.text();
    const storedName = await saveRagDocument(file.name, content);

    return NextResponse.json({
      message: `Uploaded ${storedName} for RAG context.`,
    });
  } catch {
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}