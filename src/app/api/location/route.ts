import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";
import { getLocationSettings, updateLocationSettings } from "@/lib/location";
import { locationUpdateSchema } from "@/lib/locationValidation";

export async function GET() {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json(await getLocationSettings(actor));
}

export async function PUT(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`location:${actor.user_id}:${clientAddress(request)}`, 20, 60 * 60_000))) return NextResponse.json({ error: "Too many location updates." }, { status: 429 });
  const parsed = locationUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Provide valid coordinates and location viewers." }, { status: 400 });
  const ok = await updateLocationSettings(actor, parsed.data);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Location viewers must be active connections." }, { status: 400 });
}
