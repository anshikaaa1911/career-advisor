"use client";

import { useCallback, useEffect, useState } from "react";

type RequestItem = { id: string; seniorId: number; helperId: number | null; type: string; details: string; city: string; status: string; createdAt: string; feedback: { rating: number; appreciation: string } | null };
type Incident = { id: number; seniorId: number; city: string; status: string; responderId: number | null; createdAt: string };
type Notice = { id: string; type: string; payload: Record<string, unknown>; createdAt: string; read: boolean };
const button = "min-h-10 rounded-[8px] bg-[#4f6f66] px-4 font-semibold text-white";

export default function AssistanceCenter({ role, userId }: { role: string; userId: number }) {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [type, setType] = useState("daily");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    const [r, s, n] = await Promise.all([fetch("/api/help-requests", { cache: "no-store" }), fetch("/api/sos", { cache: "no-store" }), fetch("/api/notifications", { cache: "no-store" })]);
    if (r.ok) setRequests((await r.json()).requests);
    if (s.ok) setIncidents((await s.json()).incidents);
    if (n.ok) setNotices((await n.json()).notifications);
  }, []);

  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 20_000); return () => window.clearInterval(timer); }, [refresh]);

  async function action(url: string, method: "POST" | "PATCH", body: unknown) {
    const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json(); setMessage(response.ok ? "Update saved." : result.error ?? "Request failed.");
    if (response.ok) await refresh();
  }

  return <section className="mt-5 grid gap-5 lg:grid-cols-2">
    <div className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <h2 className="text-2xl font-bold text-[#26303f]">Assistance requests</h2>
      {role.toLowerCase() === "senior" ? <form className="mt-4 grid gap-3" onSubmit={(event) => { event.preventDefault(); void action("/api/help-requests", "POST", { type, details }); setDetails(""); }}><label className="grid gap-1 font-semibold">Type<select value={type} onChange={(event) => setType(event.target.value)} className="min-h-12 rounded border border-[#eadff2] bg-white px-3"><option value="daily">Daily activity</option><option value="grocery">Groceries</option><option value="mobility">Mobility</option><option value="medical">Non-emergency medical support</option><option value="other">Other</option></select></label><label className="grid gap-1 font-semibold">What help do you need?<textarea required minLength={5} maxLength={500} value={details} onChange={(event) => setDetails(event.target.value)} className="min-h-24 rounded border border-[#eadff2] bg-white p-3 font-normal" /></label><button className={button}>Create request</button></form> : null}
      <ul className="mt-5 grid gap-3">{requests.map((item) => <li key={item.id} className="rounded-[8px] bg-[#f7f0ff] p-4"><p className="font-bold capitalize">{item.type.replace("_", " ")} · {item.status.replace("_", " ")}</p><p className="mt-1 text-sm">Senior {item.seniorId} · {item.city}</p><p className="mt-2">{item.details}</p><div className="mt-3 flex flex-wrap gap-2">{item.status === "open" && ["volunteer", "service_provider", "family"].includes(role.toLowerCase()) ? <button className={button} onClick={() => void action(`/api/help-requests/${item.id}`, "PATCH", { action: "accept" })}>Accept request</button> : null}{item.status === "assigned" && item.helperId === userId ? <button className={button} onClick={() => void action(`/api/help-requests/${item.id}`, "PATCH", { action: "start" })}>Start</button> : null}{item.status === "in_progress" && (item.helperId === userId || role.toLowerCase() === "senior") ? <button className={button} onClick={() => void action(`/api/help-requests/${item.id}`, "PATCH", { action: "complete" })}>Complete</button> : null}{["open", "assigned", "in_progress"].includes(item.status) && role.toLowerCase() === "senior" ? <button className="rounded-[8px] border border-red-300 px-4 font-semibold text-red-800" onClick={() => void action(`/api/help-requests/${item.id}`, "PATCH", { action: "cancel" })}>Cancel</button> : null}</div>{item.status === "completed" && role.toLowerCase() === "senior" ? item.feedback ? <p className="mt-3 font-semibold">Your rating: {item.feedback.rating}/5</p> : <form className="mt-4 grid gap-2 sm:grid-cols-[auto_1fr_auto]" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void action(`/api/help-requests/${item.id}`, "POST", { rating: Number(form.get("rating")), appreciation: String(form.get("appreciation") ?? "") }); }}><label className="grid gap-1 text-sm font-semibold">Rating<select name="rating" className="min-h-10 rounded border border-[#eadff2] bg-white px-2">{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} of 5</option>)}</select></label><label className="grid gap-1 text-sm font-semibold">Appreciation message<input name="appreciation" maxLength={240} className="min-h-10 rounded border border-[#eadff2] bg-white px-2 font-normal" /></label><button className={`${button} self-end`}>Send feedback</button></form> : null}</li>)}</ul>
      {requests.length === 0 ? <p className="mt-3 text-[#5d6473]">No assistance requests.</p> : null}
    </div>
    <div className="rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <h2 className="text-2xl font-bold text-[#26303f]">SOS incidents</h2><p className="mt-2 text-sm text-[#5d6473]">This coordinates GROWNET accounts only. It does not call emergency services.</p>
      <ul className="mt-4 grid gap-3">{incidents.map((item) => <li key={item.id} className="rounded-[8px] bg-[#fff0f0] p-4"><p className="font-bold">Incident {item.id} · {item.city} · {item.status}</p><p className="mt-1 text-sm">Senior account {item.seniorId}</p>{item.status === "open" && ["family", "volunteer", "service_provider"].includes(role.toLowerCase()) ? <button className={`${button} mt-3`} onClick={() => void action(`/api/sos/${item.id}`, "PATCH", { action: "respond" })}>Respond</button> : null}{item.status !== "resolved" && (role.toLowerCase() === "senior" || item.responderId === userId) ? <button className="ml-2 mt-3 rounded-[8px] border border-red-300 px-4 py-2 font-semibold text-red-800" onClick={() => void action(`/api/sos/${item.id}`, "PATCH", { action: "resolve" })}>Resolve incident</button> : null}</li>)}</ul>
      {incidents.length === 0 ? <p className="mt-3 text-[#5d6473]">No open incidents.</p> : null}
      <h3 className="mt-5 text-lg font-bold text-[#26303f]">Notifications · refresh every 20 seconds</h3>
      <ul className="mt-3 grid gap-2">{notices.slice(0, 8).map((notice) => <li key={notice.id} className={`rounded p-3 text-sm ${notice.read ? "bg-white" : "bg-[#dcecff]"}`}><span className="font-semibold">{notice.type.replaceAll("_", " ")}</span> · {new Date(notice.createdAt).toLocaleString()}{!notice.read ? <button className="ml-2 underline" onClick={() => void action("/api/notifications", "PATCH", { id: notice.id })}>Mark read</button> : null}</li>)}</ul>
      {message ? <p role="status" className="mt-3 text-sm font-semibold text-[#315e4b]">{message}</p> : null}
    </div>
  </section>;
}
