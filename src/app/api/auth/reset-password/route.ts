import { NextResponse } from "next/server";
import { resetPassword } from "@/lib/auth";
import { passwordResetSchema } from "@/lib/authValidation";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`reset:${clientAddress(request)}`, 10, 15 * 60_000))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  const body = await request.json().catch(() => null);
  const parsed = passwordResetSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Use a valid link and a password with at least 12 characters." }, { status: 400 });
  const changed = await resetPassword(parsed.data.token, parsed.data.password);
  return changed ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Invalid or expired reset link." }, { status: 400 });
}
