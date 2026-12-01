import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, Search, X, Loader2 } from 'lucide-react';
import { notifyGmpQuotaExceededIfApplicable } from '../../utils/googleMapsHelpers';

export interface SelectedGooglePlaceResult {
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  viewport?: google.maps.LatLngBounds | null;
}

interface GooglePlacesSearchInputProps {
  onPlaceSelected: (place: SelectedGooglePlaceResult) => void;
  onClear?: () => void;
  placeholder?: string;
  className?: string;
}

/**
 * Modern Places API (New) Autocomplete input powered by AutocompleteSuggestion + Place.fetchFields
 * with proper AutocompleteSessionToken lifecycle for billing efficiency.
 * Reference: https://developers.google.com/maps/documentation/javascript/place-autocomplete-data?utm_campaign=gmp_mcp_codeassist_v1_aistudio
 */
export const GooglePlacesSearchInput: React.FC<GooglePlacesSearchInputProps> = ({
  onPlaceSelected,
  onClear,
  placeholder = 'ابحث عن عنوان، شارع، أو معلم في مصر عبر خرائط Google...',
  className = '',
}) => {
  const placesLib = useMapsLibrary('places');
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const resetSession = useCallback(() => {
    sessionTokenRef.current = null;
    setSuggestions([]);
    setIsOpen(false);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced Places API (New) AutocompleteSuggestion fetch
  useEffect(() => {
    const trimmed = query.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      setErrorText(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setIsLoading(true);
        setErrorText(null);
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }

        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['eg'],
          language: 'ar',
        });

        if (cancelled) return;
        const list = Array.isArray(res?.suggestions) ? res.suggestions : [];
        setSuggestions(list);
        setIsOpen(true);
      } catch (err) {
        if (cancelled) return;
        const isQuota = notifyGmpQuotaExceededIfApplicable(err);
        setSuggestions([]);
        setErrorText(
          isQuota
            ? 'تم بلوغ الحد اليومي لخدمة البحث في خرائط Google حالياً.'
            : 'تعذر جلب اقتراحات العناوين مؤقتاً.'
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [placesLib, query]);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      try {
        setIsLoading(true);
        setErrorText(null);
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });

        const loc = place.location;
        if (!loc) {
          setErrorText('تعذر تحديد إحداثيات هذا الموقع.');
          return;
        }

        const label =
          place.displayName ||
          suggestion.placePrediction.text?.text ||
          place.formattedAddress ||
          query;

        setQuery(label);
        onPlaceSelected({
          displayName: label,
          formattedAddress: place.formattedAddress || label,
          location: { lat: loc.lat(), lng: loc.lng() },
          viewport: place.viewport ?? null,
        });
        resetSession();
      } catch (err) {
        notifyGmpQuotaExceededIfApplicable(err);
        setErrorText('تعذر تحميل تفاصيل الموقع المختار.');
      } finally {
        setIsLoading(false);
      }
    },
    [placesLib, onPlaceSelected, query, resetSession]
  );

  const handleClear = () => {
    setQuery('');
    setErrorText(null);
    resetSession();
    onClear?.();
  };

  return (
    <div ref={containerRef} className={`relative ${className}`} dir="rtl">
      <div className="relative">
        <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-emerald-600 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          aria-label="بحث العناوين والمعالم عبر خرائط Google"
          data-testid="google-places-autocomplete-input"
          placeholder={placeholder}
          className="w-full pl-9 pr-9 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-bold text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 shadow-xs"
        />
        {isLoading ? (
          <Loader2 className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 animate-spin" />
        ) : query ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="مسح بحث العنوان"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {errorText && (
        <p className="mt-1 text-[11px] font-bold text-amber-700">{errorText}</p>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul
          role="listbox"
          aria-label="اقتراحات العناوين من خرائط Google"
          className="absolute right-0 left-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 max-h-60 overflow-y-auto divide-y divide-slate-100"
        >
          {suggestions.map((suggestion, idx) => {
            const label = suggestion.placePrediction?.text?.text || '';
            if (!label) return null;
            return (
              <li key={suggestion.placePrediction?.placeId || idx}>
                <button
                  type="button"
                  onClick={() => void handleSelectSuggestion(suggestion)}
                  className="w-full text-right px-3.5 py-2.5 hover:bg-emerald-50 text-xs font-bold text-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
