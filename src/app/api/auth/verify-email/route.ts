import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyEmail } from "@/lib/auth";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`verify:${clientAddress(request)}`, 10, 15 * 60_000))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  const body = await request.json().catch(() => null);
  const parsed = z.object({ token: z.string().min(40).max(200) }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid or expired verification link." }, { status: 400 });
  const verified = await verifyEmail(parsed.data.token);
  return verified ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Invalid or expired verification link." }, { status: 400 });
}
