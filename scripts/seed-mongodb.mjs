import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MongoClient, ServerApiVersion } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME ?? "grownet";

if (!uri) {
  console.error("MONGODB_URI is required. Add it to .env.local or set it before running this script.");
  process.exit(1);
}

const databasePath = join(process.cwd(), "data", "grownet-db.json");
const seedData = JSON.parse(readFileSync(databasePath, "utf8"));

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

try {
  await client.connect();
  const db = client.db(dbName);

  await Promise.all([
    db.collection("users").deleteMany({}),
    db.collection("contacts").deleteMany({}),
    db.collection("interactions").deleteMany({}),
    db.collection("feedback").deleteMany({}),
    db.collection("sos").deleteMany({}),
    db.collection("metadata").deleteMany({}),
  ]);

  await Promise.all([
    db.collection("users").insertMany(seedData.users),
    db.collection("contacts").insertMany(seedData.contacts),
    db.collection("interactions").insertMany(seedData.interactions),
    db.collection("feedback").insertMany(seedData.feedback),
    db.collection("sos").insertMany(seedData.sos),
    db.collection("metadata").insertOne({
      key: "dataset",
      generatedAt: seedData.generatedAt,
    }),
  ]);

  await Promise.all([
    db.collection("users").createIndex({ user_id: 1 }, { unique: true }),
    db.collection("users").createIndex({ role: 1, city: 1 }),
    db.collection("contacts").createIndex({ user_id: 1 }),
    db.collection("interactions").createIndex({ senior_id: 1, volunteer_id: 1 }),
    db.collection("feedback").createIndex({ interaction_id: 1 }),
    db.collection("sos").createIndex({ senior_id: 1, sos_id: -1 }),
  ]);

  console.log(`Seeded MongoDB database "${dbName}"`);
  console.log(`Users: ${seedData.users.length}`);
  console.log(`Contacts: ${seedData.contacts.length}`);
  console.log(`Interactions: ${seedData.interactions.length}`);
  console.log(`Feedback: ${seedData.feedback.length}`);
  console.log(`SOS alerts: ${seedData.sos.length}`);
} finally {
  await client.close();
}
