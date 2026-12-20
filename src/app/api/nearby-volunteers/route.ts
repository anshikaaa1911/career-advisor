import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { findNearbyVolunteers } from "@/lib/location";
import { clientAddress, consumeRateLimit } from "@/lib/rateLimit";

export async function GET(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!(await consumeRateLimit(`nearby:${actor.user_id}:${clientAddress(request)}`, 30, 60 * 60_000))) return NextResponse.json({ error: "Too many searches." }, { status: 429 });
  const parsed = z.coerce.number().int().min(500).max(50_000).default(10_000).safeParse(new URL(request.url).searchParams.get("radiusMeters") ?? undefined);
  if (!parsed.success) return NextResponse.json({ error: "Radius must be between 500 and 50000 meters." }, { status: 400 });
  const result = await findNearbyVolunteers(actor, parsed.data);
  if (!result) return NextResponse.json({ error: "Only senior accounts can search nearby volunteers." }, { status: 403 });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 409 });
  return NextResponse.json(result);
}
