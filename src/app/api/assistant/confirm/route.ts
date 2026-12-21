import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { confirmAssistantAction, confirmationSchema } from "@/lib/assistant";
import { hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  const parsed = confirmationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid confirmation." }, { status: 400 });
  const result = await confirmAssistantAction(actor, parsed.data.confirmationId);
  return result.ok ? NextResponse.json({ ok: true, requestId: result.requestId }) : NextResponse.json({ error: result.reason === "EXPIRED_OR_USED" ? "This confirmation expired or has already been used." : "The request could not be created." }, { status: 409 });
}
