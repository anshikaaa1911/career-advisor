import "server-only";

import { ObjectId, type Filter } from "mongodb";
import { z } from "zod";
import { getMongoDb } from "./mongodb";
import type { SessionUser } from "./auth";
import type { UserRole } from "./database";
import { assistanceEligible, sharedNeighbours } from "./trustRules";

export const relationshipInput = z.object({ email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()), type: z.enum(["family", "friend", "community"]) });
export const relationshipActionInput = z.object({ relationshipId: z.string().regex(/^[a-f\d]{24}$/i), action: z.enum(["accept", "reject", "revoke", "block", "visibility"]), mutualVisibility: z.boolean().optional() });
export const mutualQueryInput = z.object({ userId: z.coerce.number().int().positive() });
export const approvalCreateInput = z.object({ seniorEmail: z.string().trim().email().max(254).transform((value) => value.toLowerCase()) });
export const approvalActionInput = z.object({ approvalId: z.string().regex(/^[a-f\d]{24}$/i), action: z.enum(["approve", "reject", "revoke"]) });

type Relationship = {
  _id: ObjectId;
  userA: number;
  userB: number;
  initiatedBy: number;
  type: "family" | "friend" | "community";
  status: "pending" | "active" | "rejected" | "revoked" | "blocked";
  visibleToA: boolean;
  visibleToB: boolean;
  createdAt: Date;
  updatedAt: Date;
  history?: { actorId: number; action: string; createdAt: Date }[];
};

export async function createRelationshipRequest(actor: SessionUser, email: string, type: Relationship["type"]) {
  const db = await getMongoDb();
  const target = await db.collection<{ user_id: number; email: string; role: UserRole; emailVerified?: boolean }>("users").findOne({ email, emailVerified: true }, { projection: { user_id: 1, role: 1 } });
  if (!target || target.user_id === actor.user_id) return { created: false };
  if (type === "family" && !((actor.role === "senior" && target.role === "family") || (actor.role === "family" && target.role === "senior"))) return { created: false };
  const userA = Math.min(actor.user_id, target.user_id);
  const userB = Math.max(actor.user_id, target.user_id);
  const existing = await db.collection<Relationship>("relationships").findOne({ userA, userB });
  if (existing?.status === "active" || existing?.status === "pending") return { created: false };
  const now = new Date();
  try {
    await db.collection<Relationship>("relationships").updateOne(
      { userA, userB, status: { $in: ["rejected", "revoked"] } },
      { $set: { initiatedBy: actor.user_id, type, status: "pending", visibleToA: false, visibleToB: false, updatedAt: now }, $push: { history: { actorId: actor.user_id, action: "requested", createdAt: now } } },
    );
    const after = await db.collection<Relationship>("relationships").findOne({ userA, userB });
    if (after?.status === "pending" && after.initiatedBy === actor.user_id) return { created: true, relationshipId: String(after._id) };
    if (existing) return { created: false };
    const inserted = await db.collection<Omit<Relationship, "_id">>("relationships").insertOne({ userA, userB, initiatedBy: actor.user_id, type, status: "pending", visibleToA: false, visibleToB: false, createdAt: now, updatedAt: now, history: [{ actorId: actor.user_id, action: "requested", createdAt: now }] });
    return { created: true, relationshipId: String(inserted.insertedId) };
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return { created: false };
    throw error;
  }
}

export async function updateRelationship(actor: SessionUser, id: string, action: "accept" | "reject" | "revoke" | "block" | "visibility", visibility?: boolean) {
  const db = await getMongoDb();
  const relationship = await db.collection<Relationship>("relationships").findOne({ _id: new ObjectId(id), $or: [{ userA: actor.user_id }, { userB: actor.user_id }] });
  if (!relationship) return false;
  const isTarget = relationship.initiatedBy !== actor.user_id;
  const isMember = relationship.userA === actor.user_id || relationship.userB === actor.user_id;
  if (action === "accept" && (!isTarget || relationship.status !== "pending")) return false;
  if (action === "reject" && (!isTarget || relationship.status !== "pending")) return false;
  if (action === "revoke" && (!isMember || relationship.status !== "active")) return false;
  if (action === "block" && !isMember) return false;
  if (action === "visibility" && (!isMember || relationship.status !== "active" || typeof visibility !== "boolean")) return false;
  if (action === "visibility") {
    const field = actor.user_id === relationship.userA ? "visibleToA" : "visibleToB";
    const updated = await db.collection<Relationship>("relationships").updateOne({ _id: relationship._id, status: "active", [field]: { $ne: visibility } }, { $set: { [field]: visibility, updatedAt: new Date() }, $push: { history: { actorId: actor.user_id, action: visibility ? "visibility-enabled" : "visibility-disabled", createdAt: new Date() } } });
    return updated.modifiedCount === 1;
  }
  const status = action === "accept" ? "active" : action === "reject" ? "rejected" : action === "revoke" ? "revoked" : "blocked";
  const update: Record<string, unknown> = { status, updatedAt: new Date() };
  if (action === "accept") update[actor.user_id === relationship.userA ? "visibleToA" : "visibleToB"] = visibility === true;
  if (action === "revoke" || action === "block" || action === "reject") { update.visibleToA = false; update.visibleToB = false; }
  const now = new Date();
  const result = await db.collection<Relationship>("relationships").updateOne({ _id: relationship._id, status: relationship.status, updatedAt: relationship.updatedAt }, { $set: update, $push: { history: { actorId: actor.user_id, action, createdAt: now } } });
  return result.modifiedCount === 1;
}

export async function listRelationships(actor: SessionUser) {
  const db = await getMongoDb();
  const relationships = await db.collection<Relationship>("relationships").find({ $or: [{ userA: actor.user_id }, { userB: actor.user_id }] }).sort({ updatedAt: -1 }).limit(100).toArray();
  return Promise.all(relationships.map(async (edge) => {
    const otherId = edge.userA === actor.user_id ? edge.userB : edge.userA;
    const other = await db.collection<{ user_id: number; role: UserRole; city: string }>("users").findOne({ user_id: otherId }, { projection: { user_id: 1, role: 1, city: 1 } });
    return { id: String(edge._id), status: edge.status, type: edge.type, initiatedByMe: edge.initiatedBy === actor.user_id, visibleToMe: edge.userA === actor.user_id ? edge.visibleToA : edge.visibleToB, history: edge.history ?? [], person: other ? { id: other.user_id, role: other.role, city: other.city } : null };
  }));
}

export async function getMutualConnections(actor: SessionUser, otherId: number) {
  if (otherId === actor.user_id) return null;
  const db = await getMongoDb();
  const pair = await db.collection<Relationship>("relationships").findOne({ $or: [{ userA: actor.user_id, userB: otherId }, { userA: otherId, userB: actor.user_id }], status: "active" });
  if (!pair) return null;
  const [a, b] = await Promise.all([
    db.collection<Relationship>("relationships").find({ status: "active", $or: [{ userA: actor.user_id }, { userB: actor.user_id }] }).toArray(),
    db.collection<Relationship>("relationships").find({ status: "active", $or: [{ userA: otherId }, { userB: otherId }] }).toArray(),
  ]);
  const neighbours = (edges: Relationship[], id: number) => edges.map((edge) => edge.userA === id ? edge.userB : edge.userA);
  const mutualIds = sharedNeighbours(neighbours(a, actor.user_id), neighbours(b, otherId)).filter((id) => id !== actor.user_id && id !== otherId);
  if (!mutualIds.length) return { count: 0, people: [] };
  const visibilityEdges = await db.collection<Relationship>("relationships").find({ status: "active", $or: mutualIds.flatMap((id) => [{ userA: id, userB: actor.user_id }, { userA: actor.user_id, userB: id }, { userA: id, userB: otherId }, { userA: otherId, userB: id }]) }).toArray();
  const visibleIds = mutualIds.filter((id) => {
    const viewerEdges = visibilityEdges.filter((edge) => edge.userA === actor.user_id && edge.userB === id || edge.userB === actor.user_id && edge.userA === id);
    const targetEdges = visibilityEdges.filter((edge) => edge.userA === otherId && edge.userB === id || edge.userB === otherId && edge.userA === id);
    return viewerEdges.some((edge) => actor.user_id === edge.userA ? edge.visibleToA : edge.visibleToB) && targetEdges.some((edge) => otherId === edge.userA ? edge.visibleToA : edge.visibleToB);
  });
  const people = await db.collection<{ user_id: number; role: UserRole; city: string }>("users").find({ user_id: { $in: visibleIds } }, { projection: { user_id: 1, role: 1, city: 1 } }).toArray();
  return { count: mutualIds.length, people: people.map((person) => {
    const own = visibilityEdges.find((edge) => (edge.userA === actor.user_id && edge.userB === person.user_id) || (edge.userB === actor.user_id && edge.userA === person.user_id));
    const other = visibilityEdges.find((edge) => (edge.userA === otherId && edge.userB === person.user_id) || (edge.userB === otherId && edge.userA === person.user_id));
    return { id: person.user_id, role: person.role, city: person.city, connectionFromYou: own?.type, connectionToOther: other?.type };
  }) };
}

type Approval = { _id: ObjectId; seniorId: number; helperId: number; status: "pending" | "approved" | "rejected" | "revoked" | "suspended"; seniorApproved: boolean; familyRequired: boolean; familyApprovedBy?: number; createdAt: Date; updatedAt: Date; history?: { actorId: number; action: string; status: string; createdAt: Date }[] };

export async function requestAssistanceApproval(actor: SessionUser, seniorEmail: string) {
  if (actor.role !== "volunteer" && actor.role !== "service_provider" && actor.role !== "family") return false;
  const db = await getMongoDb();
  const senior = await db.collection<{ user_id: number; role: UserRole }>("users").findOne({ email: seniorEmail, role: "senior", emailVerified: true });
  if (!senior) return false;
  const seniorId = senior.user_id;
  if (actor.user_id === seniorId) return false;
  const familyRequired = await db.collection<Relationship>("relationships").countDocuments({ status: "active", type: "family", $or: [{ userA: seniorId }, { userB: seniorId }] }) > 0;
  const now = new Date();
  const existing = await db.collection<Approval>("assistance_approvals").findOne({ seniorId, helperId: actor.user_id });
  if (existing?.status === "pending") return false;
  if (existing?.status === "approved" && await isAssistanceEligible(seniorId, actor.user_id)) return false;
  if (existing) {
    const updated = await db.collection<Approval>("assistance_approvals").updateOne(
      { _id: existing._id, status: existing.status, seniorApproved: existing.seniorApproved },
      { $set: { status: "pending", seniorApproved: false, familyRequired, updatedAt: now }, $unset: { familyApprovedBy: "" }, $push: { history: { actorId: actor.user_id, action: "requested", status: "pending", createdAt: now } } },
    );
    return updated.modifiedCount === 1;
  }
  try {
    await db.collection<Omit<Approval, "_id">>("assistance_approvals").insertOne({ seniorId, helperId: actor.user_id, status: "pending", seniorApproved: false, familyRequired, createdAt: now, updatedAt: now, history: [{ actorId: actor.user_id, action: "requested", status: "pending", createdAt: now }] });
    return true;
  } catch (error) { if ((error as { code?: number }).code === 11000) return false; throw error; }
}

export async function decideAssistanceApproval(actor: SessionUser, id: string, action: "approve" | "reject" | "revoke") {
  const db = await getMongoDb();
  const approval = await db.collection<Approval>("assistance_approvals").findOne({ _id: new ObjectId(id) });
  if (!approval) return false;
  const familyLinked = await db.collection<Relationship>("relationships").findOne({ status: "active", type: "family", $or: [{ userA: approval.seniorId, userB: actor.user_id }, { userB: approval.seniorId, userA: actor.user_id }] });
  const priorFamilyLinked = approval.familyApprovedBy ? await db.collection<Relationship>("relationships").findOne({ status: "active", type: "family", $or: [{ userA: approval.seniorId, userB: approval.familyApprovedBy }, { userB: approval.seniorId, userA: approval.familyApprovedBy }] }) : null;
  const familyRequiredNow = await db.collection<Relationship>("relationships").countDocuments({ status: "active", type: "family", $or: [{ userA: approval.seniorId }, { userB: approval.seniorId }] }) > 0;
  const isSenior = actor.user_id === approval.seniorId && actor.role === "senior";
  const isFamily = actor.role === "family" && Boolean(familyLinked);
  if (action === "revoke" && !isSenior) return false;
  if (action !== "revoke" && !isSenior && !isFamily) return false;
  if (approval.status === "revoked" || approval.status === "suspended" || approval.status === "rejected") return false;
  if ((action === "approve" || action === "reject") && approval.status !== "pending") return false;
  if (action === "revoke" && approval.status !== "pending" && approval.status !== "approved") return false;
  const now = new Date();
  const update: Record<string, unknown> = { updatedAt: now };
  if (action === "revoke") update.status = "revoked";
  else if (action === "reject") update.status = "rejected";
  else if (isSenior) update.seniorApproved = true;
  else update.familyApprovedBy = actor.user_id;
  const seniorApproved = action === "approve" && isSenior || approval.seniorApproved;
  const familyApproved = action === "approve" && isFamily || Boolean(approval.familyApprovedBy && priorFamilyLinked);
  if (action === "approve") {
    update.familyRequired = familyRequiredNow;
    update.status = assistanceEligible(seniorApproved, familyRequiredNow, familyApproved) ? "approved" : "pending";
  }
  const filter: Filter<Approval> = { _id: approval._id, status: approval.status, seniorApproved: approval.seniorApproved };
  if (approval.familyApprovedBy === undefined) filter.familyApprovedBy = { $exists: false };
  else filter.familyApprovedBy = approval.familyApprovedBy;
  const resultingStatus = typeof update.status === "string" ? update.status : approval.status;
  const updated = await db.collection<Approval>("assistance_approvals").updateOne(filter, { $set: update, $push: { history: { actorId: actor.user_id, action, status: resultingStatus, createdAt: now } } });
  if (!updated.modifiedCount) return false;
  return true;
}

export async function listApprovals(actor: SessionUser) {
  const db = await getMongoDb();
  const related = await db.collection<Relationship>("relationships").find({ status: "active", type: "family", $or: [{ userA: actor.user_id }, { userB: actor.user_id }] }).toArray();
  const familySeniorIds = related.map((edge) => edge.userA === actor.user_id ? edge.userB : edge.userA);
  const query = actor.role === "senior" ? { seniorId: actor.user_id } : actor.role === "family" ? { seniorId: { $in: familySeniorIds } } : { helperId: actor.user_id };
  const items = await db.collection<Approval & { history?: { actorId: number; action: string; status: string; createdAt: Date }[] }>("assistance_approvals").find(query).sort({ updatedAt: -1 }).limit(100).toArray();
  return Promise.all(items.map(async ({ _id, seniorId, helperId, status, seniorApproved, familyApprovedBy, updatedAt, history }) => {
    const activeFamilies = await db.collection<Relationship>("relationships").countDocuments({ status: "active", type: "family", $or: [{ userA: seniorId }, { userB: seniorId }] });
    const familyApprovalValid = !activeFamilies || Boolean(familyApprovedBy && await db.collection<Relationship>("relationships").findOne({ status: "active", type: "family", $or: [{ userA: seniorId, userB: familyApprovedBy }, { userB: seniorId, userA: familyApprovedBy }] }));
    return { id: String(_id), seniorId, helperId, status, eligible: status === "approved" && seniorApproved && familyApprovalValid, seniorApproved, familyRequired: activeFamilies > 0, familyApproved: Boolean(familyApprovedBy && familyApprovalValid), updatedAt, history: history ?? [] };
  }));
}

export async function isAssistanceEligible(seniorId: number, helperId: number) {
  const db = await getMongoDb();
  const approval = await db.collection<Approval>("assistance_approvals").findOne({ seniorId, helperId, status: "approved", seniorApproved: true });
  if (!approval) return false;
  const activeFamilies = await db.collection<Relationship>("relationships").countDocuments({ status: "active", type: "family", $or: [{ userA: seniorId }, { userB: seniorId }] });
  if (!activeFamilies) return true;
  if (!approval.familyApprovedBy) return false;
  return Boolean(await db.collection<Relationship>("relationships").findOne({ status: "active", type: "family", $or: [{ userA: seniorId, userB: approval.familyApprovedBy }, { userB: seniorId, userA: approval.familyApprovedBy }] }));
}
