import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { Business, FunctionalGroup, FunctionalGroupId } from '../../types';
import {
  resolveBusinessCoordinates,
  calculateGovernorateStats,
  EGYPT_GOVERNORATES_MAP,
  DEFAULT_EGYPT_CENTER,
  DEFAULT_EGYPT_ZOOM,
} from '../../utils/geoCoordinates';
import {
  buildGoogleMapsDirectionsUrl,
  computeMapBoundsForCoordinates,
  formatRouteDistanceArabic,
  formatRouteDurationArabic,
  LatLngPoint,
} from '../../utils/googleMapsHelpers';
import {
  GooglePlacesSearchInput,
  SelectedGooglePlaceResult,
} from './GooglePlacesSearchInput';
import { GoogleRouteLayer, RouteComputedResult } from './GoogleRouteLayer';
import {
  MapPin,
  Search,
  Maximize2,
  Minimize2,
  RotateCcw,
  Building2,
  CheckCircle2,
  X,
  Compass,
  ArrowUpRight,
  Navigation,
  LocateFixed,
  Car,
  Footprints,
  ExternalLink,
  Layers,
  Loader2,
} from 'lucide-react';

interface InteractiveGovernoratesMapProps {
  businesses: Business[];
  functionalGroups: FunctionalGroup[];
  onSelectBusiness: (business: Business) => void;
  selectedGovFilter?: string;
  onGovChange?: (gov: string) => void;
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

const SECTOR_PIN_COLORS: Record<FunctionalGroupId | string, { bg: string; border: string; text: string }> = {
  healthcare: { bg: '#10b981', border: '#059669', text: '#ffffff' },
  dining: { bg: '#f59e0b', border: '#d97706', text: '#ffffff' },
  retail: { bg: '#3b82f6', border: '#2563eb', text: '#ffffff' },
  services: { bg: '#8b5cf6', border: '#7c3aed', text: '#ffffff' },
  crafts_maintenance: { bg: '#ea580c', border: '#c2410c', text: '#ffffff' },
  education_training: { bg: '#6366f1', border: '#4f46e5', text: '#ffffff' },
  real_estate: { bg: '#14b8a6', border: '#0d9488', text: '#ffffff' },
  tourism_hotels: { bg: '#06b6d4', border: '#0891b2', text: '#ffffff' },
  transport_logistics: { bg: '#f43f5e', border: '#e11d48', text: '#ffffff' },
  agriculture_livestock: { bg: '#65a30d', border: '#4d7c0f', text: '#ffffff' },
  technology_software: { bg: '#0284c7', border: '#0369a1', text: '#ffffff' },
  sports_fitness: { bg: '#eab308', border: '#ca8a04', text: '#ffffff' },
  events_entertainment: { bg: '#ec4899', border: '#db2777', text: '#ffffff' },
  legal_financial: { bg: '#78350f', border: '#542307', text: '#ffffff' },
  industrial_manufacturing: { bg: '#334155', border: '#1e293b', text: '#ffffff' },
};

interface CameraTarget {
  center: LatLngPoint;
  zoom: number;
  bounds?: google.maps.LatLngBounds | { north: number; south: number; east: number; west: number } | null;
  nonce: number;
}

/**
 * Declarative bridge for imperative camera transitions via useMap().
 */
const MapCameraController: React.FC<{ target: CameraTarget | null }> = ({ target }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    if (target.bounds) {
      map.fitBounds(target.bounds, 48);
    } else {
      map.panTo(target.center);
      map.setZoom(target.zoom);
    }
  }, [map, target]);

  return null;
};

interface BusinessPinMarkerProps {
  business: Business;
  coords: LatLngPoint;
  isSelected: boolean;
  onSelectPin: (biz: Business) => void;
  onCloseInfo: () => void;
  onVisitStorefront: (biz: Business) => void;
  onStartDirections: (biz: Business) => void;
}

/**
 * Modern AdvancedMarker + anchored InfoWindow for each MantiqatiX business.
 * Strictly adheres to zero-legacy mandate (uses AdvancedMarker + useAdvancedMarkerRef).
 */
const BusinessPinMarker: React.FC<BusinessPinMarkerProps> = ({
  business,
  coords,
  isSelected,
  onSelectPin,
  onCloseInfo,
  onVisitStorefront,
  onStartDirections,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const colors = SECTOR_PIN_COLORS[business.functionalGroupId] || {
    bg: '#0f766e',
    border: '#115e59',
    text: '#ffffff',
  };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={coords}
        title={business.name}
        zIndex={isSelected ? 50 : 10}
        onClick={() => onSelectPin(business)}
      >
        <div className="relative flex flex-col items-center cursor-pointer group">
          <div
            className={`relative w-9 h-9 rounded-2xl flex items-center justify-center shadow-md border-2 transition-transform group-hover:scale-110 ${
              isSelected ? 'scale-115 ring-4 ring-amber-400/40' : ''
            }`}
            style={{
              backgroundColor: colors.bg,
              borderColor: isSelected ? '#f59e0b' : colors.border,
            }}
          >
            {business.logoUrl ? (
              <img
                src={business.logoUrl}
                alt={business.name}
                className="w-6 h-6 rounded-xl object-cover bg-white"
              />
            ) : (
              <MapPin className="w-4 h-4 text-white" />
            )}
            {business.isVerified && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 border border-white flex items-center justify-center text-[8px] font-black text-slate-950 shadow">
                ✓
              </span>
            )}
          </div>
          <div
            className="w-2 h-2 -mt-0.5 rotate-45 border-r border-b"
            style={{
              backgroundColor: colors.bg,
              borderColor: isSelected ? '#f59e0b' : colors.border,
            }}
          />
          <div
            className={`transition-opacity duration-150 bg-slate-950/95 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-lg mt-0.5 whitespace-nowrap pointer-events-none border border-slate-700/60 max-w-[140px] truncate text-center ${
              isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {business.name}
          </div>
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={300}
          onCloseClick={onCloseInfo}
        >
          <div className="w-[244px] max-w-full overflow-hidden font-sans text-right select-none" dir="rtl">
            <div className="relative h-24 w-full bg-slate-900 rounded-xl overflow-hidden mb-2.5">
              <img
                src={business.coverUrl || business.logoUrl}
                alt={business.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
              <span className="absolute top-2 right-2 bg-slate-900/90 text-white text-[10px] font-black px-2 py-0.5 rounded-full border border-slate-700">
                {business.category}
              </span>
              {business.isVerified && (
                <span className="absolute top-2 left-2 bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full shadow">
                  موثق ✓
                </span>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <img
                  src={business.logoUrl}
                  alt={business.name}
                  className="w-9 h-9 rounded-xl object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="font-black text-slate-900 text-xs leading-tight truncate">
                    {business.name}
                  </h4>
                  <p className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                    📍 {business.governorate} • {business.markaz}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                {business.bio || 'نشاط تجاري معتمد مسجل في منصة MantiqatiX.'}
              </p>

              <div className="text-[11px] text-slate-600 bg-slate-50 px-2 py-1.5 rounded-xl flex items-center justify-between gap-2 border border-slate-100">
                <span className="font-bold text-slate-700 shrink-0">مواعيد العمل:</span>
                <span className="truncate">{business.workingHours || 'يومياً: 9 ص - 10 م'}</span>
              </div>

              <div className="pt-1 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onVisitStorefront(business)}
                  className="flex-1 min-w-0 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] py-1.5 px-2 rounded-xl shadow-xs flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>زيارة النشاط</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartDirections(business)}
                  className="shrink-0 bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-[11px] py-1.5 px-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                  title="حساب المسار المباشر عبر Google Routes"
                >
                  <Navigation className="w-3.5 h-3.5 shrink-0" />
                  <span>رسم المسار</span>
                </button>
              </div>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const InteractiveGovernoratesMap: React.FC<InteractiveGovernoratesMapProps> = ({
  businesses,
  functionalGroups,
  onSelectBusiness,
  selectedGovFilter = 'all',
  onGovChange,
}) => {
  // Filter & layout state
  const [activeGov, setActiveGov] = useState<string>(
    selectedGovFilter === 'all' ? '' : selectedGovFilter
  );
  const [activeSector, setActiveSector] = useState<string>('all');
  const [mapSearchQuery, setMapSearchQuery] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [selectedPinBizId, setSelectedPinBizId] = useState<string | null>(null);
  const [showSidePanel, setShowSidePanel] = useState<boolean>(true);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');

  // Camera, Google Places search pin, GPS origin, and Routes API state
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);
  const [searchedPlace, setSearchedPlace] = useState<SelectedGooglePlaceResult | null>(null);
  const [userGpsLocation, setUserGpsLocation] = useState<LatLngPoint | null>(null);
  const [geoLoading, setGeoLoading] = useState<boolean>(false);
  const [routeDestinationBiz, setRouteDestinationBiz] = useState<Business | null>(null);
  const [routeOriginPoint, setRouteOriginPoint] = useState<LatLngPoint | null>(null);
  const [routeOriginLabel, setRouteOriginLabel] = useState<string>('');
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [routeResult, setRouteResult] = useState<RouteComputedResult | null>(null);
  const [routeLoading, setRouteLoading] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Sync external governorate filter if it changes
  useEffect(() => {
    if (selectedGovFilter && selectedGovFilter !== 'all' && selectedGovFilter !== activeGov) {
      setActiveGov(selectedGovFilter);
      const govInfo = EGYPT_GOVERNORATES_MAP[selectedGovFilter];
      if (govInfo) {
        setCameraTarget({
          center: govInfo.center,
          zoom: govInfo.zoom,
          nonce: Date.now(),
        });
      }
    } else if (selectedGovFilter === 'all' && activeGov !== '') {
      setActiveGov('');
    }
  }, [selectedGovFilter]);

  const governorateStats = useMemo(() => calculateGovernorateStats(businesses), [businesses]);

  const filteredBusinesses = useMemo(() => {
    return businesses.filter((b) => {
      if (activeGov && b.governorate !== activeGov) return false;
      if (activeSector !== 'all' && b.functionalGroupId !== activeSector) return false;
      if (mapSearchQuery.trim()) {
        const q = mapSearchQuery.toLowerCase().trim();
        const matchesName = b.name.toLowerCase().includes(q);
        const matchesCat = (b.category || '').toLowerCase().includes(q);
        const matchesMarkaz = (b.markaz || '').toLowerCase().includes(q);
        const matchesGov = (b.governorate || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCat && !matchesMarkaz && !matchesGov) return false;
      }
      return true;
    });
  }, [businesses, activeGov, activeSector, mapSearchQuery]);

  // Pre-resolve coordinates per business (pure dictionary lookup — no global Map shadowing)
  const resolvedCoordsById = useMemo(() => {
    const coordsRecord: Record<string, LatLngPoint> = {};
    for (const biz of filteredBusinesses) {
      coordsRecord[biz.id] = resolveBusinessCoordinates(biz);
    }
    return coordsRecord;
  }, [filteredBusinesses]);

  const handleSelectGovernorate = (govName: string) => {
    setActiveGov(govName);
    if (onGovChange) {
      onGovChange(govName || 'all');
    }

    if (!govName) {
      setCameraTarget({
        center: DEFAULT_EGYPT_CENTER,
        zoom: DEFAULT_EGYPT_ZOOM,
        nonce: Date.now(),
      });
      return;
    }

    const govInfo = EGYPT_GOVERNORATES_MAP[govName];
    if (govInfo) {
      setCameraTarget({
        center: govInfo.center,
        zoom: govInfo.zoom,
        nonce: Date.now(),
      });
    } else {
      const govPoints = businesses
        .filter((b) => b.governorate === govName)
        .map((b) => resolveBusinessCoordinates(b));
      const bounds = computeMapBoundsForCoordinates(govPoints);
      if (bounds) {
        setCameraTarget({
          center: DEFAULT_EGYPT_CENTER,
          zoom: 11,
          bounds,
          nonce: Date.now(),
        });
      }
    }
  };

  const handleLocateBusiness = useCallback((business: Business) => {
    const coords = resolveBusinessCoordinates(business);
    setSelectedPinBizId(business.id);
    setCameraTarget({
      center: coords,
      zoom: 15,
      nonce: Date.now(),
    });
  }, []);

  const handlePlaceSelected = useCallback((place: SelectedGooglePlaceResult) => {
    setSearchedPlace(place);
    setCameraTarget({
      center: place.location,
      zoom: 14,
      bounds: place.viewport ?? null,
      nonce: Date.now(),
    });
  }, []);

  // Explicit user-initiated geolocation (per Google Maps Privacy & End-User Consent terms)
  const handleLocateMyPosition = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setRouteError('المتصفح الحالي لا يدعم تحديد الموقع الجغرافي (GPS).');
      return;
    }
    setGeoLoading(true);
    setRouteError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGpsLocation(pt);
        setCameraTarget({ center: pt, zoom: 14, nonce: Date.now() });
      },
      () => {
        setGeoLoading(false);
        setRouteError('لم يتم السماح بالوصول لموقعك؛ يمكنك اختيار عنوان من البحث لحساب المسار.');
      },
      { timeout: 6000, enableHighAccuracy: false }
    );
  }, []);

  const handleStartDirectionsToBusiness = useCallback(
    (biz: Business) => {
      setSelectedPinBizId(biz.id);
      setRouteDestinationBiz(biz);
      setRouteError(null);

      // Prefer user's GPS -> searched Google Place -> governorate center fallback
      if (userGpsLocation) {
        setRouteOriginPoint(userGpsLocation);
        setRouteOriginLabel('موقعي الحالي (GPS)');
        return;
      }
      if (searchedPlace) {
        setRouteOriginPoint(searchedPlace.location);
        setRouteOriginLabel(searchedPlace.displayName);
        return;
      }

      const govFallback =
        EGYPT_GOVERNORATES_MAP[biz.governorate]?.center || { lat: 30.0444, lng: 31.2357 };

      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        setGeoLoading(true);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setGeoLoading(false);
            const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setUserGpsLocation(pt);
            setRouteOriginPoint(pt);
            setRouteOriginLabel('موقعي الحالي (GPS)');
          },
          () => {
            setGeoLoading(false);
            setRouteOriginPoint({ lat: govFallback.lat, lng: govFallback.lng });
            setRouteOriginLabel(`مركز محافظة ${biz.governorate || 'القاهرة'}`);
          },
          { timeout: 5000, enableHighAccuracy: false }
        );
      } else {
        setRouteOriginPoint({ lat: govFallback.lat, lng: govFallback.lng });
        setRouteOriginLabel(`مركز محافظة ${biz.governorate || 'القاهرة'}`);
      }
    },
    [userGpsLocation, searchedPlace]
  );

  const handleClearRoute = () => {
    setRouteDestinationBiz(null);
    setRouteOriginPoint(null);
    setRouteOriginLabel('');
    setRouteResult(null);
    setRouteError(null);
  };

  const handleResetView = () => {
    setActiveGov('');
    setActiveSector('all');
    setMapSearchQuery('');
    setSelectedPinBizId(null);
    setSearchedPlace(null);
    handleClearRoute();
    if (onGovChange) {
      onGovChange('all');
    }
    setCameraTarget({
      center: DEFAULT_EGYPT_CENTER,
      zoom: DEFAULT_EGYPT_ZOOM,
      nonce: Date.now(),
    });
  };

  const routeDestinationCoords = routeDestinationBiz
    ? resolveBusinessCoordinates(routeDestinationBiz)
    : null;

  return (
    <div
      data-testid="google-governorates-map"
      className="bg-white rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden transition-all duration-300 p-4 sm:p-6"
      dir="rtl"
    >
      {/* MAP HEADER */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
              <Compass className="w-5 h-5" />
            </div>
            <h3 className="font-black text-lg sm:text-xl text-slate-900 tracking-tight flex items-center gap-2 flex-wrap">
              <span>خريطة الأنشطة والشركات التفاعلية بالمحافظات</span>
              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black px-2.5 py-0.5 rounded-full">
                مدعومة بـ Google Maps
              </span>
            </h3>
          </div>
          <p className="text-xs sm:text-sm font-medium text-slate-500 leading-relaxed">
            استكشف الأنشطة التجارية والشركات المسجلة جغرافياً، ابحث عن أي عنوان في مصر، واحسب المسار المباشر بالسيارة أو المشي عبر خرائط Google
          </p>
        </div>

        {/* MAP CONTROLS & ACTIONS */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Quick Activity Filter */}
          <div className="relative min-w-[180px] sm:min-w-[210px]">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={mapSearchQuery}
              onChange={(e) => setMapSearchQuery(e.target.value)}
              aria-label="تصفية الأنشطة على الخريطة"
              placeholder="فلترة اسم نشاط أو قسم..."
              className="w-full pl-8 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
            {mapSearchQuery && (
              <button
                type="button"
                aria-label="مسح فلترة الأنشطة"
                onClick={() => setMapSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sector Filter */}
          <select
            aria-label="تصفية القطاع على الخريطة"
            value={activeSector}
            onChange={(e) => setActiveSector(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-800 text-xs font-black py-2 px-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer"
          >
            <option value="all">كل القطاعات (15)</option>
            {functionalGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.shortName}
              </option>
            ))}
          </select>

          {/* My GPS Location Button */}
          <button
            type="button"
            onClick={handleLocateMyPosition}
            disabled={geoLoading}
            className="px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 transition-colors cursor-pointer disabled:opacity-60"
            title="تحديد موقعي الجغرافي الحالي على الخريطة"
          >
            {geoLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>موقعي</span>
          </button>

          {/* Satellite / Roadmap Toggle */}
          <button
            type="button"
            onClick={() => setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-colors cursor-pointer ${
              mapTypeId === 'hybrid'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
            }`}
            title="التبديل بين خريطة الشوارع والقمر الصناعي"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{mapTypeId === 'hybrid' ? 'شوارع' : 'قمر صناعي'}</span>
          </button>

          {/* Toggle Activities Side Panel */}
          <button
            type="button"
            onClick={() => setShowSidePanel(!showSidePanel)}
            className={`px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 border transition-all cursor-pointer ${
              showSidePanel
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
            }`}
            title="تبديل إظهار قائمة الأنشطة الجانبية"
          >
            <Building2 className="w-3.5 h-3.5 text-amber-400" />
            <span>قائمة الأنشطة</span>
            <span className="bg-amber-400 text-slate-950 font-black text-[10px] px-1.5 py-0.2 rounded-md">
              {filteredBusinesses.length}
            </span>
          </button>

          {/* Reset Map View */}
          <button
            type="button"
            onClick={handleResetView}
            aria-label="إعادة ضبط الخريطة لكل مصر"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            title="إعادة ضبط الخريطة لكل مصر"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Expand / Minimize Map Height */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            aria-label={isExpanded ? 'تصغير ارتفاع الخريطة' : 'تكبير الخريطة'}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            title={isExpanded ? 'تصغير ارتفاع الخريطة' : 'تكبير الخريطة'}
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* GOOGLE PLACES AUTOCOMPLETE BAR */}
      {GOOGLE_MAPS_API_KEY && (
        <div className="py-3 border-b border-slate-100 flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex-1">
            <GooglePlacesSearchInput
              onPlaceSelected={handlePlaceSelected}
              onClear={() => setSearchedPlace(null)}
            />
          </div>
          {searchedPlace && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 text-xs">
              <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="font-black text-emerald-900 truncate max-w-[240px]">
                {searchedPlace.displayName}
              </span>
              <button
                type="button"
                onClick={() => setSearchedPlace(null)}
                aria-label="إزالة النقطة المحددة"
                className="text-emerald-700 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* GOVERNORATE QUICK SELECTOR CHIPS */}
      <div className="py-3 border-b border-slate-100 overflow-x-auto scrollbar-none flex items-center gap-2 text-xs">
        <span className="font-bold text-slate-500 text-xs shrink-0 flex items-center gap-1 pr-1">
          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
          <span>المحافظة:</span>
        </span>

        <button
          type="button"
          onClick={() => handleSelectGovernorate('')}
          className={`shrink-0 px-3.5 py-1.5 rounded-xl font-black text-xs transition-all cursor-pointer border ${
            !activeGov
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20'
              : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
          }`}
        >
          كل المحافظات ({businesses.length})
        </button>

        {governorateStats.map((gov) => {
          const isActive = activeGov === gov.name;
          return (
            <button
              key={gov.name}
              type="button"
              onClick={() => handleSelectGovernorate(gov.name)}
              className={`shrink-0 px-3.5 py-1.5 rounded-xl font-black text-xs transition-all cursor-pointer border flex items-center gap-1.5 ${
                isActive
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20 scale-105'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <span>{gov.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                  isActive ? 'bg-white text-emerald-800' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {gov.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* LIVE ROUTES API SUMMARY BAR */}
      {(routeDestinationBiz || routeError) && (
        <div
          data-testid="google-route-summary-bar"
          className="mt-3 px-4 py-3 rounded-2xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 text-xs border border-emerald-500/30 shadow-md"
        >
          <div className="flex items-center gap-2.5 flex-wrap">
            <Navigation className="w-4 h-4 text-emerald-400 shrink-0" />
            {routeDestinationBiz && (
              <span className="font-black">
                المسار إلى: <span className="text-emerald-300">{routeDestinationBiz.name}</span>
              </span>
            )}
            {routeOriginLabel && (
              <span className="text-slate-300 font-bold">• من: {routeOriginLabel}</span>
            )}
            {routeLoading && (
              <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                جاري حساب المسار...
              </span>
            )}
            {routeResult && !routeLoading && (
              <span className="bg-emerald-600 text-white font-black px-2.5 py-1 rounded-xl">
                {formatRouteDistanceArabic(routeResult.distanceMeters)} •{' '}
                {formatRouteDurationArabic(routeResult.durationMillis)}
              </span>
            )}
            {routeError && (
              <span className="text-amber-300 font-bold">{routeError}</span>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setTravelMode('DRIVING')}
              className={`px-2.5 py-1 rounded-lg font-black text-[11px] flex items-center gap-1 cursor-pointer border ${
                travelMode === 'DRIVING'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-800 text-slate-200 border-slate-700'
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
                  ? 'bg-sky-500 text-slate-950 border-sky-400'
                  : 'bg-slate-800 text-slate-200 border-slate-700'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>مشياً</span>
            </button>
            {routeDestinationCoords && (
              <a
                href={buildGoogleMapsDirectionsUrl(
                  routeDestinationCoords,
                  routeOriginPoint,
                  travelMode === 'WALKING' ? 'walking' : 'driving'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>الملاحة في Google Maps</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleClearRoute}
              className="px-2.5 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white font-bold text-[11px] cursor-pointer"
            >
              إغلاق المسار
            </button>
          </div>
        </div>
      )}

      {/* MAP & SIDE LIST CONTAINER */}
      <div className="mt-4 flex flex-row gap-4 items-stretch">
        {/* GOOGLE MAP CANVAS (Explicit height enforced per CF2) */}
        <div
          className={`relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shadow-inner transition-all duration-300 ${
            showSidePanel ? 'w-3/4' : 'w-full'
          } ${isExpanded ? 'h-[680px]' : 'h-[500px]'}`}
        >
          {GOOGLE_MAPS_API_KEY ? (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={DEFAULT_EGYPT_CENTER}
              defaultZoom={DEFAULT_EGYPT_ZOOM}
              mapTypeId={mapTypeId}
              gestureHandling="greedy"
              streetViewControl={true}
              mapTypeControl={false}
              fullscreenControl={false}
              className="w-full h-full"
            >
              <MapCameraController target={cameraTarget} />

              {/* Business Advanced Markers */}
              {filteredBusinesses.map((biz) => (
                <BusinessPinMarker
                  key={biz.id}
                  business={biz}
                  coords={resolvedCoordsById[biz.id]}
                  isSelected={selectedPinBizId === biz.id}
                  onSelectPin={handleLocateBusiness}
                  onCloseInfo={() => setSelectedPinBizId(null)}
                  onVisitStorefront={onSelectBusiness}
                  onStartDirections={handleStartDirectionsToBusiness}
                />
              ))}

              {/* Searched Google Place Reference Pin */}
              {searchedPlace && (
                <AdvancedMarker
                  position={searchedPlace.location}
                  title={searchedPlace.displayName}
                  zIndex={60}
                >
                  <div className="flex flex-col items-center">
                    <div className="px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[11px] font-black shadow-lg border-2 border-white flex items-center gap-1 whitespace-nowrap">
                      <MapPin className="w-3.5 h-3.5" />
                      <span className="max-w-[160px] truncate">{searchedPlace.displayName}</span>
                    </div>
                    <div className="w-2.5 h-2.5 -mt-1 rotate-45 bg-indigo-600 border-r border-b border-white" />
                  </div>
                </AdvancedMarker>
              )}

              {/* User GPS Location Pin */}
              {userGpsLocation && (
                <AdvancedMarker
                  position={userGpsLocation}
                  title="موقعي الحالي"
                  zIndex={70}
                >
                  <div className="w-5 h-5 rounded-full bg-sky-500 border-2 border-white shadow-lg ring-4 ring-sky-400/40" />
                </AdvancedMarker>
              )}

              {/* Live Routes API Polyline Renderer */}
              <GoogleRouteLayer
                origin={routeOriginPoint}
                destination={routeDestinationCoords}
                travelMode={travelMode}
                onRouteComputed={setRouteResult}
                onRouteLoading={setRouteLoading}
                onRouteError={setRouteError}
              />
            </GoogleMap>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 text-slate-600">
              <Compass className="w-10 h-10 text-emerald-600" />
              <p className="text-sm font-black text-slate-800">
                بانتظار تفعيل مفتاح خرائط Google لعرض الخريطة التفاعلية
              </p>
            </div>
          )}

          {/* Floating Scope Badge */}
          <div className="absolute top-3 right-3 z-10 bg-slate-900/90 text-white backdrop-blur-md px-3.5 py-2 rounded-2xl border border-slate-700/60 shadow-lg flex items-center gap-2 pointer-events-none">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <div className="text-right">
              <div className="text-[10px] text-slate-400 font-bold">النطاق الجغرافي المعروض</div>
              <div className="text-xs font-black text-white">
                {activeGov ? `محافظة ${activeGov}` : 'كافة محافظات جمهورية مصر العربية'}
                <span className="text-emerald-400 mr-1.5">({filteredBusinesses.length} نشاط)</span>
              </div>
            </div>
          </div>

          {/* Map Legend (Bottom Right) */}
          <div className="absolute bottom-3 right-3 z-10 flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200 shadow-md text-[11px] font-bold text-slate-700 pointer-events-none">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>صحة</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>مطاعم</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span>تجزئة</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500" />
              <span>خدمات</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <span>صناعة</span>
            </span>
          </div>
        </div>

        {/* SIDE ACTIVITY DRAWER / CARDS */}
        {showSidePanel && (
          <div
            className={`w-1/4 flex flex-col bg-slate-50/70 rounded-2xl border border-slate-200 p-3.5 space-y-3 ${
              isExpanded ? 'h-[680px]' : 'h-[500px]'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
              <div className="flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-emerald-600" />
                <span className="font-black text-xs text-slate-800">
                  {activeGov ? `أنشطة ${activeGov}` : 'الأنشطة على الخريطة'}
                </span>
              </div>
              <span className="text-[11px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                {filteredBusinesses.length} مسجل
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
              {filteredBusinesses.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-2">
                  <Compass className="w-8 h-8 text-slate-300" />
                  <p className="text-xs font-bold text-slate-500">لا توجد أنشطة تطابق هذا الفلتر</p>
                  <button
                    type="button"
                    onClick={handleResetView}
                    className="text-xs text-emerald-600 font-black hover:underline cursor-pointer"
                  >
                    عرض كل المحافظات
                  </button>
                </div>
              ) : (
                filteredBusinesses.map((biz) => {
                  const isSelected = selectedPinBizId === biz.id;
                  return (
                    <div
                      key={biz.id}
                      className={`p-3 rounded-xl border transition-all ${
                        isSelected
                          ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
                          : 'bg-white hover:bg-slate-50 border-slate-200 shadow-xs'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleLocateBusiness(biz)}
                        className="w-full text-right flex items-start gap-2.5 cursor-pointer"
                      >
                        <img
                          src={biz.logoUrl}
                          alt={biz.name}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <h4 className="font-black text-xs text-slate-900 truncate">{biz.name}</h4>
                            {biz.isVerified && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 font-medium truncate mt-0.5">
                            📍 {biz.governorate} • {biz.markaz}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200 truncate">
                              {biz.category}
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartDirectionsToBusiness(biz)}
                          className="text-[10px] font-black text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-lg"
                        >
                          <Navigation className="w-3 h-3" />
                          <span>رسم المسار</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectBusiness(biz)}
                          className="text-[10px] font-black text-slate-700 hover:text-slate-950 flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded-lg"
                        >
                          <span>زيارة النشاط</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between font-bold">
              <span>المحافظات المغطاة: {governorateStats.length}</span>
              <span className="text-emerald-700">Google Maps Live</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
