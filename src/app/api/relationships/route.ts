import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";
import { createRelationshipRequest, listRelationships, relationshipActionInput, relationshipInput, updateRelationship } from "@/lib/trust";

export async function GET() {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json({ relationships: await listRelationships(actor) });
}

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`relationship:${clientAddress(request)}:${actor.user_id}`, 20, 60 * 60_000))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const parsed = relationshipInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid email and relationship type." }, { status: 400 });
  const result = await createRelationshipRequest(actor, parsed.data.email, parsed.data.type);
  return NextResponse.json({ ok: result.created, message: "If the account can be connected, a request is now available to that person." }, { status: result.created ? 201 : 202 });
}

export async function PATCH(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  const parsed = relationshipActionInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid relationship action." }, { status: 400 });
  const ok = await updateRelationship(actor, parsed.data.relationshipId, parsed.data.action, parsed.data.mutualVisibility);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Request is unavailable or no longer actionable." }, { status: 409 });
}
