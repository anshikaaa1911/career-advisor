import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getAdminAnalytics } from "@/lib/adminAnalytics";

export async function GET() {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (actor.role !== "admin") return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  return NextResponse.json(await getAdminAnalytics());
}
