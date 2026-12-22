import { existsSync } from "node:fs";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    if (isMongoConfigured()) {
      await (await getMongoDb()).command({ ping: 1 });
    } else if (!existsSync(join(process.cwd(), "data", "grownet-db.json"))) {
      return NextResponse.json({ status: "not_ready" }, { status: 503 });
    }
    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json({ status: "not_ready" }, { status: 503 });
  }
}
