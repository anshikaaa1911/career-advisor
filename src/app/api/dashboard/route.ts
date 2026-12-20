import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/database";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  return NextResponse.json(await getDashboardData(user.user_id));
}
