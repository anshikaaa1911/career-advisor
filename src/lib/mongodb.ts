import { MongoClient, ServerApiVersion } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME ?? "grownet";

let connectionPromise: Promise<MongoClient> | null = null;

export function isMongoConfigured() {
  return Boolean(uri);
}

export async function getMongoDb() {
  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  if (!connectionPromise) {
    const client = new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    });
    connectionPromise = client.connect().then(async (connected) => {
      const db = connected.db(dbName);
      await Promise.all([
        db.collection("users").createIndex({ user_id: 1 }, { unique: true }),
        db.collection("users").createIndex({ email: 1 }, { unique: true, sparse: true }),
        db.collection("users").createIndex({ location: "2dsphere" }, { sparse: true }),
        db.collection("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection("relationships").createIndex({ userA: 1, userB: 1 }, { unique: true }),
        db.collection("relationships").createIndex({ userA: 1, status: 1 }),
        db.collection("relationships").createIndex({ userB: 1, status: 1 }),
        db.collection("assistance_approvals").createIndex({ seniorId: 1, helperId: 1 }, { unique: true }),
        db.collection("approval_events").createIndex({ approvalId: 1, createdAt: -1 }),
        db.collection("notifications").createIndex({ userId: 1, createdAt: -1 }),
        db.collection("agent_sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection("agent_confirmations").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection("agent_confirmations").createIndex({ userId: 1, status: 1 }),
        db.collection("help_requests").createIndex({ seniorId: 1, status: 1, createdAt: -1 }),
        db.collection("help_requests").createIndex({ helperId: 1, status: 1, createdAt: -1 }),
        db.collection("sos").createIndex({ status: 1, sos_id: -1 }),
        db.collection("sos").createIndex({ sos_id: 1 }, { unique: true }),
      ]);
      await db.collection("sos").updateMany({ status: { $exists: false } }, [{ $set: {
        status: { $cond: [{ $eq: ["$resolved", 1] }, "resolved", "open"] },
        createdAt: { $ifNull: ["$createdAt", "$$NOW"] },
        updatedAt: { $ifNull: ["$updatedAt", "$$NOW"] },
        history: { $ifNull: ["$history", []] },
      } }]);
      return connected;
    }).catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  const client = await connectionPromise;
  return client.db(dbName);
}

export async function nextSequence(name: string, floor = 0) {
  const collection = (await getMongoDb()).collection<{ _id: string; value: number }>("sequences");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await collection.findOneAndUpdate(
        { _id: name },
        { $max: { value: floor }, $inc: { value: 1 } },
        { upsert: attempt === 0, returnDocument: "after" },
      );
      if (result?.value) return result.value;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  throw new Error(`Could not allocate sequence: ${name}`);
}
