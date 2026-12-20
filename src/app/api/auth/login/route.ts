import { NextResponse } from "next/server";
import { authenticate, createSession, parseLoginInput } from "@/lib/auth";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`login:${clientAddress(request)}`, 10, 15 * 60_000))) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  const body = await request.json().catch(() => null);
  const parsed = parseLoginInput(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid email or password." }, { status: 400 });
  if (!(await consumeRateLimit(`login-email:${parsed.data.email}`, 8, 15 * 60_000))) return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  try {
    const user = await authenticate(parsed.data.email, parsed.data.password);
    if (!user) return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    await createSession(user);
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ error: "Login is temporarily unavailable." }, { status: 503 });
  }
}
