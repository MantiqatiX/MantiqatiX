import React, { useState, useCallback } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { Business } from '../../types';
import { resolveBusinessCoordinates, EGYPT_GOVERNORATES_MAP } from '../../utils/geoCoordinates';
import {
  buildGoogleMapsDirectionsUrl,
  formatRouteDistanceArabic,
  formatRouteDurationArabic,
  LatLngPoint,
} from '../../utils/googleMapsHelpers';
import { GoogleRouteLayer, RouteComputedResult } from '../common/GoogleRouteLayer';
import {
  MapPin,
  Navigation,
  ExternalLink,
  Car,
  Footprints,
  Loader2,
  X,
  CheckCircle2,
  LocateFixed,
} from 'lucide-react';

interface BusinessStorefrontMapCardProps {
  business: Business;
  onClose?: () => void;
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

export const BusinessStorefrontMapCard: React.FC<BusinessStorefrontMapCardProps> = ({
  business,
  onClose,
}) => {
  const coords = resolveBusinessCoordinates(business);
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);
  const [originPoint, setOriginPoint] = useState<LatLngPoint | null>(null);
  const [originLabel, setOriginLabel] = useState<string>('');
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [routeResult, setRouteResult] = useState<RouteComputedResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  const handleRequestDirectionsFromUserLocation = useCallback(() => {
    setInfoOpen(false);
    setRouteError(null);
    const govFallback =
      EGYPT_GOVERNORATES_MAP[business.governorate]?.center || { lat: 30.0444, lng: 31.2357 };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setGeoLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGeoLoading(false);
          setOriginPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setOriginLabel('موقعي الحالي (GPS)');
        },
        () => {
          setGeoLoading(false);
          setOriginPoint({ lat: govFallback.lat, lng: govFallback.lng });
          setOriginLabel(`مركز محافظة ${business.governorate || 'القاهرة'}`);
        },
        { timeout: 6000, enableHighAccuracy: false }
      );
    } else {
      setOriginPoint({ lat: govFallback.lat, lng: govFallback.lng });
      setOriginLabel(`مركز محافظة ${business.governorate || 'القاهرة'}`);
    }
  }, [business.governorate]);

  const externalDirectionsUrl =
    business.googleMapsUrl ||
    buildGoogleMapsDirectionsUrl(
      coords,
      originPoint,
      travelMode === 'WALKING' ? 'walking' : 'driving'
    );

  return (
    <section
      aria-label={`موقع ${business.name} على خرائط Google`}
      data-testid="business-storefront-google-map"
      className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden mt-4"
      dir="rtl"
    >
      {/* Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black truncate">
              موقع {business.name} على خرائط Google
            </h3>
            <p className="text-[11px] text-slate-300 truncate">
              {business.governorate} • {business.markaz} {business.address ? `— ${business.address}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleRequestDirectionsFromUserLocation}
            disabled={geoLoading || routeLoading}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-black px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {geoLoading || routeLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Navigation className="w-3.5 h-3.5" />
            )}
            <span>احسب المسار للنشاط</span>
          </button>

          <a
            href={externalDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>فتح في خرائط Google</span>
          </a>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق خريطة النشاط"
              className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Live Route Summary Bar */}
      {(originPoint || routeError) && (
        <div className="px-4 sm:px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <LocateFixed className="w-4 h-4 text-emerald-700 shrink-0" />
            <span className="font-bold text-slate-700">الانطلاق: {originLabel}</span>
            {routeResult && (
              <span className="bg-emerald-600 text-white font-black px-2.5 py-0.5 rounded-lg">
                {formatRouteDistanceArabic(routeResult.distanceMeters)} •{' '}
                {formatRouteDurationArabic(routeResult.durationMillis)}
              </span>
            )}
            {routeError && <span className="text-amber-800 font-bold">{routeError}</span>}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTravelMode('DRIVING')}
              className={`px-2.5 py-1 rounded-lg font-black text-[11px] flex items-center gap-1 cursor-pointer border ${
                travelMode === 'DRIVING'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <Car className="w-3.5 h-3.5" />
              <span>بالسيارة</span>
            </button>
            <button
              type="button"
              onClick={() => setTravelMode('WALKING')}
              className={`px-2.5 py-1 rounded-lg font-black text-[11px] flex items-center gap-1 cursor-pointer border ${
                travelMode === 'WALKING'
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>مشياً</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOriginPoint(null);
                setRouteResult(null);
                setRouteError(null);
              }}
              className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 text-[11px] font-bold cursor-pointer"
            >
              مسح المسار
            </button>
          </div>
        </div>
      )}

      {/* Map Canvas (Explicit height required per CF2) */}
      <div className="w-full h-[340px] relative bg-slate-100">
        {GOOGLE_MAPS_API_KEY ? (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={coords}
            defaultZoom={15}
            gestureHandling="greedy"
            streetViewControl={true}
            mapTypeControl={true}
            fullscreenControl={true}
            className="w-full h-full"
          >
            <AdvancedMarker
              ref={markerRef}
              position={coords}
              title={business.name}
              onClick={() => setInfoOpen(true)}
            >
              <div className="relative flex flex-col items-center cursor-pointer">
                <div className="w-10 h-10 rounded-2xl bg-emerald-600 border-2 border-white shadow-lg flex items-center justify-center overflow-hidden">
                  {business.logoUrl ? (
                    <img
                      src={business.logoUrl}
                      alt={business.name}
                      className="w-7 h-7 rounded-xl object-cover bg-white"
                    />
                  ) : (
                    <MapPin className="w-5 h-5 text-white" />
                  )}
                </div>
                <div className="w-2.5 h-2.5 -mt-1 rotate-45 bg-emerald-600 border-r border-b border-white" />
              </div>
            </AdvancedMarker>

            {infoOpen && marker && (
              <InfoWindow
                anchor={marker}
                maxWidth={270}
                onCloseClick={() => setInfoOpen(false)}
              >
                <div className="text-right font-sans p-1 space-y-1.5" dir="rtl">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-slate-900 text-xs">{business.name}</span>
                    {business.isVerified && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {business.governorate} • {business.markaz}
                  </p>
                  {business.workingHours && (
                    <p className="text-[10px] text-emerald-700 font-bold">
                      مواعيد العمل: {business.workingHours}
                    </p>
                  )}
                </div>
              </InfoWindow>
            )}

            <GoogleRouteLayer
              origin={originPoint}
              destination={coords}
              travelMode={travelMode}
              onRouteComputed={setRouteResult}
              onRouteLoading={setRouteLoading}
              onRouteError={setRouteError}
            />
          </GoogleMap>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-slate-600">
            <MapPin className="w-8 h-8 text-emerald-600" />
            <p className="text-xs font-bold">
              خريطة Google غير مفعلة حالياً لعدم توفر مفتاح التشغيل.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
