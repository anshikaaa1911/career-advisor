import "server-only";

import { createHash } from "node:crypto";
import { getMongoDb } from "./mongodb";

export async function consumeRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const window = Math.floor(now / windowMs);
  const id = `${createHash("sha256").update(key).digest("hex")}:${window}`;
  const collection = (await getMongoDb()).collection<{ _id: string; count: number; expiresAt: Date }>("rate_limits");
  try {
    const result = await collection.findOneAndUpdate(
      { _id: id },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 2) * windowMs) } },
      { upsert: true, returnDocument: "after" },
    );
    return (result?.count ?? limit + 1) <= limit;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      const result = await collection.findOneAndUpdate({ _id: id }, { $inc: { count: 1 } }, { returnDocument: "after" });
      return (result?.count ?? limit + 1) <= limit;
    }
    throw error;
  }
}

export function clientAddress(request: Request) {
  // Trust only the first proxy hop configured by the deployment platform.
  return request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim() || "unknown";
}

export function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(process.env.APP_ORIGIN ?? request.url).origin; } catch { return false; }
}
