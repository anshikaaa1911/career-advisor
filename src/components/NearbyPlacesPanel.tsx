"use client";

import { useState } from "react";

type Category = "hospital" | "clinic" | "pharmacy" | "police" | "grocery";
type Place = { id: string; name: string; address: string; mapsUrl: string | null };
const categories: { value: Category; label: string }[] = [
  { value: "hospital", label: "Hospitals" }, { value: "clinic", label: "Clinics" },
  { value: "pharmacy", label: "Pharmacies" }, { value: "police", label: "Police stations" },
  { value: "grocery", label: "Grocery stores" },
];

export default function NearbyPlacesPanel() {
  const [category, setCategory] = useState<Category>("pharmacy");
  const [places, setPlaces] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function search() {
    setMessage(""); setPlaces([]);
    if (!navigator.geolocation) { setMessage("This browser does not provide location access."); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const response = await fetch("/api/places/nearby", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude, category, radiusMeters: 5000 }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Nearby places are unavailable.");
        setPlaces(result.places as Place[]);
        if (!result.places.length) setMessage("No matching places were returned nearby.");
      } catch (error) { setMessage(error instanceof Error ? error.message : "Nearby places are unavailable."); }
      finally { setBusy(false); }
    }, (error) => { setMessage(error.code === error.PERMISSION_DENIED ? "Location permission was denied. Enable it in browser settings to search nearby." : "Could not read your location."); setBusy(false); }, { enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000 });
  }

  return <section aria-labelledby="nearby-places-title" className="mt-5 rounded-[8px] border border-[#eadff2] bg-[#fffaf6] p-6 shadow-sm">
    <h2 id="nearby-places-title" className="text-2xl font-black text-[#26303f]">Nearby essential services</h2>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5d6473]">When you search, your current location is sent to Google Places for this request. GROWNET does not save it from this search. This is not an emergency dispatch service.</p>
    <div className="mt-4 flex flex-wrap gap-3"><label className="grid gap-1 font-semibold">Find<select value={category} onChange={(event) => setCategory(event.target.value as Category)} className="min-h-12 rounded-lg border border-[#eadff2] bg-white px-3">{categories.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label><button type="button" disabled={busy} onClick={() => void search()} className="mt-auto min-h-12 rounded-lg bg-[#4f6f66] px-5 font-bold text-white disabled:opacity-60">{busy ? "Searching…" : "Search within 5 km"}</button></div>
    {message ? <p role="status" className="mt-3 text-sm font-semibold text-[#315e4b]">{message}</p> : null}
    {places.length ? <ul className="mt-4 grid gap-3 md:grid-cols-2">{places.map((place) => <li className="rounded-lg border border-[#eadff2] p-4" key={place.id || `${place.name}-${place.address}`}><p className="font-bold">{place.name}</p><p className="mt-1 text-sm">{place.address}</p>{place.mapsUrl ? <a className="mt-3 inline-block font-semibold text-[#35577f] underline" href={place.mapsUrl} target="_blank" rel="noreferrer">Open in Google Maps</a> : null}</li>)}</ul> : null}
    {places.length ? <p className="mt-3 text-xs text-[#5d6473]">Places data provided by Google.</p> : null}
  </section>;
}
