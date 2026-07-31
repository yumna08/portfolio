import { NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { portfolioSchema } from "@/lib/portfolio-schema";
import { getPortfolio, savePortfolio } from "@/lib/portfolio-store";

export async function GET() {
  if (!(await isAdminAuthorized())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const portfolio = await getPortfolio();
  return NextResponse.json(portfolio);
}

export async function POST(request: Request) {
  try {
    if (!(await isAdminAuthorized())) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = portfolioSchema.parse(body);
    const saved = await savePortfolio(parsed);

    return NextResponse.json({ message: "Portfolio saved.", portfolio: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save portfolio.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}