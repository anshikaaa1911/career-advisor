import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { helpActionSchema, updateHelpRequest } from "@/lib/assistance";
import { hasSameOrigin } from "@/lib/rateLimit";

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
