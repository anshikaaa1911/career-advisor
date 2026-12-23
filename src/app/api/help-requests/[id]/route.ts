import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { helpActionSchema, helpFeedbackSchema, submitHelpFeedback, updateHelpRequest } from "@/lib/assistance";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const parsed = helpActionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request action." }, { status: 400 });
  const ok = await updateHelpRequest(actor, id, parsed.data.action);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Request is unavailable or no longer actionable." }, { status: 409 });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`feedback:${actor.user_id}:${clientAddress(request)}`, 20, 60 * 60_000))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const parsed = helpFeedbackSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a rating from 1 to 5." }, { status: 400 });
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const saved = await submitHelpFeedback(actor, id, parsed.data);
  return saved ? NextResponse.json({ ok: true }, { status: 201 }) : NextResponse.json({ error: "Feedback is available once after a completed request." }, { status: 409 });
}
