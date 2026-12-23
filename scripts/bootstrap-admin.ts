import { MongoClient } from "mongodb";
import { hashPassword } from "../src/lib/password";

const uri = process.env.MONGODB_URI;
const email = process.env.GROWNET_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.GROWNET_ADMIN_PASSWORD;
if (!uri || !email || !password || password.length < 12) {
  throw new Error("Set MONGODB_URI, GROWNET_ADMIN_EMAIL, and a GROWNET_ADMIN_PASSWORD of at least 12 characters.");
}

const client = new MongoClient(uri);
try {
  await client.connect();
  const db = client.db(process.env.MONGODB_DB_NAME ?? "grownet");
  const users = db.collection("users");
  if (await users.findOne({ email }, { projection: { _id: 1 } })) {
    throw new Error("An account already uses GROWNET_ADMIN_EMAIL; no changes were made.");
  }
  const latest = await users.find({}).sort({ user_id: -1 }).limit(1).next();
  const sequences = db.collection<{ _id: string; value: number }>("sequences");
  const seq = await sequences.findOneAndUpdate(
    { _id: "user_id" },
    { $max: { value: latest?.user_id ?? 0 }, $inc: { value: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  if (!seq) throw new Error("Could not allocate an administrator ID.");
  await users.insertOne({
    user_id: seq.value,
    email,
    passwordHash: await hashPassword(password),
    role: "admin",
    age: 18,
    city: "",
    latitude: 0,
    longitude: 0,
    availability: "NA",
    emailVerified: true,
    authVersion: 0,
    createdAt: new Date(),
  });
  process.stdout.write("Administrator account created. Sign in with the supplied credentials.\n");
} finally {
  await client.close();
}
