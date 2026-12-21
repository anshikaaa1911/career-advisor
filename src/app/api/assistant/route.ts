import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { assistantMessageSchema, converse } from "@/lib/assistant";
import { clientAddress, consumeRateLimit, hasSameOrigin } from "@/lib/rateLimit";

export async function POST(request: Request) {
  const actor = await getSessionUser();
  if (!actor) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasSameOrigin(request)) return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  if (!(await consumeRateLimit(`assistant:${actor.user_id}:${clientAddress(request)}`, 20, 60 * 60_000))) return NextResponse.json({ error: "Assistant request limit reached. Try again later." }, { status: 429 });
  const parsed = assistantMessageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a message up to 1200 characters." }, { status: 400 });
  if (!process.env.OPENAI_API_KEY) return NextResponse.json({ error: "The GROWNET assistant is not configured." }, { status: 503 });
  try {
    return NextResponse.json(await converse(actor, parsed.data.message, parsed.data.conversationId));
  } catch (error) {
    if (error instanceof Error && error.message === "CONVERSATION_BUSY_OR_UNAVAILABLE") return NextResponse.json({ error: "This conversation is busy or expired. Start a new conversation." }, { status: 409 });
    return NextResponse.json({ error: "The assistant is temporarily unavailable." }, { status: 503 });
  }
}
