import { NextResponse } from "next/server";
import { issueEmailVerification } from "@/lib/auth";
import { emailInputSchema } from "@/lib/authValidation";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`resend:${clientAddress(request)}`, 5, 60 * 60_000))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  const body = await request.json().catch(() => null);
  const parsed = emailInputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (!(await consumeRateLimit(`resend-email:${parsed.data.email}`, 3, 60 * 60_000))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  await issueEmailVerification(parsed.data.email);
  return NextResponse.json({ message: "If the account needs verification, an email has been sent." });
}
