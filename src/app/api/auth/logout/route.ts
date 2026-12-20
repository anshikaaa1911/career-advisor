import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";
import { hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  await destroySession();
  return NextResponse.json({ ok: true });
}
