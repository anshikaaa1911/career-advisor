import { NextResponse } from "next/server";
import { requestPasswordReset } from "@/lib/auth";
import { emailInputSchema } from "@/lib/authValidation";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`forgot:${clientAddress(request)}`, 5, 60 * 60_000))) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  const body = await request.json().catch(() => null);
  const parsed = emailInputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!(await consumeRateLimit(`forgot-email:${parsed.data.email}`, 3, 60 * 60_000))) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  await requestPasswordReset(parsed.data.email);
  return NextResponse.json({ message: "If an eligible account exists, password reset instructions have been sent." });
}
