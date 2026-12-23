import "server-only";

import { getMongoDb } from "./mongodb";
import { isAssistanceEligible } from "./trust";
import type { SessionUser } from "./auth";
import { locationUpdateSchema } from "./locationValidation";
import type { z } from "zod";

type GeoPoint = { type: "Point"; coordinates: [number, number] };

export async function getLocationSettings(actor: SessionUser) {
  const user = await (await getMongoDb()).collection("users").findOne({ user_id: actor.user_id }, { projection: { locationSharingEnabled: 1, locationAudience: 1, locationUpdatedAt: 1, availability: 1 } });
  const helper = actor.role === "volunteer" || actor.role === "service_provider";
  return { enabled: user?.locationSharingEnabled === true, allowedUserIds: user?.locationAudience ?? [], updatedAt: user?.locationUpdatedAt ?? null, available: helper && user?.availability === "yes" };
}

export async function updateLocationSettings(actor: SessionUser, input: z.infer<typeof locationUpdateSchema>) {
  const db = await getMongoDb();
  const users = db.collection("users");
  let allowedUserIds: number[] = [];
  if (input.enabled) {
    if (input.allowedUserIds.includes(actor.user_id)) return false;
    const unique = [...new Set(input.allowedUserIds)];
    if (unique.length) {
      const linked = await db.collection("relationships").find({ status: "active", $or: [
        { userA: actor.user_id, userB: { $in: unique } },
        { userB: actor.user_id, userA: { $in: unique } },
      ] }, { projection: { userA: 1, userB: 1 } }).toArray();
      allowedUserIds = [...new Set(linked.map((edge) => edge.userA === actor.user_id ? edge.userB : edge.userA))];
      if (allowedUserIds.length !== unique.length) return false;
    }
    const latitude = Math.round(input.latitude! * 10_000) / 10_000;
    const longitude = Math.round(input.longitude! * 10_000) / 10_000;
    const location: GeoPoint = { type: "Point", coordinates: [longitude, latitude] };
    const update: Record<string, unknown> = { location, locationSharingEnabled: true, locationAudience: allowedUserIds, locationUpdatedAt: new Date() };
    if ((actor.role === "volunteer" || actor.role === "service_provider") && input.available !== undefined) update.availability = input.available ? "yes" : "no";
    await users.updateOne({ user_id: actor.user_id }, { $set: update });
    return true;
  }
  const update: Record<string, unknown> = { locationSharingEnabled: false, locationAudience: [], locationUpdatedAt: new Date() };
  if (actor.role === "volunteer" || actor.role === "service_provider") update.availability = "no";
  await users.updateOne({ user_id: actor.user_id }, { $set: update, $unset: { location: "" } });
  return true;
}

export async function findNearbyVolunteers(actor: SessionUser, radiusMeters: number) {
  if (actor.role !== "senior") return null;
  const db = await getMongoDb();
  const senior = await db.collection<{ location?: GeoPoint; locationSharingEnabled?: boolean }>("users").findOne({ user_id: actor.user_id, role: "senior", locationSharingEnabled: true }, { projection: { location: 1 } });
  if (!senior?.location) return { error: "Enable location sharing to search nearby volunteers." as const };
  const approvals = await db.collection<{ helperId: number }>("assistance_approvals").find({ seniorId: actor.user_id, status: "approved", seniorApproved: true }, { projection: { helperId: 1 } }).sort({ updatedAt: -1 }).limit(1000).toArray();
  const eligible: number[] = [];
  for (const item of approvals) if (await isAssistanceEligible(actor.user_id, item.helperId)) eligible.push(item.helperId);
  if (!eligible.length) return { center: senior.location.coordinates, volunteers: [] };
  const volunteers = await db.collection<{ user_id: number; city: string; location: GeoPoint; distanceMeters: number }>("users").aggregate([
    { $geoNear: {
      near: senior.location,
      distanceField: "distanceMeters",
      maxDistance: radiusMeters,
      spherical: true,
      query: { user_id: { $in: eligible }, role: "volunteer", availability: "yes", locationSharingEnabled: true, locationAudience: actor.user_id },
    } },
    { $limit: 50 },
    { $project: { _id: 0, user_id: 1, city: 1, location: 1, distanceMeters: 1 } },
  ]).toArray();
  const volunteerIds = volunteers.map((person) => person.user_id);
  const links = volunteerIds.length ? await db.collection("relationships").find({ status: "active", $or: [
    { userA: actor.user_id, userB: { $in: volunteerIds } },
    { userB: actor.user_id, userA: { $in: volunteerIds } },
  ] }, { projection: { userA: 1, userB: 1 } }).toArray() : [];
  const directlyConnected = new Set(links.map((edge) => edge.userA === actor.user_id ? edge.userB : edge.userA));
  return { center: senior.location.coordinates, volunteers: volunteers.filter((person) => directlyConnected.has(person.user_id)).map((person) => ({ id: person.user_id, city: person.city, latitude: person.location.coordinates[1], longitude: person.location.coordinates[0], distanceMeters: Math.round(person.distanceMeters) })) };
}

export async function getVolunteerEta(actor: SessionUser, volunteerId: number) {
  if (actor.role !== "senior") return { status: 403 as const };
  const db = await getMongoDb();
  const [senior, volunteer] = await Promise.all([
    db.collection<{ location?: GeoPoint; locationSharingEnabled?: boolean }>("users").findOne({ user_id: actor.user_id, locationSharingEnabled: true }, { projection: { location: 1 } }),
    db.collection<{ location?: GeoPoint; locationSharingEnabled?: boolean; locationAudience?: number[] }>("users").findOne({ user_id: volunteerId, role: "volunteer", availability: "yes", locationSharingEnabled: true, locationAudience: actor.user_id }, { projection: { location: 1 } }),
  ]);
  const connected = await db.collection("relationships").findOne({ status: "active", $or: [{ userA: actor.user_id, userB: volunteerId }, { userB: actor.user_id, userA: volunteerId }] }, { projection: { _id: 1 } });
  if (!senior?.location || !volunteer?.location || !connected || !(await isAssistanceEligible(actor.user_id, volunteerId))) return { status: 404 as const };
  const key = process.env.GOOGLE_ROUTES_API_KEY;
  if (!key) return { status: 501 as const };
  const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "routes.duration,routes.distanceMeters" },
    body: JSON.stringify({ origin: { location: { latLng: { latitude: senior.location.coordinates[1], longitude: senior.location.coordinates[0] } } }, destination: { location: { latLng: { latitude: volunteer.location.coordinates[1], longitude: volunteer.location.coordinates[0] } } }, travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE" }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return { status: 502 as const };
  const data = await response.json() as { routes?: { duration?: string; distanceMeters?: number }[] };
  const route = data.routes?.[0];
  if (!route?.duration) return { status: 404 as const };
  return { status: 200 as const, duration: route.duration, distanceMeters: route.distanceMeters ?? null };
}
