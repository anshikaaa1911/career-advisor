import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createSosIncident, listSosIncidents } from "@/lib/incidents";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json({ incidents: await listSosIncidents(user) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`sos:${user.user_id}:${clientAddress(request)}`, 3, 10 * 60_000))) return NextResponse.json({ error: "Too many SOS alerts." }, { status: 429 });
  if (user.role !== "senior") return NextResponse.json({ error: "Only senior accounts can create an SOS alert." }, { status: 403 });
  const alert = await createSosIncident(user);
  if (!alert) return NextResponse.json({ error: "Could not create incident." }, { status: 503 });
  return NextResponse.json({
    ok: true,
    message: "SOS incident created. Eligible connected contacts received in-app notifications.",
    alert,
  });
}
