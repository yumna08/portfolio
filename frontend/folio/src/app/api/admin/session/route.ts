import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { secret?: string };

    if (!process.env.ADMIN_SECRET || body.secret !== process.env.ADMIN_SECRET) {
      return NextResponse.json({ error: "Invalid secret." }, { status: 401 });
    }

    const response = NextResponse.json({ message: "Signed in." });
    response.cookies.set("folio-admin-secret", body.secret, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.json({ error: "Unable to sign in." }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ message: "Signed out." });
  response.cookies.set("folio-admin-secret", "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}