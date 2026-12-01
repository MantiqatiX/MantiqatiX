// Pure utility helpers for Google Maps Platform integration (Routes formatting, bounds & quota error detection)

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface MapBoundsLiteral {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface ComputedRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  originLabel: string;
  destinationLabel: string;
  travelMode: 'DRIVING' | 'WALKING';
}

/**
 * Formats a distance in meters into clean Arabic text (meters or kilometers).
 */
export function formatRouteDistanceArabic(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) {
    return 'أقل من 100 متر';
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} متر`;
  }
  const km = distanceMeters / 1000;
  return `${km >= 100 ? Math.round(km) : Number(km.toFixed(1))} كم`;
}

/**
 * Formats a route duration in milliseconds into clean Arabic minutes / hours text.
 */
export function formatRouteDurationArabic(durationMillis: number): string {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) {
    return 'أقل من دقيقة';
  }
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} دقيقة`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hourLabel = hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتان' : `${hours} ساعات`;
  if (minutes === 0) {
    return hourLabel;
  }
  return `${hourLabel} و ${minutes} دقيقة`;
}

/**
 * Detects genuine Google Maps Platform quota exhaustion errors while avoiding false positives
 * on standard empty results (ZERO_RESULTS, NOT_FOUND) or generic network hiccups.
 */
export function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;

  if (typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    if (obj.status === 429 || obj.code === 429) return true;
    const statusStr = String(obj.status || obj.code || '').toUpperCase();
    if (statusStr === 'RESOURCE_EXHAUSTED' || statusStr === 'OVER_QUERY_LIMIT') {
      return true;
    }
    if (obj.error && typeof obj.error === 'object') {
      const nestedStatus = String((obj.error as Record<string, unknown>).status || '').toUpperCase();
      if (nestedStatus === 'RESOURCE_EXHAUSTED' || nestedStatus === 'OVER_QUERY_LIMIT') {
        return true;
      }
    }
  }

  const text = err instanceof Error ? err.message : String(err);
  return (
    text.includes('OverQuotaMapError') ||
    text.includes('QuotaExceededError') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('RESOURCE_EXHAUSTED')
  );
}

/**
 * Dispatches the global app-level quota notice event when a genuine GMP quota error occurs.
 */
export function notifyGmpQuotaExceededIfApplicable(err: unknown): boolean {
  if (!isQuotaExceededError(err)) return false;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  return true;
}

/**
 * Computes a bounding box covering all valid geographic points.
 */
export function computeMapBoundsForCoordinates(points: LatLngPoint[]): MapBoundsLiteral | null {
  const valid = points.filter(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180
  );
  if (valid.length === 0) return null;

  let north = -90;
  let south = 90;
  let east = -180;
  let west = 180;

  for (const p of valid) {
    if (p.lat > north) north = p.lat;
    if (p.lat < south) south = p.lat;
    if (p.lng > east) east = p.lng;
    if (p.lng < west) west = p.lng;
  }

  // Add slight padding when all points coincide so fitBounds does not over-zoom
  if (Math.abs(north - south) < 0.005) {
    north += 0.01;
    south -= 0.01;
  }
  if (Math.abs(east - west) < 0.005) {
    east += 0.01;
    west -= 0.01;
  }

  return { north, south, east, west };
}

/**
 * Builds an official Google Maps external directions URL for one-tap turn-by-turn handoff.
 */
export function buildGoogleMapsDirectionsUrl(
  destination: LatLngPoint,
  origin?: LatLngPoint | null,
  travelMode: 'driving' | 'walking' = 'driving'
): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.lat},${destination.lng}`,
    travelmode: travelMode,
  });
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
