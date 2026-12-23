import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { WithId } from "mongodb";
import { getMongoDb, isMongoConfigured } from "./mongodb";

export type UserRole = "senior" | "family" | "volunteer" | "service_provider" | "admin";

export type User = {
  user_id: number;
  role: UserRole;
  age: number;
  city: string;
  latitude: number;
  longitude: number;
  availability: string;
};

type Contact = {
  user_id: number;
  contact_user_id: number;
  contact_frequency: number;
};

type Interaction = {
  interaction_id: number;
  senior_id: number;
  volunteer_id: number;
  request_time: string;
  response_time: string;
  completed: number;
  help_type: string;
};

type Feedback = {
  interaction_id: number;
  rating: number;
  family_approval: number;
  bonus_given: number;
  complaints: number;
};

type SosAlert = {
  sos_id: number;
  senior_id: number;
  time: string;
  location: string;
  response_count: number;
  resolved: number;
};

type GrownetDatabase = {
  generatedAt: string;
  users: User[];
  contacts: Contact[];
  interactions: Interaction[];
  feedback: Feedback[];
  sos: SosAlert[];
  community?: { openRequests: number; completedRequests: number; cancelledRequests: number };
};

const dbPath = join(process.cwd(), "data", "grownet-db.json");

function withoutMongoId<T>(document: WithId<T>): T {
  const { _id: _id, ...rest } = document;
  void _id;
  return rest as T;
}

function readDatabase(): GrownetDatabase {
  return JSON.parse(readFileSync(dbPath, "utf8")) as GrownetDatabase;
}

function writeDatabase(database: GrownetDatabase) {
  writeFileSync(dbPath, JSON.stringify(database, null, 2), "utf8");
}

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function toPublicUser(user: User) {
  return {
    id: user.user_id,
    label: `${titleCase(user.role)} ${user.user_id} - ${user.city}`,
    role: titleCase(user.role),
    city: user.city,
    age: user.age,
  };
}

async function readMongoDatabase(): Promise<GrownetDatabase> {
  const db = await getMongoDb();
  const [users, contacts, interactions, feedback, sos, metadata, requests] = await Promise.all([
    db.collection<User>("users").find({}).toArray(),
    db.collection<Contact>("contacts").find({}).toArray(),
    db.collection<Interaction>("interactions").find({}).toArray(),
    db.collection<Feedback>("feedback").find({}).toArray(),
    db.collection<SosAlert>("sos").find({}).sort({ sos_id: -1 }).toArray(),
    db.collection<{ key: string; generatedAt: string }>("metadata").findOne({ key: "dataset" }),
    db.collection<{ status: string }>("help_requests").aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]).toArray(),
  ]);
  const requestCounts = Object.fromEntries(requests.map((item) => [item._id, item.count]));

  return {
    generatedAt: metadata?.generatedAt ?? new Date().toISOString(),
    users: users.map(withoutMongoId),
    contacts: contacts.map(withoutMongoId),
    interactions: interactions.map(withoutMongoId),
    feedback: feedback.map(withoutMongoId),
    sos: sos.map(withoutMongoId),
    community: {
      openRequests: requestCounts.open ?? 0,
      completedRequests: requestCounts.completed ?? 0,
      cancelledRequests: requestCounts.cancelled ?? 0,
    },
  };
}

async function getDatabase(): Promise<GrownetDatabase> {
  if (isMongoConfigured()) {
    return readMongoDatabase();
  }

  return readDatabase();
}

export async function getLoginUsers() {
  const database = await getDatabase();

  return database.users
    .slice()
    .sort((a, b) => a.user_id - b.user_id)
    .map(toPublicUser);
}

export async function createUser(input: {
  role: UserRole;
  age: number;
  city: string;
}) {
  if (isMongoConfigured()) {
    const db = await getMongoDb();
    const latestUser = await db
      .collection<User>("users")
      .find({})
      .sort({ user_id: -1 })
      .limit(1)
      .next();
    const user: User = {
      user_id: (latestUser?.user_id ?? 0) + 1,
      role: input.role,
      age: input.age,
      city: input.city,
      latitude: 0,
      longitude: 0,
      availability: input.role === "volunteer" || input.role === "service_provider" ? "yes" : "NA",
    };

    await db.collection<User>("users").insertOne(user);
    return toPublicUser(user);
  }

  const database = readDatabase();
  const user: User = {
    user_id: Math.max(...database.users.map((item) => item.user_id), 0) + 1,
    role: input.role,
    age: input.age,
    city: input.city,
    latitude: 0,
    longitude: 0,
    availability: input.role === "volunteer" || input.role === "service_provider" ? "yes" : "NA",
  };

  database.users.push(user);
  writeDatabase(database);

  return toPublicUser(user);
}

function buildDashboardData(database: GrownetDatabase, userId = 1) {
  const user = database.users.find((item) => item.user_id === userId) ?? database.users[0];
  const contacts = database.contacts.filter((contact) => contact.user_id === user.user_id);
  const interactions = database.interactions.filter(
    (interaction) =>
      interaction.senior_id === user.user_id || interaction.volunteer_id === user.user_id,
  );
  const interactionIds = new Set(interactions.map((interaction) => interaction.interaction_id));
  const feedback = database.feedback.filter((item) => interactionIds.has(item.interaction_id));
  const sosAlerts = database.sos.filter((alert) => alert.senior_id === user.user_id);

  const volunteerFeedback = feedback.filter((item) => {
    const interaction = database.interactions.find(
      (candidate) => candidate.interaction_id === item.interaction_id,
    );
    return interaction?.volunteer_id === user.user_id;
  });
  const volunteerPoints = volunteerFeedback.reduce((total, item) =>
    total + Math.max(0, item.rating * 20 + item.bonus_given * 50 - item.complaints * 30), 0);
  const completedVolunteerInteractions = interactions.filter((item) => item.volunteer_id === user.user_id && item.completed === 1).length;
  const badges = user.role !== "volunteer" ? [] : [
    ...(completedVolunteerInteractions >= 1 ? ["Helper"] : []),
    ...(completedVolunteerInteractions >= 5 ? ["Super Helper"] : []),
    ...(completedVolunteerInteractions >= 20 && volunteerFeedback.length >= 10 ? ["Guardian"] : []),
  ];

  const recentActivity = [
    contacts.length > 0
      ? {
          title: `${contacts.length} trusted contacts matched`,
          time: "From contacts database",
        }
      : undefined,
    interactions[0]
      ? {
          title: `${titleCase(interactions[0].help_type)} support request ${
            interactions[0].completed ? "completed" : "pending"
          }`,
          time: `${interactions[0].request_time} request time`,
        }
      : undefined,
    sosAlerts[0]
      ? {
          title: `SOS alert in ${sosAlerts[0].location} ${
            sosAlerts[0].resolved ? "resolved" : "open"
          }`,
          time: `${sosAlerts[0].response_count} responders`,
        }
      : undefined,
  ].filter((item): item is { title: string; time: string } => Boolean(item));

  return {
    generatedAt: database.generatedAt,
    stats: {
      users: database.users.length,
      contacts: database.contacts.length,
      interactions: database.interactions.length,
      feedback: database.feedback.length,
      sos: database.sos.length,
      seniors: database.users.filter((item) => item.role === "senior").length,
      volunteers: database.users.filter((item) => item.role === "volunteer").length,
      completed: database.interactions.filter((item) => item.completed === 1).length,
      appreciation: database.feedback.filter((item) => item.rating >= 4 && item.complaints === 0).length,
      openRequests: database.community?.openRequests ?? 0,
      completedRequests: database.community?.completedRequests ?? database.interactions.filter((item) => item.completed === 1).length,
      cancelledRequests: database.community?.cancelledRequests ?? 0,
    },
    user: {
      id: user.user_id,
      name: `${titleCase(user.role)} ${user.user_id}`,
      role: titleCase(user.role),
      city: user.city,
    },
    volunteer: {
      points: user.role === "volunteer" ? volunteerPoints : 0,
      nextBadgeProgress: user.role === "volunteer" ? Math.min(100, Math.round((completedVolunteerInteractions / 5) * 100)) : 0,
      badges,
      completedAssistance: completedVolunteerInteractions,
      recognitionCount: volunteerFeedback.filter((item) => item.rating >= 4 && item.complaints === 0).length,
    },
    recentActivity,
  };
}

export async function getDashboardData(userId = 1) {
  const database = await getDatabase();
  const dashboard = buildDashboardData(database, userId);
  if (isMongoConfigured() && (dashboard.user.role === "Volunteer" || dashboard.user.role === "Service_provider")) {
    const result = await (await getMongoDb()).collection("help_requests").aggregate<{
      _id: null; completed: number; points: number; recognition: number;
    }>([
      { $match: { helperId: userId, status: "completed" } },
      { $group: {
        _id: null,
        completed: { $sum: 1 },
        points: { $sum: { $add: [100, { $multiply: [{ $ifNull: ["$feedback.rating", 0] }, 20] }] } },
        recognition: { $sum: { $cond: [{ $gte: [{ $ifNull: ["$feedback.rating", 0] }, 4] }, 1, 0] } },
      } },
    ]).next();
    const completed = result?.completed ?? 0;
    dashboard.volunteer = {
      points: result?.points ?? 0,
      nextBadgeProgress: Math.min(100, Math.round((completed / 5) * 100)),
      completedAssistance: completed,
      recognitionCount: result?.recognition ?? 0,
      badges: [
        ...(completed >= 1 ? ["Helper"] : []),
        ...(completed >= 5 ? ["Super Helper"] : []),
        ...(completed >= 20 ? ["Guardian"] : []),
      ],
    };
  }
  return dashboard;
}

async function createMongoSosAlert(seniorId = 1) {
  const db = await getMongoDb();
  const senior = await db.collection<User>("users").findOne({ user_id: seniorId });

  if (!senior) {
    throw new Error(`Senior user ${seniorId} was not found`);
  }

  const latestAlert = await db
    .collection<SosAlert>("sos")
    .find({})
    .sort({ sos_id: -1 })
    .limit(1)
    .next();
  const responseCount = await db.collection<Contact>("contacts").countDocuments({
    user_id: senior.user_id,
  });
  const now = new Date();
  const alert: SosAlert = {
    sos_id: (latestAlert?.sos_id ?? 0) + 1,
    senior_id: senior.user_id,
    time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    location: senior.city,
    response_count: responseCount,
    resolved: 0,
  };

  await db.collection<SosAlert>("sos").insertOne(alert);

  return alert;
}

export async function createSosAlert(seniorId = 1) {
  if (isMongoConfigured()) {
    return createMongoSosAlert(seniorId);
  }

  const database = readDatabase();
  const senior = database.users.find((user) => user.user_id === seniorId) ?? database.users[0];
  const nextId = Math.max(...database.sos.map((alert) => alert.sos_id), 0) + 1;
  const now = new Date();
  const alert: SosAlert = {
    sos_id: nextId,
    senior_id: senior.user_id,
    time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    location: senior.city,
    response_count: database.contacts.filter((contact) => contact.user_id === senior.user_id).length,
    resolved: 0,
  };

  database.sos.unshift(alert);
  writeDatabase(database);

  return alert;
}
