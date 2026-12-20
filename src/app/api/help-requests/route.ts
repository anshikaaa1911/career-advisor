import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createHelpRequest, helpRequestSchema, listHelpRequests } from "@/lib/assistance";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function GET() {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json({ requests: await listHelpRequests(actor) });
}

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`help:${actor.user_id}:${clientAddress(request)}`, 10, 60 * 60_000))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const parsed = helpRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a help type and provide details." }, { status: 400 });
  const result = await createHelpRequest(actor, parsed.data.type, parsed.data.details);
  return result ? NextResponse.json({ request: result }, { status: 201 }) : NextResponse.json({ error: "Only a senior can create a help request." }, { status: 403 });
}
