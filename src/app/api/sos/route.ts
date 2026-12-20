import { NextResponse } from "next/server";
import { createSosAlert } from "@/lib/database";
import { getSessionUser } from "@/lib/auth";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (user.role !== "senior") return NextResponse.json({ error: "Only senior accounts can create an SOS alert." }, { status: 403 });
  const alert = await createSosAlert(user.user_id);

  return NextResponse.json({
    ok: true,
    message: "SOS alert simulated for verified contacts.",
    alert,
    responders: ["Family", "Volunteer"],
  });
}
