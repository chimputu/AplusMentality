'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  formatDistanceKm,
  formatDriveDuration,
  haversineKm,
} from '@/lib/geo/distance';
import {
  CARTO_ATTRIBUTION,
  CARTO_TILE_MAX_NATIVE_ZOOM,
  CARTO_TILE_MAX_ZOOM,
  CARTO_TILE_MIN_ZOOM,
  CARTO_TILE_SUBDOMAINS,
  CARTO_VOYAGER_LABELS_STYLE,
  CARTO_VOYAGER_STYLE,
  getCartoTileUrl,
  warnIfCartoApiKeyMissing,
} from '@/lib/geo/carto-basemap';
import type {
  DirectoryUniversity,
  MapBaseLayer,
  RoadRoute,
  UserGeoLocation,
} from './types';

const ZAMBIA_CENTER: [number, number] = [-13.1339, 27.8493];
const ZAMBIA_BOUNDS: L.LatLngBoundsExpression = [
  [-18.5, 21.5],
  [-7.8, 34.0],
];

export interface BuildingZoomTarget {
  id: string;
  key: number;
  lat: number;
  lng: number;
}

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

const userLocationIcon = L.divIcon({
  className: 'aplus-user-location-wrap',
  html: '<span class="aplus-user-location"><span class="aplus-user-pulse"></span><span class="aplus-user-dot"></span></span>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function MapController({
  selected,
  resetKey,
  buildingZoom,
  userLocation,
  locateKey,
}: {
  selected: DirectoryUniversity | null;
  resetKey: number;
  buildingZoom: BuildingZoomTarget | null;
  userLocation: UserGeoLocation | null;
  locateKey: number;
}) {
  const map = useMap();
  const prevResetKey = useRef(resetKey);
  const prevSelectedId = useRef<string | null>(null);
  const prevBuildingKey = useRef(buildingZoom?.key ?? 0);
  const prevLocateKey = useRef(locateKey);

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
        // Campus-level view: roads + building footprints become visible.
        map.flyTo([selected.latitude, selected.longitude], 16, { duration: 1.2 });
      }
    }
    if (!selected) prevSelectedId.current = null;
  }, [map, selected, resetKey]);

  useEffect(() => {
    if (buildingZoom && buildingZoom.key !== prevBuildingKey.current) {
      prevBuildingKey.current = buildingZoom.key;
      map.flyTo([buildingZoom.lat, buildingZoom.lng], 18, { duration: 1.4 });
    }
  }, [map, buildingZoom]);

  useEffect(() => {
    if (locateKey !== prevLocateKey.current) {
      prevLocateKey.current = locateKey;
      if (userLocation) {
        map.flyTo([userLocation.lat, userLocation.lng], 13, { duration: 1.2 });
      }
    }
  }, [map, locateKey, userLocation]);

  return null;
}

export default function UniversitiesMap({
  universities,
  selectedId,
  onSelect,
  resetKey,
  baseLayer,
  userLocation,
  locateKey,
  buildingZoom,
  onZoomToBuildings,
  route,
}: {
  universities: DirectoryUniversity[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  resetKey: number;
  baseLayer: MapBaseLayer;
  userLocation: UserGeoLocation | null;
  locateKey: number;
  buildingZoom: BuildingZoomTarget | null;
  onZoomToBuildings: (university: DirectoryUniversity) => void;
  route: RoadRoute | null;
}) {
  // Dev-only: make a missing CARTO API key obvious (watermarked tiles).
  useEffect(() => {
    warnIfCartoApiKeyMissing();
  }, []);

  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  const selectedForPopup = selectedId
    ? universities.find((uni) => uni.id === selectedId) ?? null
    : null;

  const routeForSelected =
    route && selectedId && route.universityId === selectedId ? route : null;

  const straightLine: [number, number][] =
    userLocation &&
    selectedForPopup &&
    selectedForPopup.latitude != null &&
    selectedForPopup.longitude != null
      ? [
          [userLocation.lat, userLocation.lng],
          [selectedForPopup.latitude, selectedForPopup.longitude],
        ]
      : [];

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
      minZoom={5}
      maxZoom={19}
      maxBounds={ZAMBIA_BOUNDS}
      maxBoundsViscosity={0.8}
      scrollWheelZoom
      className="h-full w-full"
      style={{ height: '100%', width: '100%' }}
    >
      {baseLayer === 'street' ? (
        <TileLayer
          key="street-carto-voyager"
          url={getCartoTileUrl(CARTO_VOYAGER_STYLE)}
          subdomains={CARTO_TILE_SUBDOMAINS}
          minZoom={CARTO_TILE_MIN_ZOOM}
          maxZoom={CARTO_TILE_MAX_ZOOM}
          maxNativeZoom={CARTO_TILE_MAX_NATIVE_ZOOM}
          attribution={CARTO_ATTRIBUTION}
        />
      ) : (
        <>
          <TileLayer
            key="satellite-esri"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={19}
            attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
          />
          <TileLayer
            key="satellite-labels"
            url={getCartoTileUrl(CARTO_VOYAGER_LABELS_STYLE)}
            subdomains={CARTO_TILE_SUBDOMAINS}
            minZoom={CARTO_TILE_MIN_ZOOM}
            maxZoom={CARTO_TILE_MAX_ZOOM}
            maxNativeZoom={CARTO_TILE_MAX_NATIVE_ZOOM}
            opacity={0.9}
            attribution={CARTO_ATTRIBUTION}
          />
        </>
      )}

      <MapController
        selected={selectedForPopup}
        resetKey={resetKey}
        buildingZoom={buildingZoom}
        userLocation={userLocation}
        locateKey={locateKey}
      />

      {/* Route to the selected university: OSRM road polyline when loaded,
          dashed straight line as the immediate/fallback rendering. */}
      {userLocation && selectedForPopup && straightLine.length === 2 && (
        <Polyline
          positions={routeForSelected ? routeForSelected.positions : straightLine}
          pathOptions={{
            color: '#3B82F6',
            weight: 4,
            opacity: 0.85,
            ...(routeForSelected && !routeForSelected.isFallback ? {} : { dashArray: '6 8' }),
          }}
        />
      )}

      {/* Live user location */}
      {userLocation && (
        <>
          <Circle
            center={[userLocation.lat, userLocation.lng]}
            radius={Math.max(userLocation.accuracy ?? 0, 25)}
            pathOptions={{ color: '#3B82F6', weight: 1, opacity: 0.5, fillColor: '#3B82F6', fillOpacity: 0.12 }}
          />
          <Marker
            position={[userLocation.lat, userLocation.lng]}
            icon={userLocationIcon}
            zIndexOffset={1000}
          >
            <Popup>
              <p className="font-sans text-sm font-bold text-slate-900">You are here</p>
              <p className="font-sans text-xs text-slate-500">
                Live location
                {userLocation.accuracy != null
                  ? ` · accuracy ±${Math.round(userLocation.accuracy)} m`
                  : ''}
              </p>
            </Popup>
          </Marker>
        </>
      )}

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
              <UniversityPopupContent
                university={uni}
                userLocation={userLocation}
                route={isSelected ? routeForSelected : null}
                onZoomToBuildings={onZoomToBuildings}
              />
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}

function UniversityPopupContent({
  university,
  userLocation,
  route,
  onZoomToBuildings,
}: {
  university: DirectoryUniversity;
  userLocation: UserGeoLocation | null;
  route: RoadRoute | null;
  onZoomToBuildings: (university: DirectoryUniversity) => void;
}) {
  const addressLine = university.address ?? [university.city, university.province].filter(Boolean).join(', ');

  const straightKm =
    userLocation && university.latitude != null && university.longitude != null
      ? haversineKm(userLocation, { lat: university.latitude, lng: university.longitude })
      : null;

  let distanceLine: string | null = null;
  if (route && !route.isFallback) {
    const drive = route.durationSeconds != null ? ` · ${formatDriveDuration(route.durationSeconds)}` : '';
    distanceLine = `${formatDistanceKm(route.distanceKm)}${drive}`;
  } else if (straightKm != null) {
    distanceLine = formatDistanceKm(straightKm);
  }

  return (
    <div className="min-w-56 font-sans">
      <div className="flex gap-3 p-1">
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
          {distanceLine && <p className="mt-1 text-xs font-semibold text-blue-600">{distanceLine}</p>}
        </div>
      </div>
      {university.latitude != null && university.longitude != null && (
        <div className="mt-2 flex flex-wrap gap-1.5 px-1 pb-1">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${university.latitude},${university.longitude}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-blue-500 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-600"
          >
            Directions →
          </a>
          <button
            type="button"
            onClick={() => onZoomToBuildings(university)}
            className="inline-flex items-center gap-1 rounded-md border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-50"
          >
            Zoom to Buildings
          </button>
        </div>
      )}
    </div>
  );
}
