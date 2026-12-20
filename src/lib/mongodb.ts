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
        db.collection("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        db.collection("relationships").createIndex({ userA: 1, userB: 1 }, { unique: true }),
        db.collection("relationships").createIndex({ userA: 1, status: 1 }),
        db.collection("relationships").createIndex({ userB: 1, status: 1 }),
        db.collection("assistance_approvals").createIndex({ seniorId: 1, helperId: 1 }, { unique: true }),
        db.collection("approval_events").createIndex({ approvalId: 1, createdAt: -1 }),
      ]);
      return connected;
    }).catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  const client = await connectionPromise;
  return client.db(dbName);
}
