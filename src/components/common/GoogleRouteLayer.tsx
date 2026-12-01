import React, { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { LatLngPoint, notifyGmpQuotaExceededIfApplicable } from '../../utils/googleMapsHelpers';

export interface RouteComputedResult {
  distanceMeters: number;
  durationMillis: number;
}

interface GoogleRouteLayerProps {
  origin: LatLngPoint | null;
  destination: LatLngPoint | null;
  travelMode: 'DRIVING' | 'WALKING';
  onRouteComputed?: (result: RouteComputedResult | null) => void;
  onRouteLoading?: (loading: boolean) => void;
  onRouteError?: (error: string | null) => void;
}

/**
 * Modern Routes API renderer via Maps JS SDK `Route.computeRoutes()` + `createPolylines()`.
 * Strictly replaces deprecated DirectionsService / DirectionsRenderer.
 * Reference: https://developers.google.com/maps/documentation/javascript/routes?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
export const GoogleRouteLayer: React.FC<GoogleRouteLayerProps> = ({
  origin,
  destination,
  travelMode,
  onRouteComputed,
  onRouteLoading,
  onRouteError,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    // Cleanup any previously rendered route polylines
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!map || !routesLib || !origin || !destination) {
      onRouteComputed?.(null);
      onRouteError?.(null);
      onRouteLoading?.(false);
      return;
    }

    let cancelled = false;
    onRouteLoading?.(true);
    onRouteError?.(null);

    const routeClass = (routesLib as unknown as { Route?: { computeRoutes: (req: unknown) => Promise<{ routes?: any[] }> } }).Route;
    if (!routeClass || typeof routeClass.computeRoutes !== 'function') {
      onRouteLoading?.(false);
      onRouteError?.('خدمة المسارات غير متاحة مؤقتاً.');
      return;
    }

    routeClass
      .computeRoutes({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      })
      .then((response) => {
        if (cancelled) return;
        onRouteLoading?.(false);
        const primaryRoute = response?.routes?.[0];
        if (!primaryRoute) {
          onRouteComputed?.(null);
          onRouteError?.('لم يتم العثور على مسار بين النقطتين.');
          return;
        }

        if (typeof primaryRoute.createPolylines === 'function') {
          const createdPolylines: google.maps.Polyline[] = primaryRoute.createPolylines() || [];
          createdPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor: travelMode === 'WALKING' ? '#0284c7' : '#059669',
              strokeOpacity: 0.92,
              strokeWeight: 6,
            });
            polyline.setMap(map);
          });
          polylinesRef.current = createdPolylines;
        }

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 64);
        }

        onRouteComputed?.({
          distanceMeters: Number(primaryRoute.distanceMeters) || 0,
          durationMillis: Number(primaryRoute.durationMillis) || 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        onRouteLoading?.(false);
        onRouteComputed?.(null);
        const isQuota = notifyGmpQuotaExceededIfApplicable(err);
        onRouteError?.(
          isQuota
            ? 'تم بلوغ الحد اليومي لخدمة حساب المسارات حالياً.'
            : 'تعذر حساب المسار حالياً، يرجى المحاولة مرة أخرى.'
        );
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [map, routesLib, origin?.lat, origin?.lng, destination?.lat, destination?.lng, travelMode]);

  return null;
};
