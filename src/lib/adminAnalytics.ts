import "server-only";
import { getMongoDb } from "./mongodb";

export async function getAdminAnalytics() {
  const db = await getMongoDb();
  const users = db.collection("users");
  const requests = db.collection<{ status: string; city?: string; createdAt?: Date; history?: { status: string; createdAt: Date }[] }>("help_requests");
  const incidents = db.collection<{ status?: string; resolved?: number }>("sos");
  const [seniorCount, familyCount, volunteerCount, providerCount, availableVolunteers,
    requestStatus, requestCities, sosStatus, totalSos, resolvedSos] = await Promise.all([
    users.countDocuments({ role: "senior" }),
    users.countDocuments({ role: "family" }),
    users.countDocuments({ role: "volunteer" }),
    users.countDocuments({ role: "service_provider" }),
    users.countDocuments({ role: { $in: ["volunteer", "service_provider"] }, availability: "yes", emailVerified: true }),
    requests.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    requests.aggregate<{ _id: string; count: number }>([{ $group: { _id: { $ifNull: ["$city", "Unspecified"] }, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }, { $limit: 10 }]).toArray(),
    incidents.aggregate<{ _id: string; count: number }>([{ $group: { _id: { $ifNull: ["$status", { $cond: [{ $eq: ["$resolved", 1] }, "resolved", "open"] }] }, count: { $sum: 1 } } }]).toArray(),
    incidents.countDocuments({}),
    incidents.countDocuments({ $or: [{ status: "resolved" }, { resolved: 1 }] }),
  ]);
  return {
    generatedAt: new Date().toISOString(),
    members: { seniors: seniorCount, family: familyCount, volunteers: volunteerCount, serviceProviders: providerCount, availableHelpers: availableVolunteers },
    requests: Object.fromEntries(requestStatus.map((item) => [item._id, item.count])),
    demandByCity: requestCities.map((item) => ({ city: String(item._id), requests: item.count })),
    sos: { total: totalSos, resolved: resolvedSos, byStatus: Object.fromEntries(sosStatus.map((item) => [item._id, item.count])) },
    note: "Operational aggregates only. No member-level records are returned; counts do not represent coverage or emergency response guarantees.",
  };
}
