import "server-only";

import { ObjectId, type Filter } from "mongodb";
import { z } from "zod";
import { getMongoDb } from "./mongodb";
import { isAssistanceEligible } from "./trust";
import type { SessionUser } from "./auth";
import { nextHelpStatus } from "./assistanceRules";

export const helpRequestSchema = z.object({ type: z.enum(["daily", "grocery", "mobility", "medical", "other"]), details: z.string().trim().min(5).max(500) });
export const helpActionSchema = z.object({ action: z.enum(["accept", "start", "complete", "cancel"]) });
export const helpFeedbackSchema = z.object({ rating: z.number().int().min(1).max(5), appreciation: z.string().trim().max(240).default("") });

type HelpRequest = { _id: ObjectId; seniorId: number; helperId?: number; type: string; details: string; city: string; status: "open" | "assigned" | "in_progress" | "completed" | "cancelled"; createdAt: Date; updatedAt: Date; history: { actorId: number; action: string; status: string; createdAt: Date }[]; feedback?: { rating: number; appreciation: string; createdAt: Date } };

export async function createHelpRequest(actor: SessionUser, type: string, details: string) {
  if (actor.role !== "senior") return null;
  const db = await getMongoDb();
  const now = new Date();
  const result = await db.collection<Omit<HelpRequest, "_id">>("help_requests").insertOne({ seniorId: actor.user_id, type, details, city: actor.city, status: "open", createdAt: now, updatedAt: now, history: [{ actorId: actor.user_id, action: "created", status: "open", createdAt: now }] });
  const relationships = await db.collection<{ userA: number; userB: number; type: string }>("relationships").find({ status: "active", $or: [{ userA: actor.user_id }, { userB: actor.user_id }] }, { projection: { userA: 1, userB: 1, type: 1 } }).toArray();
  const ids = relationships.map((edge) => edge.userA === actor.user_id ? edge.userB : edge.userA);
  const users = await db.collection<{ user_id: number; role: string; availability: string }>("users").find({ user_id: { $in: ids }, emailVerified: true }, { projection: { user_id: 1, role: 1, availability: 1 } }).toArray();
  const recipients: number[] = [];
  for (const user of users) {
    if ((user.role === "volunteer" || user.role === "service_provider") && user.availability === "yes" && await isAssistanceEligible(actor.user_id, user.user_id)) recipients.push(user.user_id);
    if (user.role === "family" && relationships.some((edge) => edge.type === "family" && (edge.userA === actor.user_id && edge.userB === user.user_id || edge.userB === actor.user_id && edge.userA === user.user_id))) recipients.push(user.user_id);
  }
  await notify(recipients, "help_request", { requestId: String(result.insertedId), type, seniorId: actor.user_id });
  return { id: String(result.insertedId), status: "open" };
}

async function notify(userIds: number[], type: string, payload: Record<string, unknown>) {
  const unique = [...new Set(userIds)];
  if (!unique.length) return;
  const now = new Date();
  await (await getMongoDb()).collection("notifications").insertMany(unique.map((userId) => ({ userId, type, payload, createdAt: now, readAt: null })));
}

export async function listHelpRequests(actor: SessionUser) {
  const db = await getMongoDb();
  let items: HelpRequest[];
  if (actor.role === "senior") {
    items = await db.collection<HelpRequest>("help_requests").find({ seniorId: actor.user_id }).sort({ createdAt: -1 }).limit(100).toArray();
  } else {
    const edges = await db.collection<{ userA: number; userB: number }>("relationships").find({ status: "active", $or: [{ userA: actor.user_id }, { userB: actor.user_id }] }).toArray();
    const seniors = edges.map((edge) => edge.userA === actor.user_id ? edge.userB : edge.userA);
    const query: Filter<HelpRequest> = actor.role === "volunteer" || actor.role === "service_provider" || actor.role === "family"
      ? { seniorId: { $in: seniors }, $or: [{ status: "open" }, { helperId: actor.user_id }] }
      : { helperId: actor.user_id };
    items = await db.collection<HelpRequest>("help_requests").find(query).sort({ createdAt: -1 }).limit(100).toArray();
    const visible: HelpRequest[] = [];
    for (const item of items) if (item.helperId === actor.user_id || await isAssistanceEligible(item.seniorId, actor.user_id)) visible.push(item);
    items = visible;
  }
  return items.map((item) => ({ id: String(item._id), seniorId: item.seniorId, helperId: item.helperId ?? null, type: item.type, details: item.details, city: item.city, status: item.status, createdAt: item.createdAt, history: item.history, feedback: item.feedback ?? null }));
}

export async function submitHelpFeedback(actor: SessionUser, requestId: string, input: z.infer<typeof helpFeedbackSchema>) {
  if (actor.role !== "senior" || !ObjectId.isValid(requestId)) return false;
  const now = new Date();
  const result = await (await getMongoDb()).collection<HelpRequest>("help_requests").updateOne(
    { _id: new ObjectId(requestId), seniorId: actor.user_id, status: "completed", feedback: { $exists: false }, helperId: { $exists: true } },
    { $set: { feedback: { ...input, createdAt: now }, updatedAt: now } },
  );
  return result.modifiedCount === 1;
}

export async function updateHelpRequest(actor: SessionUser, requestId: string, action: "accept" | "start" | "complete" | "cancel") {
  const db = await getMongoDb();
  const requests = db.collection<HelpRequest>("help_requests");
  const id = new ObjectId(requestId);
  const request = await requests.findOne({ _id: id });
  if (!request) return false;
  if (action === "accept") {
    if ((actor.role !== "volunteer" && actor.role !== "service_provider" && actor.role !== "family") || request.seniorId === actor.user_id) return false;
    const linked = await db.collection("relationships").findOne({ status: "active", $or: [{ userA: request.seniorId, userB: actor.user_id }, { userB: request.seniorId, userA: actor.user_id }] }, { projection: { _id: 1 } });
    if (!linked || !await isAssistanceEligible(request.seniorId, actor.user_id)) return false;
    if (actor.role === "volunteer" || actor.role === "service_provider") {
      const helper = await db.collection("users").findOne({ user_id: actor.user_id, availability: "yes" }, { projection: { _id: 1 } });
      if (!helper) return false;
    }
    const now = new Date();
    const updated = await requests.updateOne({ _id: id, status: "open" }, { $set: { status: "assigned", helperId: actor.user_id, updatedAt: now }, $push: { history: { actorId: actor.user_id, action, status: "assigned", createdAt: now } } });
    if (!updated.modifiedCount) return false;
    await notify([request.seniorId], "help_accepted", { requestId, helperId: actor.user_id });
    return true;
  }
  const isSenior = actor.role === "senior" && actor.user_id === request.seniorId;
  const isAssignedHelper = actor.user_id === request.helperId;
  const status = nextHelpStatus(request.status, action, isSenior, isAssignedHelper);
  if (!status) return false;
  const expected = request.status;
  const now = new Date();
  const updated = await requests.updateOne({ _id: id, status: expected, ...(isSenior && action === "complete" ? { helperId: request.helperId } : {}) }, { $set: { status, updatedAt: now }, $push: { history: { actorId: actor.user_id, action, status, createdAt: now } } });
  if (!updated.modifiedCount) return false;
  const recipient = action === "cancel" ? request.helperId : request.seniorId;
  if (recipient && recipient !== actor.user_id) await notify([recipient], `help_${action}`, { requestId, actorId: actor.user_id });
  return true;
}

export async function listNotifications(actor: SessionUser) {
  const items = await (await getMongoDb()).collection("notifications").find({ userId: actor.user_id }).sort({ createdAt: -1 }).limit(50).toArray();
  return items.map((item) => ({ id: String(item._id), type: item.type, payload: item.payload, createdAt: item.createdAt, read: Boolean(item.readAt) }));
}

export async function markNotificationRead(actor: SessionUser, id: string) {
  const result = await (await getMongoDb()).collection("notifications").updateOne({ _id: new ObjectId(id), userId: actor.user_id, readAt: null }, { $set: { readAt: new Date() } });
  return result.modifiedCount === 1;
}
