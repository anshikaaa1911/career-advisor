import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { resolveSos, respondToSos } from "@/lib/incidents";
import { hasSameOrigin } from "@/lib/rateLimit";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  const { id } = await params;
  const sosId = Number(id);
  if (!Number.isSafeInteger(sosId) || sosId < 1) return NextResponse.json({ error: "Invalid SOS incident." }, { status: 400 });
  const parsed = z.object({ action: z.enum(["respond", "resolve"]) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid incident action." }, { status: 400 });
  const ok = parsed.data.action === "respond" ? await respondToSos(actor, sosId) : await resolveSos(actor, sosId);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Incident is unavailable or no longer actionable." }, { status: 409 });
}
