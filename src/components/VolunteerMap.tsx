"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

export type VolunteerPin = { id: number; city: string; latitude: number; longitude: number; distanceMeters: number };
type GoogleMaps = { Map: new (element: HTMLElement, options: Record<string, unknown>) => { fitBounds: (bounds: unknown) => void }; Marker: new (options: Record<string, unknown>) => unknown; LatLngBounds: new () => { extend: (point: unknown) => void } };
declare global { interface Window { google?: { maps: GoogleMaps } } }

export default function VolunteerMap({ center, volunteers }: { center: [number, number]; volunteers: VolunteerPin[] }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  useEffect(() => {
    if (!ready || !mapRef.current || !window.google) return;
    const maps = window.google.maps;
    const map = new maps.Map(mapRef.current, { center: { lat: center[1], lng: center[0] }, zoom: 12, mapTypeControl: false, streetViewControl: false, fullscreenControl: true });
    const bounds = new maps.LatLngBounds();
    const seniorPoint = { lat: center[1], lng: center[0] };
    new maps.Marker({ map, position: seniorPoint, title: "Your shared location", label: "You" });
    bounds.extend(seniorPoint);
    for (const volunteer of volunteers) {
      const point = { lat: volunteer.latitude, lng: volunteer.longitude };
      new maps.Marker({ map, position: point, title: `Volunteer ${volunteer.id} · ${Math.round(volunteer.distanceMeters / 100) / 10} km away` });
      bounds.extend(point);
    }
    if (volunteers.length) map.fitBounds(bounds);
  }, [ready, center, volunteers]);

  if (!key) return null;
  return <><Script src={`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`} strategy="afterInteractive" onLoad={() => setReady(true)} onError={() => setFailed(true)} />{failed ? <p role="status" className="mt-3 text-sm text-[#5d6473]">Google Maps could not load. The nearby volunteer list is still available.</p> : <div ref={mapRef} aria-label="Map of eligible nearby volunteers" className="mt-4 h-72 w-full rounded-[8px] border border-[#eadff2]" />}</>;
}
