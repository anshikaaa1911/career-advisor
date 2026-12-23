"use client";

import { useEffect, useState } from "react";
import VolunteerMap, { type VolunteerPin } from "./VolunteerMap";

type Relation = { id: string; status: string; person: { id: number; role: string; city: string } | null };
type Settings = { enabled: boolean; allowedUserIds: number[]; updatedAt: string | null; available: boolean };

export default function LocationPanel({ role }: { role: string }) {
  const [settings, setSettings] = useState<Settings>({ enabled: false, allowedUserIds: [], updatedAt: null, available: false });
  const [relations, setRelations] = useState<Relation[]>([]);
  const [audience, setAudience] = useState<number[]>([]);
  const [available, setAvailable] = useState(false);
  const [pins, setPins] = useState<VolunteerPin[]>([]);
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/location", { cache: "no-store" }), fetch("/api/relationships", { cache: "no-store" })]).then(async ([settingsResponse, relationsResponse]) => {
      if (settingsResponse.ok) { const data = await settingsResponse.json() as Settings; setSettings(data); setAudience(data.allowedUserIds); setAvailable(data.available); }
      if (relationsResponse.ok) setRelations((await relationsResponse.json()).relationships);
    }).catch(() => setMessage("Location settings are unavailable."));
  }, []);

  function toggleAudience(id: number) { setAudience((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]); }

  async function update(enabled: boolean) {
    setBusy(true); setMessage("");
    if (!enabled) {
      const response = await fetch("/api/location", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: false, allowedUserIds: [] }) });
      const result = await response.json(); setMessage(response.ok ? "Location sharing is off and the stored coordinates were removed." : result.error); setBusy(false);
      if (response.ok) setSettings({ enabled: false, allowedUserIds: [], updatedAt: new Date().toISOString(), available: false });
      return;
    }
    if (!navigator.geolocation) { setMessage("This browser does not provide geolocation."); setBusy(false); return; }
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const response = await fetch("/api/location", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: true, latitude: position.coords.latitude, longitude: position.coords.longitude, allowedUserIds: audience, available }) });
        const result = await response.json(); setMessage(response.ok ? "Your latest location is shared with the selected active connections." : result.error);
        if (response.ok) setSettings({ enabled: true, allowedUserIds: audience, updatedAt: new Date().toISOString(), available });
      } catch { setMessage("Could not save location settings."); }
      finally { setBusy(false); }
    }, (error) => { setMessage(error.code === error.PERMISSION_DENIED ? "Location permission was denied. You can enable it in browser settings." : "Could not read your current location."); setBusy(false); }, { enableHighAccuracy: false, maximumAge: 120_000, timeout: 12_000 });
  }

  async function searchNearby() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/nearby-volunteers?radiusMeters=15000", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) setMessage(result.error ?? "Nearby search failed.");
    else { setCenter(result.center); setPins(result.volunteers); if (!result.volunteers.length) setMessage("No approved, available volunteers have shared their location with you within 15 km."); }
    setBusy(false);
  }

  async function eta(volunteerId: number) {
    const response = await fetch("/api/routes/eta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ volunteerId }) });
    const result = await response.json();
    setMessage(response.ok ? `Route estimate: ${Math.round(Number.parseInt(result.duration, 10) / 60)} minutes by car.` : result.error);
  }

  const active = relations.filter((item) => item.status === "active" && item.person);
  return <section className="mt-5 rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
    <h2 className="text-2xl font-bold text-[#26303f]">Location and nearby support</h2>
    <p className="mt-2 max-w-4xl text-base leading-6 text-[#5d6473]">Location is opt-in. GROWNET stores only your latest location, rounded to about 11 metres, and shares it only with active connections you select. Turning sharing off removes stored coordinates.</p>
    <p className="mt-3 text-sm font-semibold text-[#4f6f66]">Sharing is {settings.enabled ? "on" : "off"}{settings.updatedAt ? ` · updated ${new Date(settings.updatedAt).toLocaleString()}` : ""}</p>
    {active.length ? <fieldset className="mt-4"><legend className="font-semibold text-[#26303f]">Allow these connections to see your location</legend><div className="mt-2 flex flex-wrap gap-3">{active.map((item) => <label key={item.id} className="flex items-center gap-2 rounded bg-[#f7f0ff] px-3 py-2"><input type="checkbox" checked={audience.includes(item.person!.id)} onChange={() => toggleAudience(item.person!.id)} />{item.person!.role} {item.person!.id}</label>)}</div></fieldset> : <p className="mt-3 text-sm text-[#5d6473]">Create an active connection before sharing with another account.</p>}
    {role.toLowerCase() === "volunteer" || role.toLowerCase() === "service_provider" ? <label className="mt-4 flex items-center gap-2 font-semibold"><input type="checkbox" checked={available} onChange={(event) => setAvailable(event.target.checked)} />I am available for assistance</label> : null}
    <div className="mt-4 flex flex-wrap gap-3"><button disabled={busy} className="min-h-12 rounded-[8px] bg-[#4f6f66] px-5 font-bold text-white disabled:opacity-60" onClick={() => void update(true)}>{busy ? "Working…" : "Share latest location"}</button><button disabled={busy || !settings.enabled} className="min-h-12 rounded-[8px] border border-red-300 px-5 font-bold text-red-800 disabled:opacity-50" onClick={() => void update(false)}>Stop sharing and remove location</button>{role.toLowerCase() === "senior" ? <button disabled={busy || !settings.enabled} className="min-h-12 rounded-[8px] border border-[#eadff2] px-5 font-bold text-[#4f6f66] disabled:opacity-50" onClick={() => void searchNearby()}>Find nearby approved volunteers</button> : null}</div>
    {message ? <p role="status" className="mt-3 text-sm font-semibold text-[#315e4b]">{message}</p> : null}
    {center && role.toLowerCase() === "senior" ? <><VolunteerMap center={center} volunteers={pins} /><ul className="mt-4 grid gap-3 sm:grid-cols-2">{pins.map((pin) => <li key={pin.id} className="rounded-[8px] bg-[#f7f0ff] p-4"><p className="font-bold">Volunteer {pin.id} · {pin.city}</p><p className="mt-1 text-sm">{pin.distanceMeters >= 1000 ? `${(pin.distanceMeters / 1000).toFixed(1)} km` : `${pin.distanceMeters} m`} away</p><button className="mt-3 rounded-[8px] border border-[#eadff2] px-4 py-2 font-semibold" onClick={() => void eta(pin.id)}>Estimate driving time</button></li>)}</ul></> : null}
  </section>;
}
