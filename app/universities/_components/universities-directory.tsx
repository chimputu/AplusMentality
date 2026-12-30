'use client';
import { Button } from '@/components/ui/button';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCcw,
} from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';
import { formatDistanceKm, haversineKm } from '@/lib/geo/distance';
import { cn } from '@/lib/utils';
import type {
  DirectoryUniversity,
  MapBaseLayer,
  RoadRoute,
  UserGeoLocation,
} from './types';
import type { BuildingZoomTarget } from './universities-map';
import { getUniversityLogoSrc } from './university-logos';

const UniversitiesMap = dynamic(() => import('./universities-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-sm text-muted-foreground dark:bg-slate-900 dark:text-muted-foreground">
      Loading map…
    </div>
  ),
});

const ALL_CITIES = 'All Universities';
const FEATURED_CITY_ORDER = ['Lusaka', 'Kitwe', 'Kabwe'];

type LocationStatus = 'idle' | 'watching' | 'denied' | 'unsupported';

export default function UniversitiesDirectory({
  universities,
}: {
  universities: DirectoryUniversity[];
}) {
  const [search, setSearch] = useState('');
  const [city, setCity] = useState<string>(ALL_CITIES);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'cards' | 'map'>('cards');
  const [resetKey, setResetKey] = useState(0);
  const [baseLayer, setBaseLayer] = useState<MapBaseLayer>('street');
  const [sortNearest, setSortNearest] = useState(false);

  // Live geolocation (watchPosition)
  const [userLocation, setUserLocation] = useState<UserGeoLocation | null>(null);
  const [locStatus, setLocStatus] = useState<LocationStatus>('idle');
  const [locateKey, setLocateKey] = useState(0);
  const watchIdRef = useRef<number | null>(null);
  const pendingLocateRef = useRef(false);

  const [buildingZoom, setBuildingZoom] = useState<BuildingZoomTarget | null>(null);
  // OSRM road route only; the straight-line fallback is derived during render.
  const [roadRoute, setRoadRoute] = useState<RoadRoute | null>(null);

  useEffect(
    () => () => {
      if (watchIdRef.current != null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    },
    [],
  );

  const startWatching = () => {
    if (watchIdRef.current != null) return;
    if (!('geolocation' in navigator)) {
      setLocStatus('unsupported');
      pendingLocateRef.current = false;
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setUserLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
        });
        setLocStatus('watching');
        if (pendingLocateRef.current) {
          pendingLocateRef.current = false;
          setLocateKey((key) => key + 1);
        }
      },
      () => {
        setLocStatus('denied');
        pendingLocateRef.current = false;
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    watchIdRef.current = watchId;
  };

  const handleLocateMe = () => {
    if (!('geolocation' in navigator)) {
      setLocStatus('unsupported');
      return;
    }
    if (userLocation) {
      setLocateKey((key) => key + 1);
      return;
    }
    pendingLocateRef.current = true;
    startWatching();
  };

  const cities = useMemo(() => {
    const present = new Set<string>();
    for (const uni of universities) {
      if (uni.city) present.add(uni.city);
    }
    const featured = FEATURED_CITY_ORDER.filter((name) => present.has(name));
    const rest = [...present].filter((name) => !FEATURED_CITY_ORDER.includes(name)).sort();
    return [ALL_CITIES, ...featured, ...rest];
  }, [universities]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return universities.filter((uni) => {
      if (city !== ALL_CITIES && uni.city !== city) return false;
      if (!query) return true;
      const haystack = [uni.name, uni.shortName ?? '', uni.city ?? '', uni.province ?? '']
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [universities, search, city]);

  const distances = useMemo(() => {
    const map = new Map<string, number>();
    if (!userLocation) return map;
    for (const uni of universities) {
      if (uni.latitude != null && uni.longitude != null) {
        map.set(uni.id, haversineKm(userLocation, { lat: uni.latitude, lng: uni.longitude }));
      }
    }
    return map;
  }, [universities, userLocation]);

  const displayList = useMemo(() => {
    if (!sortNearest || !userLocation) return filtered;
    return [...filtered].sort(
      (a, b) => (distances.get(a.id) ?? Infinity) - (distances.get(b.id) ?? Infinity),
    );
  }, [filtered, sortNearest, userLocation, distances]);

  const pinned = useMemo(
    () => filtered.filter((uni) => uni.latitude != null && uni.longitude != null),
    [filtered],
  );

  const selected = universities.find((uni) => uni.id === selectedId) ?? null;
  const selectedLat = selected?.latitude ?? null;
  const selectedLng = selected?.longitude ?? null;

  // Road route (OSRM) to the selected university. The dashed straight-line
  // fallback is derived during render below, so this effect only stores the
  // fetched road route (and aborting handles stale responses).
  useEffect(() => {
    if (!selectedId || !userLocation || selectedLat == null || selectedLng == null) return;
    const controller = new AbortController();
    const straightKm = haversineKm(userLocation, { lat: selectedLat, lng: selectedLng });

    fetch(
      `https://router.project-osrm.org/route/v1/driving/${userLocation.lng},${userLocation.lat};${selectedLng},${selectedLat}?overview=full&geometries=geojson`,
      { signal: controller.signal },
    )
      .then((res) => {
        if (!res.ok) throw new Error(`OSRM ${res.status}`);
        return res.json();
      })
      .then((data: { routes?: Array<{ distance?: number; duration?: number; geometry?: { coordinates?: [number, number][] } }> }) => {
        const osrmRoute = data?.routes?.[0];
        const coords = osrmRoute?.geometry?.coordinates;
        if (!osrmRoute || !Array.isArray(coords) || coords.length < 2) return;
        setRoadRoute({
          universityId: selectedId,
          positions: coords.map((coord) => [coord[1], coord[0]] as [number, number]),
          distanceKm: typeof osrmRoute.distance === 'number' ? osrmRoute.distance / 1000 : straightKm,
          durationSeconds: typeof osrmRoute.duration === 'number' ? osrmRoute.duration : null,
          isFallback: false,
        });
      })
      .catch(() => {
        // Keep showing the derived straight-line fallback.
      });

    return () => controller.abort();
    // userLocation changes on every GPS fix — refetch keeps the route live.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selectedLat, selectedLng, userLocation?.lat, userLocation?.lng]);

  const effectiveRoute: RoadRoute | null =
    roadRoute && selectedId && roadRoute.universityId === selectedId
      ? roadRoute
      : selectedId && userLocation && selectedLat != null && selectedLng != null
        ? {
            universityId: selectedId,
            positions: [
              [userLocation.lat, userLocation.lng],
              [selectedLat, selectedLng],
            ],
            distanceKm: haversineKm(userLocation, { lat: selectedLat, lng: selectedLng }),
            durationSeconds: null,
            isFallback: true,
          }
        : null;

  const handleSelectFromCard = (id: string) => {
    setSelectedId(id);
    setMobileView('map');
  };

  const handleZoomToBuildings = (uni: DirectoryUniversity) => {
    if (uni.latitude == null || uni.longitude == null) return;
    setSelectedId(uni.id);
    setBaseLayer('satellite');
    setBuildingZoom({ id: uni.id, key: Date.now(), lat: uni.latitude, lng: uni.longitude });
  };

  const mapNode = (
    <div className="relative h-full w-full">
      <UniversitiesMap
        universities={pinned}
        selectedId={selectedId}
        onSelect={setSelectedId}
        resetKey={resetKey}
        baseLayer={baseLayer}
        userLocation={userLocation}
        locateKey={locateKey}
        buildingZoom={buildingZoom}
        onZoomToBuildings={handleZoomToBuildings}
        route={effectiveRoute}
      />
      <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-2">
        <div
          className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900"
          role="group"
          aria-label="Map style"
        >
          {(
            [
              { value: 'street', label: 'Street' },
              { value: 'satellite', label: 'Satellite' },
            ] as { value: MapBaseLayer; label: string }[]
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={baseLayer === option.value}
              onClick={() => setBaseLayer(option.value)}
              className={cn(
                'min-h-9 rounded-lg px-3 text-sm font-medium transition',
                baseLayer === option.value
                  ? 'bg-primary text-white'
                  : 'text-muted-foreground hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleLocateMe}
          aria-pressed={userLocation != null}
          className={cn(
            'inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium shadow-sm transition',
            userLocation
              ? 'border-primary bg-primary text-white hover:bg-primary'
              : 'border-slate-200 bg-white text-foreground hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
          )}
        >
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          Locate Me
        </button>
        <Button variant="outline" className="gap-1.5" type="button" onClick={() => { setSelectedId(null); setResetKey((value) => value + 1); }}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset View
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Search + city pills */}
      <div className="space-y-4">
        <div className="mx-auto w-full max-w-xl">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search universities, cities, or codes..."
            aria-label="Search universities, cities, or codes"
          />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Filter by city">
          {cities.map((name) => {
            const active = city === name;
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                onClick={() => setCity(name)}
                className={cn(
                  'min-h-10 rounded-full border px-4 text-sm font-medium transition',
                  active
                    ? 'border-primary/30 bg-primary-light text-primary dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 bg-white text-muted-foreground hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
                )}
              >
                {name}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={sortNearest}
            disabled={!userLocation}
            title={userLocation ? undefined : 'Enable location to sort by nearest'}
            onClick={() => setSortNearest((value) => !value)}
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition',
              sortNearest && userLocation
                ? 'border-primary bg-primary text-white'
                : 'border-slate-200 bg-white text-muted-foreground hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
              !userLocation && 'cursor-not-allowed opacity-50 hover:border-slate-200 dark:hover:border-slate-700',
            )}
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
            Nearest to Me
          </button>
        </div>
        {(locStatus === 'denied' || locStatus === 'unsupported') && (
          <p className="flex justify-center" role="status">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-amber-50 px-3 py-1.5 text-xs font-medium text-warning dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              Enable location to see live distance
            </span>
          </p>
        )}
      </div>

      {/* Mobile toggle */}
      <div className="flex justify-center lg:hidden">
        <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900" role="group" aria-label="View mode">
          {(
            [
              { value: 'cards', label: 'Cards' },
              { value: 'map', label: 'Map' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={mobileView === option.value}
              onClick={() => setMobileView(option.value)}
              className={cn(
                'min-h-10 rounded-lg px-5 text-sm font-medium transition',
                mobileView === option.value
                  ? 'bg-primary text-white'
                  : 'text-muted-foreground hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <Building2 className="mx-auto mb-4 h-12 w-12 text-slate-300" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-foreground">
            No universities match your search
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a different name, code, or city.
          </p>
          <Button variant="default" className="mt-5" type="button" onClick={() => { setSearch(''); setCity(ALL_CITIES); }}>
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Cards column */}
          <div
            className={cn(
              'gap-5 sm:grid-cols-2 lg:col-span-7',
              mobileView === 'map' ? 'hidden lg:grid' : 'grid',
            )}
          >
            {displayList.map((uni) => {
              const isSelected = uni.id === selectedId;
              const distanceKm = distances.get(uni.id);
              return (
                <article
                  key={uni.id}
                  onClick={() => setSelectedId(uni.id)}
                  className={cn(
                    'cursor-pointer overflow-hidden rounded-2xl border bg-white shadow-sm transition dark:bg-slate-900',
                    isSelected
                      ? 'border-blue-400 ring-2 ring-blue-100 dark:ring-blue-950'
                      : 'border-slate-200 hover:border-blue-300 dark:border-slate-800',
                  )}
                >
                  <div className="relative">
                    {uni.imageUrl ? (
                      <Image
                        src={uni.imageUrl}
                        alt={`${uni.name} campus`}
                        width={800}
                        height={500}
                        className="aspect-[16/10] w-full object-cover"
                      />
                    ) : (
                      <div className="flex aspect-[16/10] w-full items-center justify-center bg-gradient-to-br from-blue-100 via-slate-100 to-blue-50 dark:from-blue-950 dark:via-slate-900 dark:to-slate-800">
                        <Building2 className="h-14 w-14 text-blue-300 dark:text-primary" aria-hidden="true" />
                      </div>
                    )}
                    {uni.shortName && (
                      <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-xs font-bold tracking-wide text-slate-800 shadow-sm">
                        {uni.shortName}
                      </span>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-center gap-2.5">
                      {(() => {
                        const logoSrc = getUniversityLogoSrc(uni.name, uni.shortName);
                        return logoSrc ? (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-white p-1 shadow-xs">
                            <Image
                              src={logoSrc}
                              alt={`${uni.name} emblem`}
                              width={24}
                              height={24}
                              className="h-6 w-6 object-contain"
                            />
                          </div>
                        ) : null;
                      })()}
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-foreground">{uni.name}</h3>
                        <p className="mt-0.5 text-sm text-muted-foreground">{uni.kindLabel}</p>
                      </div>
                    </div>
                    {uni.city && (
                      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        {uni.city}
                        {uni.province && uni.province !== uni.city ? `, ${uni.province}` : ''}
                      </p>
                    )}
                    {distanceKm != null && (
                      <p className="mt-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary-light px-2 py-0.5 text-xs font-semibold text-primary dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
                          <Navigation className="h-3 w-3" aria-hidden="true" />
                          {formatDistanceKm(distanceKm)}
                        </span>
                      </p>
                    )}
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={(event) => {
                          event.stopPropagation();
                          handleSelectFromCard(uni.id);
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary transition hover:text-primary dark:text-primary"
                      >
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        Show on Map
                      </button>
                      {uni.websiteUrl && (
                        <a
                          href={uni.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Visit ${uni.name} official website`}
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-primary transition hover:text-primary dark:text-primary"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          Website
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Map column */}
          <div
            className={cn(
              'lg:col-span-5',
              mobileView === 'cards' ? 'hidden lg:block' : 'block',
            )}
          >
            <div className="h-[70vh] min-h-[500px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm lg:sticky lg:top-24 lg:h-[calc(100dvh-8rem)] dark:border-slate-800">
              {mapNode}
            </div>
            {selected && (
              <p className="sr-only" aria-live="polite">
                Showing {selected.name} on the map
              </p>
            )}
          </div>
        </div>
      )}

      {/* CTA */}
      <section className="pb-4 pt-2 text-center">
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-xl font-bold text-foreground">
            Don&apos;t see your institution?
          </h3>
          <p className="mt-2 text-muted-foreground">
            We are actively expanding our network. Sign up to get notified when your university joins.
          </p>
          <Link
            href="/sign-up"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-white transition hover:bg-primary"
          >
            Sign up now
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
