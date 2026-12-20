import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  return user ? NextResponse.json({ user }) : NextResponse.json({ error: "Authentication required." }, { status: 401 });
}
