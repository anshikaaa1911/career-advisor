import "server-only";

import { z } from "zod";

export const placesSearchSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  category: z.enum(["hospital", "clinic", "pharmacy", "police", "grocery"]),
  radiusMeters: z.number().int().min(500).max(50_000).default(5_000),
});

const includedTypes = {
  hospital: ["hospital"],
  clinic: ["medical_clinic", "doctor"],
  pharmacy: ["pharmacy"],
  police: ["police"],
  grocery: ["grocery_store", "supermarket"],
} as const;

type PlacesResponse = { places?: { id?: string; displayName?: { text?: string }; formattedAddress?: string; location?: { latitude?: number; longitude?: number }; googleMapsUri?: string }[] };

export async function searchNearbyPlaces(input: z.infer<typeof placesSearchSchema>) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) throw new Error("PLACES_NOT_CONFIGURED");
  const response = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    signal: AbortSignal.timeout(8_000),
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri",
    },
    body: JSON.stringify({
      includedTypes: includedTypes[input.category],
      maxResultCount: 10,
      rankPreference: "DISTANCE",
      locationRestriction: { circle: { center: { latitude: input.latitude, longitude: input.longitude }, radius: input.radiusMeters } },
    }),
  });
  if (!response.ok) throw new Error("PLACES_PROVIDER_ERROR");
  const payload = await response.json() as PlacesResponse;
  return (payload.places ?? []).map((place) => ({
    id: place.id ?? "",
    name: place.displayName?.text ?? "Nearby place",
    address: place.formattedAddress ?? "Address unavailable",
    latitude: place.location?.latitude ?? null,
    longitude: place.location?.longitude ?? null,
    mapsUrl: place.googleMapsUri ?? null,
  }));
}
