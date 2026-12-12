'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { DirectoryUniversity } from './types';

const ZAMBIA_CENTER: [number, number] = [-14.2, 28.3];

function pinIcon(selected: boolean) {
  const fill = selected ? '#1D4ED8' : '#3B82F6';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="30" height="42" viewBox="0 0 30 42" aria-hidden="true">
      <path d="M15 0C6.7 0 0 6.7 0 15c0 11.3 15 27 15 27s15-15.7 15-27C30 6.7 23.3 0 15 0z" fill="${fill}" stroke="#fff" stroke-width="1.5"/>
      <circle cx="15" cy="15" r="6" fill="#fff"/>
    </svg>`;
  return L.divIcon({
    className: 'aplus-university-pin',
    html: svg,
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -38],
  });
}

const defaultIcon = pinIcon(false);
const selectedIcon = pinIcon(true);

function MapController({
  selected,
  resetKey,
}: {
  selected: DirectoryUniversity | null;
  resetKey: number;
}) {
  const map = useMap();
  const prevResetKey = useRef(resetKey);
  const prevSelectedId = useRef<string | null>(null);

  // The map lives in a container that is CSS-hidden on mobile until the
  // user switches to the Map tab — Leaflet needs a size refresh once shown.
  useEffect(() => {
    const invalidate = () => map.invalidateSize();
    const timer = setTimeout(invalidate, 300);
    window.addEventListener('resize', invalidate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', invalidate);
    };
  }, [map]);

  useEffect(() => {
    if (resetKey !== prevResetKey.current) {
      prevResetKey.current = resetKey;
      map.flyTo(ZAMBIA_CENTER, 6, { duration: 1.2 });
      return;
    }
    if (selected && selected.id !== prevSelectedId.current) {
      prevSelectedId.current = selected.id;
      if (selected.latitude != null && selected.longitude != null) {
        map.flyTo([selected.latitude, selected.longitude], 13, { duration: 1.2 });
      }
    }
    if (!selected) prevSelectedId.current = null;
  }, [map, selected, resetKey]);

  return null;
}

export default function UniversitiesMap({
  universities,
  selectedId,
  onSelect,
  resetKey,
}: {
  universities: DirectoryUniversity[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  resetKey: number;
}) {
  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  const selectedForPopup = selectedId
    ? universities.find((uni) => uni.id === selectedId) ?? null
    : null;

  useEffect(() => {
    if (!selectedId) return;
    const marker = markerRefs.current[selectedId];
    // Opening the popup slightly after the fly starts keeps Leaflet's
    // auto-pan from fighting the flyTo animation.
    const timer = setTimeout(() => marker?.openPopup(), 350);
    return () => clearTimeout(timer);
  }, [selectedId]);

  return (
    <MapContainer
      center={ZAMBIA_CENTER}
      zoom={6}
      scrollWheelZoom
      className="h-full w-full"
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
      />
      <MapController selected={selectedForPopup} resetKey={resetKey} />
      {universities.map((uni) => {
        if (uni.latitude == null || uni.longitude == null) return null;
        const isSelected = uni.id === selectedId;
        return (
          <Marker
            key={uni.id}
            position={[uni.latitude, uni.longitude]}
            icon={isSelected ? selectedIcon : defaultIcon}
            ref={(instance) => {
              markerRefs.current[uni.id] = instance;
            }}
            eventHandlers={{
              click: () => onSelect(uni.id),
            }}
          >
            <Popup>
              <UniversityPopupContent university={uni} />
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}

function UniversityPopupContent({ university }: { university: DirectoryUniversity }) {
  const addressLine = university.address ?? [university.city, university.province].filter(Boolean).join(', ');
  return (
    <div className="flex min-w-56 gap-3 p-1 font-sans">
      {university.imageUrl ? (
        <Image
          src={university.imageUrl}
          alt=""
          width={64}
          height={64}
          className="h-16 w-16 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-100 to-blue-50 text-xs font-bold text-blue-600">
          {university.shortName ?? 'UNI'}
        </div>
      )}
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-900">{university.name}</p>
        {university.shortName && <p className="text-xs font-medium text-blue-600">{university.shortName}</p>}
        {addressLine && <p className="mt-0.5 text-xs text-slate-500">{addressLine}</p>}
        {university.latitude != null && university.longitude != null && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${university.latitude},${university.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 rounded-md bg-blue-500 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-600"
          >
            Directions →
          </a>
        )}
      </div>
    </div>
  );
}
