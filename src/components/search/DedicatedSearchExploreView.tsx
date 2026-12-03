import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Business, Product, FunctionalGroupId } from '../../types';
import {
  Search,
  X,
  Store,
  Tag,
  MapPin,
  Phone,
  MessageCircle,
  ExternalLink,
  Sparkles,
  ShoppingBag,
  Flame,
  CheckCircle2,
  Filter,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { resolveBusinessLogo, resolveProductImage, formatEgyptianLocation } from '../../utils/rules';

interface Props {
  initialQuery?: string;
  onSelectBusiness?: (bizId: string) => void;
}

export const DedicatedSearchExploreView: React.FC<Props> = ({ initialQuery = '', onSelectBusiness }) => {
  const {
    businesses,
    products,
    setSelectedBusinessId,
    setCurrentView,
    functionalGroups,
    medicalSpecialties,
    selectedMedicalSpecialtyFilter,
    setSelectedMedicalSpecialtyFilter,
    addToCart,
    setIsCartOpen,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);
  const [visibleBusinessesCount, setVisibleBusinessesCount] = useState(20);
  const [visibleProductsCount, setVisibleProductsCount] = useState(20);
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>('all');
  const [selectedGovFilter, setSelectedGovFilter] = useState<string>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVisibleBusinessesCount(20);
    setVisibleProductsCount(20);
  }, [searchQuery, selectedSectorFilter, selectedGovFilter, selectedMedicalSpecialtyFilter]);

  useEffect(() => {
    if (selectedSectorFilter !== 'healthcare' && selectedMedicalSpecialtyFilter !== 'all') {
      setSelectedMedicalSpecialtyFilter('all');
    }
  }, [selectedSectorFilter, selectedMedicalSpecialtyFilter, setSelectedMedicalSpecialtyFilter]);

  // Auto focus search bar when page mounts
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const cleanQuery = searchQuery.trim().toLowerCase();

  // Create one lookup index so product filtering/rendering doesn't scan every business per product.
  const businessesById = React.useMemo(
    () => new Map(businesses.map((business) => [business.id, business] as const)),
    [businesses],
  );

  const matchesSearchText = (value?: string | null) =>
    !cleanQuery || (value ?? '').toLocaleLowerCase().includes(cleanQuery);

  // Governorates list for filtering
  const governorates = Array.from(new Set(businesses.map((b) => b.governorate).filter(Boolean)));

  // Filter Matching Businesses directly under the search bar
  const matchedBusinesses = React.useMemo(() => businesses.filter((b) => {
    const matchesGov = selectedGovFilter === 'all' || b.governorate === selectedGovFilter;
    const matchesSector = selectedSectorFilter === 'all' || b.functionalGroupId === selectedSectorFilter;
    const matchesSpecialty =
      selectedMedicalSpecialtyFilter === 'all' ||
      (selectedSectorFilter === 'healthcare' && b.medicalSpecialtyId === selectedMedicalSpecialtyFilter);

    const matchesQuery =
      matchesSearchText(b.name) ||
      matchesSearchText(b.category) ||
      matchesSearchText(b.bio) ||
      matchesSearchText(b.governorate) ||
      matchesSearchText(b.markaz) ||
      matchesSearchText(b.village);

    return matchesGov && matchesSector && matchesSpecialty && matchesQuery;
  }), [businesses, selectedGovFilter, selectedSectorFilter, selectedMedicalSpecialtyFilter, cleanQuery]);

  // Filter Matching Products directly under the search bar
  const matchedProducts = React.useMemo(() => products.filter((p) => {
    const ownerBiz = businessesById.get(p.businessId);
    const matchesGov = selectedGovFilter === 'all' || ownerBiz?.governorate === selectedGovFilter;
    const matchesSector = selectedSectorFilter === 'all' || ownerBiz?.functionalGroupId === selectedSectorFilter;
    const matchesSpecialty =
      selectedMedicalSpecialtyFilter === 'all' ||
      (selectedSectorFilter === 'healthcare' && ownerBiz?.medicalSpecialtyId === selectedMedicalSpecialtyFilter);

    const matchesQuery =
      matchesSearchText(p.name) ||
      matchesSearchText(p.category) ||
      matchesSearchText(p.description);

    return matchesGov && matchesSector && matchesSpecialty && matchesQuery;
  }), [products, businessesById, selectedGovFilter, selectedSectorFilter, selectedMedicalSpecialtyFilter, cleanQuery]);

  const totalResultsCount = matchedBusinesses.length + matchedProducts.length;
  const hasActiveFilters = Boolean(cleanQuery) || selectedSectorFilter !== 'all' || selectedGovFilter !== 'all' || selectedMedicalSpecialtyFilter !== 'all';
  const visibleBusinesses = matchedBusinesses.slice(0, visibleBusinessesCount);
  const visibleProducts = matchedProducts.slice(0, visibleProductsCount);

  return (
    <div className="mx-search-view max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6 space-y-6 font-sans" dir="rtl">
      {/* Search Header Banner */}
      <div className="mx-search-hero bg-slate-900 text-white p-6 rounded-3xl border border-slate-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentView('directory')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة للدليل الرئيسي</span>
            </button>
            <span className="bg-emerald-500/20 text-emerald-300 text-xs font-black px-3 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>صفحة البحث اللحظي والتصفح المباشر</span>
            </span>
          </div>

          <span aria-live="polite" className="text-xs font-mono font-bold text-slate-400">
            {totalResultsCount} نتيجة متوفرة حالياً
          </span>
        </div>

        {/* Large Auto-Focused Search Bar */}
        <div className="relative max-w-3xl mx-auto w-full">
          <div className="relative flex items-center">
            <Search className="absolute right-4 w-6 h-6 text-amber-400 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="ابحث عن نشاط أو منتج أو خدمة أو موقع"
              placeholder="اكتب اسم المحل، المنيو، الصنف، الطبيب، أو القريـة والمركز للبحث الفوري..."
              className="w-full bg-slate-950 border-2 border-amber-400/80 hover:border-amber-400 focus:border-amber-400 text-white placeholder-slate-400 text-sm sm:text-base font-black rounded-2xl pr-12 pl-12 py-4 shadow-2xl focus:outline-hidden transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح كلمة البحث"
                className="absolute left-4 p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Category & Governorate Filter Pills directly under Search Bar */}
        <div className="space-y-3 pt-2">
          {/* Sectors Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedSectorFilter('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                selectedSectorFilter === 'all'
                  ? 'bg-amber-400 text-slate-950 shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              الكل (جميع القطاعات)
            </button>

            {functionalGroups.map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => setSelectedSectorFilter(group.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
                  selectedSectorFilter === group.id
                    ? 'bg-amber-400 text-slate-950 shadow-md'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {group.shortName}
              </button>
            ))}
          </div>

          {selectedSectorFilter === 'healthcare' && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label htmlFor="search-medical-specialty-filter" className="font-bold text-slate-300">
                التخصص الطبي:
              </label>
              <select
                id="search-medical-specialty-filter"
                value={selectedMedicalSpecialtyFilter}
                onChange={(e) => setSelectedMedicalSpecialtyFilter(e.target.value)}
                className="min-w-48 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-white focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20"
              >
                <option value="all">كل التخصصات الطبية</option>
                {medicalSpecialties.map((specialty) => (
                  <option key={specialty.id} value={specialty.id}>{specialty.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Governorate Filter Selector */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="font-bold text-slate-400 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span>المحافظة:</span>
            </span>
            <button
              type="button"
              onClick={() => setSelectedGovFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                selectedGovFilter === 'all' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              جميع المحافظات
            </button>
            {governorates.map((gov) => (
              <button
                key={gov}
                type="button"
                onClick={() => setSelectedGovFilter(gov)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                  selectedGovFilter === gov ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {gov}
              </button>
            ))}
          </div>
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/80 pt-3">
              <p className="text-[11px] font-bold text-slate-400">
                نتائج البحث مفلترة حسب {[
                  cleanQuery ? 'كلمة البحث' : '',
                  selectedSectorFilter !== 'all' ? 'النشاط' : '',
                  selectedGovFilter !== 'all' ? 'المحافظة' : '',
                ].filter(Boolean).join(' • ')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedSectorFilter('all');
                  setSelectedGovFilter('all');
                  setSelectedMedicalSpecialtyFilter('all');
                }}
                className="min-h-9 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-[11px] font-black text-white transition-colors hover:border-emerald-400 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              >
                مسح كل عوامل البحث
              </button>
            </div>
          )}
        </div>
      </div>

      {/* LIVE SEARCH RESULTS DIRECTLY BELOW SEARCH BAR */}
      <div className="space-y-8">
        {/* SECTION A: MATCHING BUSINESSES (الأنشطة والمحلات المطابقة) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
              <Store className="w-5 h-5 text-amber-500" />
              <span>الأنشطة والمتاجر المطابقة للبحث ({matchedBusinesses.length}):</span>
            </h3>
            <span className="text-xs text-slate-500">تصفح وفتح متجر النشاط مباشرة</span>
          </div>

          {matchedBusinesses.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 text-slate-500 text-xs font-bold">
              لا توجد أنشطة تجارية مطابقة للبحث حالياً. جرب البحث عن كلمة أخرى أو تصفح الأنشطة المتاحة.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleBusinesses.map((biz) => {
                const logo = resolveBusinessLogo(biz);
                return (
                  <div
                    key={biz.id}
                    className="p-4 rounded-3xl bg-white border border-slate-200/90 hover:border-amber-400 shadow-xs hover:shadow-lg transition-all space-y-3 flex flex-col justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        loading="lazy"
                        decoding="async"
                        src={logo}
                        alt={biz.name}
                        className="w-14 h-14 rounded-2xl object-cover border-2 border-slate-100 shadow-xs shrink-0 bg-white"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="font-black text-sm text-slate-900 truncate">{biz.name}</h4>
                          {biz.isVerified && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                        </div>
                        <p className="text-xs text-amber-600 font-bold mt-0.5">{biz.category}</p>
                        <p className="text-[11px] text-slate-500 font-medium line-clamp-2 mt-1">{biz.bio}</p>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 font-mono space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1 text-slate-700 font-bold">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>{formatEgyptianLocation(biz.governorate, biz.markaz, biz.village, biz.address)}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {biz.ownerWhatsApp ? (
                        <a
                          href={`https://wa.me/20${biz.ownerWhatsApp.replace(/^0+/, '')}?text=${encodeURIComponent(`مرحباً ${biz.name}، تواصلت معكم عبر البحث في موقع MantiqatiX`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-2 px-3 rounded-xl flex items-center justify-center gap-1 shadow-xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>واتساب</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBusinessId(biz.id);
                            setCurrentView('public_storefront');
                            if (onSelectBusiness) onSelectBusiness(biz.id);
                          }}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs py-2 px-3 rounded-xl flex items-center justify-center gap-1 shadow-xs cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>تواصل بالمنصة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBusinessId(biz.id);
                          setCurrentView('public_storefront');
                          if (onSelectBusiness) onSelectBusiness(biz.id);
                        }}
                        className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs py-2 px-3 rounded-xl flex items-center justify-center gap-1 shadow-xs cursor-pointer"
                      >
                        <Store className="w-3.5 h-3.5" />
                        <span>فتح المتجر</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {matchedBusinesses.length > visibleBusinessesCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleBusinessesCount((count) => count + 20)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 py-3 text-xs font-black text-slate-700 shadow-xs transition-colors hover:border-emerald-500 hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                عرض 20 نشاطاً إضافياً ({matchedBusinesses.length - visibleBusinessesCount} متبقٍ)
              </button>
            </div>
          )}
        </div>

        {/* SECTION B: MATCHING PRODUCTS & SERVICES (الأصناف والخدمات المطابقة للبحث) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-emerald-600" />
              <span>الأصناف والمنتجات والخدمات المطابقة للبحث ({matchedProducts.length}):</span>
            </h3>
            <span className="text-xs text-slate-500">إضافة فورية للسلة وأسعار بالجنيه المصري (ج.م)</span>
          </div>

          {matchedProducts.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 text-slate-500 text-xs font-bold">
              لا توجد منتجات أو خدمات مطابقة للبحث حالياً.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {visibleProducts.map((prod) => {
                const ownerBiz = businessesById.get(prod.businessId);
                return (
                  <div
                    key={prod.id}
                    className="p-3 rounded-3xl bg-white border border-slate-200/90 hover:border-emerald-500 shadow-xs hover:shadow-md transition-all space-y-2 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="relative rounded-2xl overflow-hidden bg-slate-100 h-36">
                        <img
                          loading="lazy"
                          decoding="async"
                          src={resolveProductImage(prod, ownerBiz?.functionalGroupId)}
                          alt={prod.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 right-2 bg-slate-950/80 text-white font-black text-[9px] px-2 py-0.5 rounded-full backdrop-blur-xs">
                          {ownerBiz?.name || 'متجر'}
                        </span>
                      </div>

                      <div>
                        <h5 className="font-black text-xs text-slate-900 line-clamp-2 leading-snug">{prod.name}</h5>
                        <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{prod.description}</p>
                      </div>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2">
                      <div className="flex items-center justify-between font-mono">
                        <span className="text-emerald-600 font-black text-xs">{prod.price} ج.م</span>
                        {prod.comparePrice && (
                          <span className="text-slate-400 text-[10px] line-through">{prod.comparePrice} ج.م</span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          addToCart(prod);
                          setIsCartOpen(true);
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-1.5 rounded-xl cursor-pointer shadow-xs transition-colors"
                      >
                        + إضافة للسلة
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {matchedProducts.length > visibleProductsCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleProductsCount((count) => count + 20)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 py-3 text-xs font-black text-slate-700 shadow-xs transition-colors hover:border-emerald-500 hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                عرض 20 منتجاً أو خدمة إضافية ({matchedProducts.length - visibleProductsCount} متبقٍ)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
