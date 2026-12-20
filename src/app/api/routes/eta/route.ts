import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";
import { getVolunteerEta } from "@/lib/location";

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`eta:${actor.user_id}:${clientAddress(request)}`, 20, 60 * 60_000))) return NextResponse.json({ error: "Too many route estimates." }, { status: 429 });
  const parsed = z.object({ volunteerId: z.number().int().positive() }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid volunteer." }, { status: 400 });
  const result = await getVolunteerEta(actor, parsed.data.volunteerId);
  if (result.status === 403) return NextResponse.json({ error: "Only seniors can request a route estimate." }, { status: 403 });
  if (result.status === 404) return NextResponse.json({ error: "No route is available for this eligible volunteer." }, { status: 404 });
  if (result.status === 501) return NextResponse.json({ error: "Google Routes API is not configured." }, { status: 501 });
  if (result.status === 502) return NextResponse.json({ error: "Route service is temporarily unavailable." }, { status: 502 });
  return NextResponse.json({ duration: result.duration, distanceMeters: result.distanceMeters });
}
