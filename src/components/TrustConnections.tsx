"use client";

import { useEffect, useState } from "react";

type Relationship = { id: string; status: string; type: string; initiatedByMe: boolean; visibleToMe: boolean; history: { actorId: number; action: string; createdAt: string }[]; person: { id: number; role: string; city: string } | null };
type Approval = { id: string; seniorId: number; helperId: number; status: string; seniorApproved: boolean; familyRequired: boolean; familyApproved: boolean; history: { actorId: number; action: string; status: string; createdAt: string }[] };
type Mutuals = { count: number; people: { id: number; role: string; city: string; connectionFromYou?: string; connectionToOther?: string }[] };

const card = "rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm";
const field = "min-h-12 rounded-[8px] border border-[#eadff2] bg-white px-4 text-base";
const action = "min-h-11 rounded-[8px] bg-[#4f6f66] px-4 font-semibold text-white";

export default function TrustConnections({ role }: { role: string }) {
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [email, setEmail] = useState("");
  const [connectionType, setConnectionType] = useState("community");
  const [seniorEmail, setSeniorEmail] = useState("");
  const [mutuals, setMutuals] = useState<Record<string, Mutuals>>({});
  const [message, setMessage] = useState("");

  async function refresh() {
    const [relationResponse, approvalResponse] = await Promise.all([fetch("/api/relationships", { cache: "no-store" }), fetch("/api/approvals", { cache: "no-store" })]);
    if (relationResponse.ok) setRelationships((await relationResponse.json()).relationships);
    if (approvalResponse.ok) setApprovals((await approvalResponse.json()).approvals);
  }
  useEffect(() => { void refresh(); }, []);

  async function post(path: string, method: "POST" | "PATCH", body: unknown) {
    const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    setMessage(result.message ?? result.error ?? (response.ok ? "Saved." : "Request failed."));
    if (response.ok) await refresh();
  }

  async function showMutuals(id: number) {
    const response = await fetch(`/api/mutual-connections?userId=${id}`, { cache: "no-store" });
    const result = await response.json();
    if (response.ok) setMutuals((current) => ({ ...current, [String(id)]: result }));
    else setMessage(result.error ?? "Mutual connections unavailable.");
  }

  return <section className="mt-5 grid gap-5 lg:grid-cols-2">
    <div className={card}>
      <h2 className="text-2xl font-bold text-[#26303f]">Verified connections</h2>
      <p className="mt-2 text-base leading-6 text-[#5d6473]">Connections require acceptance from both accounts. Shared connections are shown only when both people allow mutual visibility. They are context, not proof of identity or safety.</p>
      <form className="mt-5 flex flex-wrap gap-3" onSubmit={(event) => { event.preventDefault(); void post("/api/relationships", "POST", { email, type: connectionType }); setEmail(""); }}>
        <label className="sr-only" htmlFor="connection-email">Account email</label><input id="connection-email" type="email" required placeholder="Person’s account email" value={email} onChange={(event) => setEmail(event.target.value)} className={`${field} min-w-0 flex-1`} />
        <label className="sr-only" htmlFor="connection-type">Relationship type</label><select id="connection-type" value={connectionType} onChange={(event) => setConnectionType(event.target.value)} className={field}><option value="community">Community</option><option value="friend">Friend</option>{["senior", "family"].includes(role.toLowerCase()) ? <option value="family">Family</option> : null}</select>
        <button className={action}>Request connection</button>
      </form>
      <ul className="mt-5 grid gap-3">{relationships.map((item) => <li key={item.id} className="rounded-[8px] bg-[#f7f0ff] p-4">
        <p className="font-bold capitalize text-[#26303f]">{item.person ? `${item.person.role} account ${item.person.id} · ${item.person.city}` : "Account unavailable"}</p><p className="mt-1 text-sm capitalize text-[#5d6473]">{item.type} · {item.status}{item.initiatedByMe ? " · requested by you" : ""}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {item.status === "pending" && !item.initiatedByMe ? <><button className={action} onClick={() => void post("/api/relationships", "PATCH", { relationshipId: item.id, action: "accept", mutualVisibility: true })}>Accept</button><button className="rounded-[8px] border border-[#eadff2] px-4 font-semibold" onClick={() => void post("/api/relationships", "PATCH", { relationshipId: item.id, action: "reject" })}>Decline</button></> : null}
          {item.status === "active" ? <><button className="rounded-[8px] border border-[#eadff2] px-4 font-semibold" onClick={() => void post("/api/relationships", "PATCH", { relationshipId: item.id, action: "visibility", mutualVisibility: !item.visibleToMe })}>{item.visibleToMe ? "Hide me from mutuals" : "Allow mutual visibility"}</button><button className="rounded-[8px] border border-[#eadff2] px-4 font-semibold" onClick={() => void showMutuals(item.person!.id)}>Show mutuals</button><button className="rounded-[8px] border border-red-300 px-4 font-semibold text-red-800" onClick={() => void post("/api/relationships", "PATCH", { relationshipId: item.id, action: "revoke" })}>Revoke</button><button className="rounded-[8px] border border-red-300 px-4 font-semibold text-red-800" onClick={() => void post("/api/relationships", "PATCH", { relationshipId: item.id, action: "block" })}>Block</button></> : null}
        </div>
        {item.history?.length ? <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Connection history</summary>{item.history.map((event, index) => <p key={`${event.createdAt}-${index}`} className="mt-1">{new Date(event.createdAt).toLocaleString()}: account {event.actorId} {event.action}</p>)}</details> : null}
        {item.person && mutuals[String(item.person.id)] ? <div className="mt-3 text-sm text-[#26303f]"><p>{mutuals[String(item.person.id)].count} mutual connection(s). Names appear only when both people enabled visibility.</p>{mutuals[String(item.person.id)].people.map((p) => <p key={p.id} className="mt-1">{p.role} {p.id} · {p.city} · your {p.connectionFromYou} connection and their {p.connectionToOther} connection</p>)}</div> : null}
      </li>)}</ul>
      {relationships.length === 0 ? <p className="mt-4 text-[#5d6473]">No connection requests or connections yet.</p> : null}
    </div>
    <div className={card}>
      <h2 className="text-2xl font-bold text-[#26303f]">Assistance approvals</h2>
      <p className="mt-2 text-base leading-6 text-[#5d6473]">A senior must approve every helper. If the senior has an active family connection, one linked family member must approve too. Final eligibility is decided on the server.</p>
      {role.toLowerCase() !== "senior" ? <form className="mt-5 flex flex-wrap gap-3" onSubmit={(event) => { event.preventDefault(); void post("/api/approvals", "POST", { seniorEmail }); setSeniorEmail(""); }}><label htmlFor="senior-email" className="sr-only">Senior account email</label><input id="senior-email" required type="email" placeholder="Senior’s account email" value={seniorEmail} onChange={(event) => setSeniorEmail(event.target.value)} className={`${field} min-w-0 flex-1`} /><button className={action}>Request approval</button></form> : null}
      <ul className="mt-5 grid gap-3">{approvals.map((item) => <li key={item.id} className="rounded-[8px] bg-[#f7f0ff] p-4"><p className="font-bold text-[#26303f]">Helper {item.helperId} · Senior {item.seniorId}</p><p className="mt-1 text-sm capitalize text-[#5d6473]">{item.status} · senior {item.seniorApproved ? "approved" : "pending"}{item.familyRequired ? ` · family ${item.familyApproved ? "approved" : "pending"}` : " · no family approval required"}</p><div className="mt-3 flex flex-wrap gap-2">{item.status === "pending" && (role.toLowerCase() === "senior" || role.toLowerCase() === "family") ? <><button className={action} onClick={() => void post("/api/approvals", "PATCH", { approvalId: item.id, action: "approve" })}>Approve</button><button className="rounded-[8px] border border-red-300 px-4 font-semibold text-red-800" onClick={() => void post("/api/approvals", "PATCH", { approvalId: item.id, action: "reject" })}>Reject</button></> : null}{item.status === "approved" && role.toLowerCase() === "senior" ? <button className="rounded-[8px] border border-red-300 px-4 font-semibold text-red-800" onClick={() => void post("/api/approvals", "PATCH", { approvalId: item.id, action: "revoke" })}>Revoke approval</button> : null}</div>{item.history?.length ? <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Decision history</summary>{item.history.map((event, index) => <p key={`${event.createdAt}-${index}`} className="mt-1">{new Date(event.createdAt).toLocaleString()}: account {event.actorId} {event.action} ({event.status})</p>)}</details> : null}</li>)}</ul>
      {approvals.length === 0 ? <p className="mt-4 text-[#5d6473]">No approval requests yet.</p> : null}
      {message ? <p role="status" className="mt-4 text-sm font-semibold text-[#315e4b]">{message}</p> : null}
    </div>
  </section>;
}
