"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useRef } from "react";

import { type IntelEvent } from "@/lib/types";

type LiveTheaterMapProps = {
  events: IntelEvent[];
};

export function LiveTheaterMap({ events }: LiveTheaterMapProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapRef.current || leafletMapRef.current) {
      return;
    }

    const map = L.map(mapRef.current, {
      zoomControl: false,
      worldCopyJump: true,
    }).setView([24, 20], 2);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    leafletMapRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      layerGroupRef.current?.clearLayers();
      leafletMapRef.current?.remove();
      layerGroupRef.current = null;
      leafletMapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = leafletMapRef.current;
    const layerGroup = layerGroupRef.current;

    if (!map || !layerGroup) {
      return;
    }

    layerGroup.clearLayers();

    const bounds: L.LatLngTuple[] = [];

    for (const event of events) {
      const latLng: L.LatLngTuple = [event.latitude, event.longitude];
      bounds.push(latLng);

      L.circleMarker(latLng, {
        radius: 8,
        color: "#ffffff",
        weight: 1.5,
        fillColor: "#fb7185",
        fillOpacity: 0.92,
      })
        .bindPopup(
          `<div><strong>${event.title}</strong><br/>${event.country} - ${event.timestamp}<br/>${event.summary}</div>`,
        )
        .addTo(layerGroup);
    }

    if (bounds.length === 0) {
      map.setView([24, 20], 2);
      return;
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 5);
      return;
    }

    map.fitBounds(bounds, {
      padding: [40, 40],
    });
  }, [events]);

  return (
    <div className="h-[60vh] min-h-[420px] overflow-hidden rounded-[1.8rem] border border-cyan-300/18 md:h-[66vh] md:min-h-[620px]">
      <div ref={mapRef} className="h-full w-full" />
    </div>
  );
}
