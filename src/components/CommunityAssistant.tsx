"use client";

import { useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
type Proposal = { confirmationId: string; type: string; details: string; expiresAt: string };

export default function CommunityAssistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [pending, setPending] = useState<Proposal | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    setMessages((current) => [...current, { role: "user", content }]); setText(""); setBusy(true); setError(""); setPending(null);
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: content, conversationId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Assistant is unavailable.");
      setConversationId(result.conversationId);
      setMessages((current) => [...current, { role: "assistant", content: result.answer }]);
      setPending(result.confirmation ?? null);
      setSources(result.sources ?? []);
    } catch (sendError) { setError(sendError instanceof Error ? sendError.message : "Assistant is unavailable."); }
    finally { setBusy(false); }
  }

  async function confirm() {
    if (!pending || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/assistant/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmationId: pending.confirmationId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Confirmation failed.");
      setMessages((current) => [...current, { role: "assistant", content: "The help request was created. You can review it in Assistance requests." }]);
      setPending(null);
    } catch (confirmError) { setError(confirmError instanceof Error ? confirmError.message : "Confirmation failed."); }
    finally { setBusy(false); }
  }

  return <section className="mt-5 rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
    <h2 className="text-2xl font-bold text-[#26303f]">GROWNET assistant</h2>
    <p className="mt-2 max-w-4xl text-sm leading-6 text-[#5d6473]">The assistant uses OpenAI to understand your message and can read limited account summaries. Don’t include passwords, payment details, or sensitive medical records. It cannot contact emergency services or provide medical diagnosis; call local emergency services directly for urgent danger. Requests are suggestions until you confirm.</p>
    <div aria-live="polite" className="mt-4 grid max-h-80 gap-3 overflow-y-auto">{messages.map((message, index) => <p key={`${message.role}-${index}`} className={`max-w-3xl rounded-[8px] p-3 ${message.role === "user" ? "ml-auto bg-[#dcecff]" : "bg-[#f7f0ff]"}`}><span className="font-semibold">{message.role === "user" ? "You" : "GROWNET"}:</span> {message.content}</p>)}</div>
    {pending ? <div className="mt-4 rounded-[8px] border border-[#c7decf] bg-[#f3fbf5] p-4"><p className="font-bold">Review before creating this request</p><p className="mt-1 capitalize">{pending.type}: {pending.details}</p><p className="mt-1 text-sm">Expires {new Date(pending.expiresAt).toLocaleTimeString()}.</p><div className="mt-3 flex gap-3"><button disabled={busy} className="min-h-11 rounded-[8px] bg-[#4f6f66] px-4 font-semibold text-white" onClick={() => void confirm()}>Confirm request</button><button disabled={busy} className="min-h-11 rounded-[8px] border border-[#eadff2] px-4 font-semibold" onClick={() => setPending(null)}>Dismiss</button></div></div> : null}
    {error ? <p role="alert" className="mt-3 text-sm font-semibold text-red-800">{error}</p> : null}
    {sources.length ? <p className="mt-2 text-xs text-[#5d6473]">Guidance used: {sources.join(" · ")}</p> : null}
    <form onSubmit={send} className="mt-4 flex flex-wrap gap-3"><label htmlFor="assistant-message" className="sr-only">Message for GROWNET assistant</label><input id="assistant-message" value={text} onChange={(event) => setText(event.target.value)} maxLength={1200} placeholder="Ask about your requests or nearby approved help" className="min-h-12 min-w-0 flex-1 rounded-[8px] border border-[#eadff2] bg-white px-4" /><button disabled={busy || !text.trim()} className="min-h-12 rounded-[8px] bg-[#4f6f66] px-5 font-bold text-white disabled:opacity-50">{busy ? "Working…" : "Send"}</button></form>
  </section>;
}
