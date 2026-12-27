"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ProjectMapPoint } from "./types";
import styles from "./ProjectMap.module.css";

const TILE_URL =
  "https://cache.kartverket.no/v1/wmts/1.0.0/topograatone/default/webmercator/{z}/{y}/{x}.png";

function createTooltip({ title, location }: ProjectMapPoint) {
  const content = document.createElement("div");
  const heading = document.createElement("strong");
  const address = document.createElement("span");
  heading.textContent = title;
  address.textContent = location;
  content.append(heading, address);
  return content;
}

export default function ProjectMapView({
  points,
}: {
  points: ProjectMapPoint[];
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef(new Map<string, Marker>());
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const markers = markersRef.current;
    let map: LeafletMap | undefined;
    let cancelled = false;

    // Leaflet needs `window`, so it can only be loaded in the browser.
    import("leaflet").then(({ default: L }) => {
      if (cancelled || !containerRef.current) return;

      map = L.map(containerRef.current, { scrollWheelZoom: false });
      L.tileLayer(TILE_URL, {
        maxZoom: 18,
        attribution:
          '&copy; <a href="https://www.kartverket.no/">Kartverket</a>',
      }).addTo(map);
      map.fitBounds(
        L.latLngBounds(points.map(({ lat, lon }) => [lat, lon])),
        { padding: [48, 48], maxZoom: 14 },
      );

      for (const point of points) {
        const marker = L.marker([point.lat, point.lon], {
          icon: L.divIcon({
            className: styles.pin,
            iconSize: [28, 28],
            iconAnchor: [14, 33],
            tooltipAnchor: [0, -33],
          }),
          riseOnHover: true,
        })
          .bindTooltip(createTooltip(point), {
            direction: "top",
            className: styles.tooltip,
          })
          .on("mouseover", () => setActiveId(point.id))
          .on("mouseout", () => setActiveId(null))
          .on("click", () => router.push(point.href))
          .addTo(map);
        const element = marker.getElement();
        element?.setAttribute("role", "link");
        element?.setAttribute("aria-label", `${point.title}, ${point.location}`);
        markers.set(point.id, marker);
      }
    });

    return () => {
      cancelled = true;
      markers.clear();
      map?.remove();
    };
  }, [points, router]);

  useEffect(() => {
    markersRef.current.forEach((marker, id) => {
      const isActive = id === activeId;
      marker.getElement()?.classList.toggle(styles.activePin, isActive);
      marker.setZIndexOffset(isActive ? 1000 : 0);
      if (isActive) marker.openTooltip();
      else marker.closeTooltip();
    });
  }, [activeId]);

  return (
    <div className={styles.layout}>
      <ul className={styles.list} aria-label="Prosjektadresser">
        {points.map((point) => (
          <li key={point.id}>
            <Link
              href={point.href}
              className={point.id === activeId ? styles.activeLink : undefined}
              onMouseEnter={() => setActiveId(point.id)}
              onMouseLeave={() => setActiveId(null)}
              onFocus={() => setActiveId(point.id)}
              onBlur={() => setActiveId(null)}
            >
              <strong>{point.title}</strong>
              <span>{point.location}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div
        ref={containerRef}
        className={styles.map}
        role="region"
        aria-label="Kart over prosjekter"
      />
    </div>
  );
}
