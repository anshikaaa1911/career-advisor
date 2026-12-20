import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getMongoDb } from "./mongodb";
import { sendAccountEmail } from "./email";
import { accountSchema, loginSchema } from "./authValidation";
import type { z } from "zod";
import { hashPassword, verifyPassword } from "./password";
import type { UserRole } from "./database";

const sessionCookie = "grownet_session";
const sessionDuration = 60 * 60 * 12;
type Account = {
  user_id: number;
  email: string;
  passwordHash: string;
  role: UserRole;
  age: number;
  city: string;
  latitude: number;
  longitude: number;
  availability: string;
  authVersion?: number;
  emailVerified?: boolean;
  verificationTokenHash?: string;
  verificationExpiresAt?: Date;
  resetTokenHash?: string;
  resetExpiresAt?: Date;
};

export type SessionUser = Pick<Account, "user_id" | "email" | "role" | "age" | "city">;

function secretKey() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(secret);
}

export function parseAccountInput(value: unknown) {
  return accountSchema.safeParse(value);
}

export function parseLoginInput(value: unknown) {
  return loginSchema.safeParse(value);
}
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
function publicOrigin() {
  const origin = process.env.APP_ORIGIN;
  if (!origin) throw new Error("APP_ORIGIN is not configured");
  return new URL(origin).origin;
}

export async function issueEmailVerification(email: string) {
  const token = randomBytes(32).toString("base64url");
  const db = await getMongoDb();
  const result = await db.collection<Account>("users").updateOne(
    { email, emailVerified: { $ne: true } },
    { $set: { verificationTokenHash: tokenHash(token), verificationExpiresAt: new Date(Date.now() + 30 * 60_000) } },
  );
  if (result.modifiedCount) {
    await sendAccountEmail(email, "Verify your GROWNET email", `Verify your email within 30 minutes: ${publicOrigin()}/verify-email?token=${token}`);
  }
}

export async function verifyEmail(token: string) {
  const result = await (await getMongoDb()).collection<Account>("users").updateOne(
    { verificationTokenHash: tokenHash(token), verificationExpiresAt: { $gt: new Date() } },
    { $set: { emailVerified: true }, $unset: { verificationTokenHash: "", verificationExpiresAt: "" } },
  );
  return result.modifiedCount === 1;
}

export async function requestPasswordReset(email: string) {
  const token = randomBytes(32).toString("base64url");
  const result = await (await getMongoDb()).collection<Account>("users").updateOne(
    { email, emailVerified: true },
    { $set: { resetTokenHash: tokenHash(token), resetExpiresAt: new Date(Date.now() + 20 * 60_000) } },
  );
  if (result.modifiedCount) {
    await sendAccountEmail(email, "Reset your GROWNET password", `Reset your password within 20 minutes: ${publicOrigin()}/reset-password?token=${token}`);
  }
}

export async function resetPassword(token: string, password: string) {
  const passwordHash = await hashPassword(password);
  const result = await (await getMongoDb()).collection<Account>("users").updateOne(
    { resetTokenHash: tokenHash(token), resetExpiresAt: { $gt: new Date() }, emailVerified: true },
    { $set: { passwordHash }, $inc: { authVersion: 1 }, $unset: { resetTokenHash: "", resetExpiresAt: "" } },
  );
  return result.modifiedCount === 1;
}

export async function registerAccount(input: z.infer<typeof accountSchema>): Promise<SessionUser> {
  const db = await getMongoDb();
  const users = db.collection<Account>("users");
  const email = input.email;
  const exists = await users.findOne({ email }, { projection: { _id: 1 } });
  if (exists) throw new Error("EMAIL_IN_USE");

  const latest = await users.find({}).sort({ user_id: -1 }).limit(1).next();
  const sequence = await db.collection<{ _id: string; value: number }>("sequences").findOneAndUpdate(
    { _id: "user_id" },
    { $max: { value: latest?.user_id ?? 0 }, $inc: { value: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  const account: Account = {
    user_id: sequence?.value ?? (latest?.user_id ?? 0) + 1,
    email,
    passwordHash: await hashPassword(input.password),
    emailVerified: false,
    authVersion: 0,
    role: input.role,
    age: input.age,
    city: input.city,
    latitude: 0,
    longitude: 0,
    availability: input.role === "volunteer" ? "yes" : "NA",
  };
  try {
    await users.insertOne(account);
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new Error("EMAIL_IN_USE");
    throw error;
  }
  await issueEmailVerification(email);
  return publicUser(account);
}

export async function authenticate(email: string, password: string): Promise<SessionUser | null> {
  const user = await (await getMongoDb()).collection<Account>("users").findOne({ email });
  if (!user?.passwordHash || user.emailVerified !== true) return null;
  const valid = await verifyPassword(password, user.passwordHash);
  return valid ? publicUser(user) : null;
}

function publicUser(user: Account): SessionUser {
  return { user_id: user.user_id, email: user.email, role: user.role, age: user.age, city: user.city };
}

export async function createSession(user: SessionUser) {
  const account = await (await getMongoDb()).collection<Account>("users").findOne({ user_id: user.user_id }, { projection: { authVersion: 1 } });
  const token = await new SignJWT({ sub: String(user.user_id), role: user.role, email: user.email, av: account?.authVersion ?? 0 })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${sessionDuration}s`).sign(secretKey());
  const jar = await cookies();
  jar.set(sessionCookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: sessionDuration,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || id < 1) return null;
    const user = await (await getMongoDb()).collection<Account>("users").findOne(
      { user_id: id, authVersion: typeof payload.av === "number" ? payload.av : 0, emailVerified: true }, { projection: { user_id: 1, email: 1, role: 1, age: 1, city: 1 } },
    );
    return user ? publicUser(user) : null;
  } catch {
    return null;
  }
}

export async function destroySession() {
  (await cookies()).delete(sessionCookie);
}
