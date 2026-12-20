import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { listNotifications, markNotificationRead } from "@/lib/assistance";
import { hasSameOrigin } from "@/lib/rateLimit";

export async function GET() {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json({ notifications: await listNotifications(actor) });
}

export async function PATCH(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  const body = await request.json().catch(() => null) as { id?: unknown } | null;
  if (typeof body?.id !== "string" || !/^[a-f\d]{24}$/i.test(body.id)) return NextResponse.json({ error: "Invalid notification." }, { status: 400 });
  const ok = await markNotificationRead(actor, body.id);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Notification not found." }, { status: 404 });
}
