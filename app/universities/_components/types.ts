export interface UserGeoLocation {
  lat: number;
  lng: number;
  accuracy: number | null;
}

export type MapBaseLayer = 'street' | 'satellite';

export interface RoadRoute {
  universityId: string;
  /** [lat, lng] pairs ready for Leaflet Polyline. */
  positions: [number, number][];
  distanceKm: number;
  durationSeconds: number | null;
  /** True when OSRM was unreachable and a straight line is shown instead. */
  isFallback: boolean;
}

export interface DirectoryUniversity {
  id: string;
  name: string;
  shortName: string | null;
  type: string;
  kindLabel: string;
  city: string | null;
  province: string | null;
  websiteUrl: string | null;
  imageUrl: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
}
