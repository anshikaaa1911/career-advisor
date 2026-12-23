import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";
import { placesSearchSchema, searchNearbyPlaces } from "@/lib/places";

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`places:${actor.user_id}:${clientAddress(request)}`, 10, 60 * 60_000))) return NextResponse.json({ error: "Too many searches. Try again later." }, { status: 429 });
  const parsed = placesSearchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid nearby search location and category." }, { status: 400 });
  try {
    return NextResponse.json({ places: await searchNearbyPlaces(parsed.data), attribution: "Places data provided by Google" });
  } catch (error) {
    const notConfigured = error instanceof Error && error.message === "PLACES_NOT_CONFIGURED";
    return NextResponse.json({ error: notConfigured ? "Nearby places are not configured." : "Nearby places could not be loaded right now." }, { status: notConfigured ? 503 : 502 });
  }
}
