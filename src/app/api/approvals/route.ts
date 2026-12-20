import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { hasSameOrigin } from "@/lib/rateLimit";
import { approvalActionInput, approvalCreateInput, decideAssistanceApproval, listApprovals, requestAssistanceApproval } from "@/lib/trust";

export async function GET() {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json({ approvals: await listApprovals(actor) });
}

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  const parsed = approvalCreateInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid senior account." }, { status: 400 });
  const created = await requestAssistanceApproval(actor, parsed.data.seniorEmail);
  return created ? NextResponse.json({ ok: true }, { status: 201 }) : NextResponse.json({ error: "Approval request cannot be created." }, { status: 409 });
}

export async function PATCH(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  const parsed = approvalActionInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid approval action." }, { status: 400 });
  const ok = await decideAssistanceApproval(actor, parsed.data.approvalId, parsed.data.action);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Approval is unavailable or no longer actionable." }, { status: 409 });
}
