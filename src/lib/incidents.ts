import "server-only";

import { getMongoDb, nextSequence } from "./mongodb";
import { isAssistanceEligible } from "./trust";
import type { SessionUser } from "./auth";

type Incident = { sos_id: number; senior_id: number; time: string; location: string; response_count: number; resolved: number; status: "open" | "responding" | "resolved"; responderId?: number; createdAt: Date; updatedAt: Date; history: { actorId: number; action: string; createdAt: Date }[] };

async function notify(userIds: number[], type: string, payload: Record<string, unknown>) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const now = new Date();
  await (await getMongoDb()).collection("notifications").insertMany(ids.map((userId) => ({ userId, type, payload, createdAt: now, readAt: null })));
}

export async function createSosIncident(actor: SessionUser) {
  if (actor.role !== "senior") return null;
  const db = await getMongoDb();
  const latest = await db.collection<Incident>("sos").find({}).sort({ sos_id: -1 }).limit(1).next();
  const sosId = await nextSequence("sos_id", latest?.sos_id ?? 0);
  const now = new Date();
  const incident: Incident = { sos_id: sosId, senior_id: actor.user_id, time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`, location: actor.city, response_count: 0, resolved: 0, status: "open", createdAt: now, updatedAt: now, history: [{ actorId: actor.user_id, action: "created", createdAt: now }] };
  await db.collection<Incident>("sos").insertOne(incident);
  const edges = await db.collection<{ userA: number; userB: number; type: string }>("relationships").find({ status: "active", $or: [{ userA: actor.user_id }, { userB: actor.user_id }] }).toArray();
  const connected = [...new Set(edges.map((edge) => edge.userA === actor.user_id ? edge.userB : edge.userA))];
  const users = await db.collection<{ user_id: number; role: string; availability: string }>("users").find({ user_id: { $in: connected }, emailVerified: true }).toArray();
  const recipients: number[] = [];
  for (const user of users) {
    if (user.role === "family" && edges.some((edge) => edge.type === "family" && (edge.userA === actor.user_id && edge.userB === user.user_id || edge.userB === actor.user_id && edge.userA === user.user_id))) recipients.push(user.user_id);
    if ((user.role === "volunteer" || user.role === "service_provider") && user.availability === "yes" && await isAssistanceEligible(actor.user_id, user.user_id)) recipients.push(user.user_id);
  }
  await notify(recipients, "sos_incident", { sosId: incident.sos_id, seniorId: actor.user_id, city: actor.city });
  return incident;
}

export async function respondToSos(actor: SessionUser, sosId: number) {
  if (actor.role !== "family" && actor.role !== "volunteer" && actor.role !== "service_provider") return false;
  const db = await getMongoDb();
  const incident = await db.collection<Incident>("sos").findOne({ sos_id: sosId, status: "open" });
  if (!incident) return false;
  const edge = await db.collection<{ type: string }>("relationships").findOne({ status: "active", $or: [{ userA: incident.senior_id, userB: actor.user_id }, { userB: incident.senior_id, userA: actor.user_id }] });
  const helper = actor.role === "volunteer" || actor.role === "service_provider" ? await db.collection("users").findOne({ user_id: actor.user_id, availability: "yes" }, { projection: { _id: 1 } }) : true;
  const eligible = actor.role === "volunteer" || actor.role === "service_provider" ? await isAssistanceEligible(incident.senior_id, actor.user_id) : true;
  if (!edge || actor.role === "family" && edge.type !== "family" || (actor.role === "volunteer" || actor.role === "service_provider") && (!helper || !eligible)) return false;
  const now = new Date();
  const result = await db.collection<Incident>("sos").updateOne({ sos_id: sosId, status: "open" }, { $set: { status: "responding", responderId: actor.user_id, response_count: 1, updatedAt: now }, $push: { history: { actorId: actor.user_id, action: "responded", createdAt: now } } });
  if (!result.modifiedCount) return false;
  await notify([incident.senior_id], "sos_response", { sosId, responderId: actor.user_id });
  return true;
}

export async function resolveSos(actor: SessionUser, sosId: number) {
  const db = await getMongoDb();
  const incident = await db.collection<Incident>("sos").findOne({ sos_id: sosId, status: { $in: ["open", "responding"] } });
  if (!incident) return false;
  const allowed = actor.user_id === incident.senior_id || actor.user_id === incident.responderId;
  if (!allowed) return false;
  const now = new Date();
  const result = await db.collection<Incident>("sos").updateOne({ sos_id: sosId, status: incident.status, ...(incident.responderId ? { responderId: incident.responderId } : {}) }, { $set: { status: "resolved", resolved: 1, updatedAt: now }, $push: { history: { actorId: actor.user_id, action: "resolved", createdAt: now } } });
  if (!result.modifiedCount) return false;
  await notify([incident.senior_id, ...(incident.responderId ? [incident.responderId] : [])].filter((id) => id !== actor.user_id), "sos_resolved", { sosId });
  return true;
}

export async function listSosIncidents(actor: SessionUser) {
  const db = await getMongoDb();
  if (actor.role === "senior") {
    const own = await db.collection<Incident>("sos").find({ senior_id: actor.user_id }).sort({ sos_id: -1 }).limit(50).toArray();
    return own.map(publicIncident);
  }
  const edges = await db.collection<{ userA: number; userB: number; type: string }>("relationships").find({ status: "active", $or: [{ userA: actor.user_id }, { userB: actor.user_id }] }).toArray();
  const seniorIds = edges.filter((edge) => actor.role !== "family" || edge.type === "family").map((edge) => edge.userA === actor.user_id ? edge.userB : edge.userA);
  const incidents = await db.collection<Incident>("sos").find({ senior_id: { $in: seniorIds }, status: { $in: ["open", "responding"] } }).sort({ sos_id: -1 }).limit(50).toArray();
  if (actor.role !== "volunteer") return incidents.map(publicIncident);
  const visible: Incident[] = [];
  for (const incident of incidents) if (incident.responderId === actor.user_id || await isAssistanceEligible(incident.senior_id, actor.user_id)) visible.push(incident);
  return visible.map(publicIncident);
}

function publicIncident(item: Incident) {
  return { id: item.sos_id, seniorId: item.senior_id, city: item.location, status: item.status ?? (item.resolved ? "resolved" : "open"), responderId: item.responderId ?? null, responseCount: item.response_count, createdAt: item.createdAt, history: item.history ?? [] };
}
