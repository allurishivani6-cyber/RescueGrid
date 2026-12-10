import { env } from '../config/env.js';
import { haversineKm } from '../utils/geo.js';

export interface RawRouteGeometry {
  provider: 'google_maps' | 'osrm' | 'haversine_fallback';
  label: string;
  distance_km: number;
  duration_minutes: number;
  coordinates: [number, number][];
}

function decodePolyline(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const dLng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dLng;

    coords.push([lat / 1e5, lng / 1e5]);
  }
  return coords;
}

function buildOffsetWaypoints(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
  offsetLat: number,
  offsetLng: number
): [number, number][] {
  const midLat = (lat1 + lat2) / 2 + offsetLat;
  const midLng = (lng1 + lng2) / 2 + offsetLng;
  return [
    [lat1, lng1],
    [(lat1 + midLat) / 2, (lng1 + midLng) / 2],
    [midLat, midLng],
    [(midLat + lat2) / 2, (midLng + lng2) / 2],
    [lat2, lng2],
  ];
}

export async function fetchCandidateGeometries(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  skipExternal = false
): Promise<RawRouteGeometry[]> {
  if (!skipExternal && env.googleMapsConfigured) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      // Modern Google Routes API v2
      const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
          'X-Goog-FieldMask':
            'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.description',
        },
        body: JSON.stringify({
          origin: { location: { latLng: { latitude: originLat, longitude: originLng } } },
          destination: { location: { latLng: { latitude: destLat, longitude: destLng } } },
          travelMode: 'DRIVE',
          computeAlternativeRoutes: true,
        }),
      });
      clearTimeout(timeout);

      if (res.ok) {
        const json = (await res.json()) as {
          routes?: Array<{
            description?: string;
            distanceMeters?: number;
            duration?: string;
            polyline?: { encodedPolyline?: string };
          }>;
        };
        if (json.routes && json.routes.length > 0) {
          return json.routes.slice(0, 3).map((r, idx) => {
            const distKm = Math.round(((r.distanceMeters ?? 5000) / 1000) * 100) / 100;
            const durationSec = r.duration ? parseInt(r.duration.replace('s', ''), 10) : 900;
            const durMin = Math.max(5, Math.round(durationSec / 60));
            const coords = r.polyline?.encodedPolyline
              ? decodePolyline(r.polyline.encodedPolyline)
              : ([[originLat, originLng], [destLat, destLng]] as [number, number][]);

            return {
              provider: 'google_maps',
              label: r.description
                ? `Google Maps: ${r.description}`
                : idx === 0
                ? 'Google Maps Primary Route'
                : `Google Maps Alternative #${idx}`,
              distance_km: distKm,
              duration_minutes: durMin,
              coordinates: coords,
            };
          });
        }
      }
    } catch {
      clearTimeout(timeout);
    }
  }

  if (!skipExternal) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson&alternatives=true`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const json = (await res.json()) as {
          code?: string;
          routes?: Array<{
            distance: number;
            duration: number;
            geometry?: { coordinates?: Array<[number, number]> };
          }>;
        };
        if (json.code === 'Ok' && json.routes && json.routes.length > 0) {
          return json.routes.slice(0, 3).map((r, idx) => ({
            provider: 'osrm',
            label: idx === 0 ? 'OSRM Primary Corridor' : `OSRM Alternative #${idx}`,
            distance_km: Math.round((r.distance / 1000) * 100) / 100,
            duration_minutes: Math.max(5, Math.round(r.duration / 60)),
            coordinates: (r.geometry?.coordinates || [[originLng, originLat], [destLng, destLat]]).map(
              ([lng, lat]) => [lat, lng] as [number, number]
            ),
          }));
        }
      }
    } catch {
      clearTimeout(timeout);
    }
  }

  // Deterministic geometric fallback (Haversine corridor + northern/southern bypass alternatives)
  const straightKm = Math.max(1.2, haversineKm(originLat, originLng, destLat, destLng));
  const primaryKm = Math.round(straightKm * 1.24 * 100) / 100;
  const alt1Km = Math.round(straightKm * 1.42 * 100) / 100;
  const alt2Km = Math.round(straightKm * 1.55 * 100) / 100;

  return [
    {
      provider: 'haversine_fallback',
      label: 'Direct Arterial Corridor (Estimated)',
      distance_km: primaryKm,
      duration_minutes: Math.max(8, Math.round((primaryKm / 28) * 60)),
      coordinates: buildOffsetWaypoints(originLat, originLng, destLat, destLng, 0.003, -0.002),
    },
    {
      provider: 'haversine_fallback',
      label: 'Northern Bypass Alternative (Estimated)',
      distance_km: alt1Km,
      duration_minutes: Math.max(10, Math.round((alt1Km / 30) * 60)),
      coordinates: buildOffsetWaypoints(originLat, originLng, destLat, destLng, 0.016, 0.012),
    },
    {
      provider: 'haversine_fallback',
      label: 'Outer Ring Diversion (Estimated)',
      distance_km: alt2Km,
      duration_minutes: Math.max(12, Math.round((alt2Km / 32) * 60)),
      coordinates: buildOffsetWaypoints(originLat, originLng, destLat, destLng, -0.018, 0.014),
    },
  ];
}
