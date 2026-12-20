import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { mutualQueryInput, getMutualConnections } from "@/lib/trust";

export async function GET(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = mutualQueryInput.safeParse({ userId: new URL(request.url).searchParams.get("userId") });
  if (!parsed.success) return NextResponse.json({ error: "Provide a valid user ID." }, { status: 400 });
  const result = await getMutualConnections(actor, parsed.data.userId);
  return result ? NextResponse.json(result) : NextResponse.json({ error: "Mutual connections are available only for an active relationship." }, { status: 404 });
}
