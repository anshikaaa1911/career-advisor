import { NextResponse } from "next/server";
import { parseAccountInput, registerAccount } from "@/lib/auth";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`register:${clientAddress(request)}`, 5, 60 * 60_000))) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  const body = await request.json().catch(() => null);
  const parsed = parseAccountInput(body);
  if (!parsed.success) return NextResponse.json({ error: "Please check the account details and password requirements." }, { status: 400 });
  try {
    await registerAccount(parsed.data);
    return NextResponse.json({ message: "Check your email for a verification link." }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_IN_USE") return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    return NextResponse.json({ error: "Account registration is temporarily unavailable." }, { status: 503 });
  }
}
