"use client";

import { useEffect, useState } from "react";

type Analytics = {
  members: { seniors: number; family: number; volunteers: number; serviceProviders: number; availableHelpers: number };
  requests: Record<string, number>;
  demandByCity: { city: string; requests: number }[];
  sos: { total: number; resolved: number; byStatus: Record<string, number> };
  note: string;
};

export default function AdminAnalyticsPanel() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/admin/analytics", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Analytics are unavailable.");
        return payload as Analytics;
      })
      .then((payload) => { if (active) setData(payload); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Analytics are unavailable."); });
    return () => { active = false; };
  }, []);

  return (
    <section aria-labelledby="admin-analytics-title" className="mt-5 rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
      <h2 id="admin-analytics-title" className="text-2xl font-black text-[#26303f]">Community operations</h2>
      {error ? <p role="alert" className="mt-4 text-base text-red-800">{error}</p> : null}
      {!data && !error ? <p className="mt-4 text-base text-[#5d6473]">Loading aggregate analytics…</p> : null}
      {data ? <>
        <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[["Seniors", data.members.seniors], ["Family", data.members.family], ["Volunteers", data.members.volunteers], ["Service providers", data.members.serviceProviders], ["Available helpers", data.members.availableHelpers]].map(([label, value]) => <div className="rounded-lg border border-[#eadff2] p-4" key={label}><dd className="text-2xl font-black">{value}</dd><dt className="text-sm text-[#5d6473]">{label}</dt></div>)}
        </dl>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div><h3 className="font-bold">Requests by status</h3><ul className="mt-2 space-y-1">{Object.entries(data.requests).map(([status, count]) => <li className="flex justify-between capitalize" key={status}><span>{status.replaceAll("_", " ")}</span><strong>{count}</strong></li>)}</ul></div>
          <div><h3 className="font-bold">SOS status</h3><p className="mt-2">{data.sos.resolved} resolved of {data.sos.total} incidents</p><ul className="mt-1">{Object.entries(data.sos.byStatus).map(([status, count]) => <li className="flex justify-between capitalize" key={status}><span>{status.replaceAll("_", " ")}</span><strong>{count}</strong></li>)}</ul></div>
        </div>
        <div className="mt-5"><h3 className="font-bold">Request demand by city</h3>{data.demandByCity.length ? <ul className="mt-2 grid gap-2 sm:grid-cols-2">{data.demandByCity.map((item) => <li className="flex justify-between rounded-lg bg-[#f7f0ff] px-3 py-2" key={item.city}><span>{item.city}</span><strong>{item.requests}</strong></li>)}</ul> : <p className="mt-2 text-[#5d6473]">No live help requests yet.</p>}</div>
        <p className="mt-4 text-sm text-[#5d6473]">{data.note}</p>
      </> : null}
    </section>
  );
}
