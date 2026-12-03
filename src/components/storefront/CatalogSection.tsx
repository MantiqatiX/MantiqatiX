import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types';
import { filterProducts, resolveProductImage } from '../../utils/rules';
import {
  CatalogSortOption,
  computeDiscountPercent,
  getProductStockStatus,
  isProductOrderable,
} from '../../utils/catalogEngine';
import { ProductDetailModal } from './ProductDetailModal';
import {
  Search,
  Plus,
  Minus,
  ShoppingBag,
  Check,
  Briefcase,
  Package,
  Ban,
  X,
  ArrowUpDown,
  LayoutGrid,
  List,
  Share2,
  Printer,
  Clock,
  SlidersHorizontal,
  Tag,
} from 'lucide-react';

export const CatalogSection: React.FC = () => {
  const {
    currentBusiness,
    businessProducts,
    fetchBusinessCatalog,
    addToCart,
    updateCartQuantity,
    cartItems,
    setIsCartOpen,
    adminSettings,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedType, setSelectedType] = useState<'all' | 'product' | 'service'>('all');
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [discountedOnly, setDiscountedOnly] = useState(false);
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [showPriceFilter, setShowPriceFilter] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [addedItemEffect, setAddedItemEffect] = useState<string | null>(null);
  const [serverItems, setServerItems] = useState<Product[] | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [catalogLoadError, setCatalogLoadError] = useState(false);
  const [activeDetailProduct, setActiveDetailProduct] = useState<Product | null>(null);
  const [copiedCatalogLink, setCopiedCatalogLink] = useState(false);
  const [visibleItemsCount, setVisibleItemsCount] = useState(20);

  // Open product directly if shared via ?product=<id>
  useEffect(() => {
    if (typeof window === 'undefined' || businessProducts.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const sharedProdId = params.get('product');
    if (sharedProdId) {
      const match = businessProducts.find((p) => p.id === sharedProdId);
      if (match) {
        setActiveDetailProduct(match);
      }
    }
  }, [businessProducts]);

  const parsedMinPrice =
    minPriceInput.trim() !== '' && Number.isFinite(Number(minPriceInput))
      ? Number(minPriceInput)
      : undefined;
  const parsedMaxPrice =
    maxPriceInput.trim() !== '' && Number.isFinite(Number(maxPriceInput))
      ? Number(maxPriceInput)
      : undefined;

  useEffect(() => {
    setVisibleItemsCount(20);
  }, [
    currentBusiness?.id,
    searchTerm,
    selectedCategory,
    selectedType,
    availableOnly,
    discountedOnly,
    minPriceInput,
    maxPriceInput,
    sortBy,
  ]);

  useEffect(() => {
    if (!currentBusiness?.id) {
      setServerItems(null);
      setIsLoadingCatalog(false);
      setCatalogLoadError(false);
      return;
    }
    let cancelled = false;
    setIsLoadingCatalog(true);
    setServerItems(null);
    setCatalogLoadError(false);
    const timer = setTimeout(() => {
      void fetchBusinessCatalog(currentBusiness.id, {
        searchQuery: searchTerm.trim() || undefined,
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        type: selectedType,
        availableOnly,
        discountedOnly,
        minPrice: parsedMinPrice,
        maxPrice: parsedMaxPrice,
        sortBy,
      })
        .then((res) => {
          if (cancelled) return;
          if (res.success) {
            setServerItems(res.products);
          } else {
            setServerItems(null);
            setCatalogLoadError(true);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setServerItems(null);
            setCatalogLoadError(true);
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoadingCatalog(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    currentBusiness?.id,
    businessProducts.length,
    searchTerm,
    selectedCategory,
    selectedType,
    availableOnly,
    discountedOnly,
    parsedMinPrice,
    parsedMaxPrice,
    sortBy,
    fetchBusinessCatalog,
  ]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    businessProducts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [businessProducts]);

  const discountedTotalCount = useMemo(
    () => businessProducts.filter((p) => computeDiscountPercent(p) > 0).length,
    [businessProducts]
  );

  const filteredItems = useMemo(() => {
    if (serverItems !== null) {
      return serverItems;
    }
    let result = filterProducts(businessProducts, searchTerm, selectedCategory);
    if (selectedType !== 'all') {
      result = result.filter((item) => item.type === selectedType);
    }
    if (availableOnly) {
      result = result.filter((item) => isProductOrderable(item, 1));
    }
    if (discountedOnly) {
      result = result.filter((item) => computeDiscountPercent(item) > 0);
    }
    if (parsedMinPrice !== undefined) {
      result = result.filter((item) => item.price >= parsedMinPrice);
    }
    if (parsedMaxPrice !== undefined) {
      result = result.filter((item) => item.price <= parsedMaxPrice);
    }
    const copy = [...result];
    if (sortBy === 'featured') {
      copy.sort((a, b) => {
        const fa = a.isFeatured ? 1 : 0;
        const fb = b.isFeatured ? 1 : 0;
        if (fb !== fa) return fb - fa;
        return computeDiscountPercent(b) - computeDiscountPercent(a);
      });
    } else if (sortBy === 'price_asc') copy.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') copy.sort((a, b) => b.price - a.price);
    else if (sortBy === 'name_asc') copy.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    else if (sortBy === 'discount_desc') {
      copy.sort((a, b) => computeDiscountPercent(b) - computeDiscountPercent(a));
    }
    return copy;
  }, [
    serverItems,
    businessProducts,
    searchTerm,
    selectedCategory,
    selectedType,
    availableOnly,
    discountedOnly,
    parsedMinPrice,
    parsedMaxPrice,
    sortBy,
  ]);

  const visibleItems = filteredItems.slice(0, visibleItemsCount);

  const handleAddToCart = (product: Product, qty = 1) => {
    addToCart(product, qty);
    setAddedItemEffect(product.id);
    setTimeout(() => {
      setAddedItemEffect(null);
    }, 1400);
  };

  const getItemCartQuantity = (productId: string) => {
    const found = cartItems.find((item) => item.product.id === productId);
    return found ? found.quantity : 0;
  };

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    selectedCategory !== 'all' ||
    selectedType !== 'all' ||
    availableOnly ||
    discountedOnly ||
    parsedMinPrice !== undefined ||
    parsedMaxPrice !== undefined;

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedCategory('all');
    setSelectedType('all');
    setAvailableOnly(false);
    setDiscountedOnly(false);
    setMinPriceInput('');
    setMaxPriceInput('');
    setSortBy('featured');
  };

  const handleCopyCatalogUrl = async () => {
    if (typeof window === 'undefined' || !currentBusiness) return;
    const url = `${window.location.origin}/?store=${encodeURIComponent(currentBusiness.slug || currentBusiness.id)}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopiedCatalogLink(true);
        setTimeout(() => setCopiedCatalogLink(false), 2200);
      }
    } catch {
      // ignore clipboard fallback
    }
  };

  const isFrozen = Boolean(
    currentBusiness?.isFrozen ||
      (currentBusiness?.overdueDaysCount && currentBusiness.overdueDaysCount > 5)
  );

  const totalCartItemsCount = cartItems.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <section data-testid="storefront-catalog-section" className="mx-storefront-catalog pb-12" dir="rtl">
      {/* Frozen Alert Banner */}
      {isFrozen && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 sm:p-5 mb-6 flex items-center justify-between gap-3 text-rose-950">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-600 text-white rounded-xl shrink-0">
              <Ban className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm">صفحة الكتالوج معطلة والطلبات معلقة مؤقتاً</h3>
              <p className="text-xs text-rose-800 mt-0.5">
                هذا النشاط التجاري مجمد مؤقتاً لعدم سداد المستحقات المالية بعد انقضاء مهلة الـ 5 أيام.
              </p>
            </div>
          </div>
          <span className="text-xs font-extrabold text-rose-700 shrink-0">الطلب غير متاح</span>
        </div>
      )}

      {/* Clean Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <span className="text-emerald-700">الكتالوج الرسمي المعتمد</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {visibleItems.length} معروض من {filteredItems.length} نتيجة
            </span>
            {discountedTotalCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-600 tabular-nums">{discountedTotalCount} عروض بخصم</span>
              </>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            كتالوج {currentBusiness?.name}
          </h2>
          <p className="text-slate-500 text-sm">
            تصفح المنتجات والخدمات، اختر المواصفات والكمية، وأرسل طلبك فوراً عبر السلة أو واتساب.
          </p>
        </div>

        {/* Utility Actions (Share, Print, Quick Cart) */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="copy-catalog-link-btn"
            onClick={handleCopyCatalogUrl}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedCatalogLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">تم نسخ رابط الكتالوج</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-slate-500" />
                <span>مشاركة الكتالوج</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap print:hidden"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>طباعة</span>
          </button>

          {totalCartItemsCount > 0 && (
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>إتمام الطلب ({totalCartItemsCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified Storefront Filter & Search Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 mb-7 space-y-3 print:hidden">
        {/* Row 1: Search + Sort + Grid/List Switcher */}
        <div className="flex items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="catalog-search-input"
              aria-label="بحث داخل كتالوج النشاط"
              placeholder="ابحث باسم الصنف، القسم، أو كود SKU..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-9 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all font-semibold"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => setSearchTerm('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="relative flex items-center shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 pointer-events-none" />
            <select
              aria-label="ترتيب الكتالوج"
              data-testid="catalog-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
              className="bg-slate-50 border border-slate-200 rounded-xl pr-8 pl-3 py-2.5 text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer"
            >
              <option value="featured">الأكثر تميزاً</option>
              <option value="newest">الأحدث</option>
              <option value="price_asc">الأقل سعراً</option>
              <option value="price_desc">الأعلى سعراً</option>
              <option value="discount_desc">أعلى خصم</option>
              <option value="name_asc">أبجدياً (أ - ي)</option>
            </select>
          </div>

          {/* Grid / List View Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              aria-label="عرض شبكي"
              data-testid="catalog-grid-view-btn"
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="عرض قائمة"
              data-testid="catalog-list-view-btn"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Row 2: Type Segmented Control + Quick Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Type Segmented Control */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSelectedType('all')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                selectedType === 'all'
                  ? 'bg-white text-slate-900 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              الكل ({businessProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedType('product')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                selectedType === 'product'
                  ? 'bg-white text-emerald-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>منتجات</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedType('service')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                selectedType === 'service'
                  ? 'bg-white text-emerald-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>خدمات</span>
            </button>
          </div>

          {/* Quick Filters */}
          <button
            type="button"
            onClick={() => setAvailableOnly((prev) => !prev)}
            aria-pressed={availableOnly}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
              availableOnly
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            المتاح فقط
          </button>

          {discountedTotalCount > 0 && (
            <button
              type="button"
              data-testid="catalog-discounted-filter-btn"
              onClick={() => setDiscountedOnly((prev) => !prev)}
              aria-pressed={discountedOnly}
              className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                discountedOnly
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              <span>عروض وخصومات</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowPriceFilter((prev) => !prev)}
            aria-expanded={showPriceFilter}
            className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
              showPriceFilter || parsedMinPrice !== undefined || parsedMaxPrice !== undefined
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>نطاق السعر</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mr-auto px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 whitespace-nowrap transition-colors cursor-pointer"
            >
              إعادة ضبط الفلاتر
            </button>
          )}
        </div>

        {/* Collapsible Price Range Filter */}
        {showPriceFilter && (
          <div className="flex flex-wrap items-center gap-3 pt-2.5 border-t border-slate-100 text-xs">
            <span className="font-bold text-slate-600">تصفية السعر ({adminSettings.currency}):</span>
            <input
              type="number"
              min="0"
              aria-label="الحد الأدنى للسعر"
              placeholder="من (مثال: 50)"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              className="w-32 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 tabular-nums focus:outline-hidden focus:border-emerald-500"
            />
            <span className="text-slate-400">إلى</span>
            <input
              type="number"
              min="0"
              aria-label="الحد الأقصى للسعر"
              placeholder="إلى (مثال: 1000)"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              className="w-32 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 tabular-nums focus:outline-hidden focus:border-emerald-500"
            />
            {(minPriceInput || maxPriceInput) && (
              <button
                type="button"
                onClick={() => {
                  setMinPriceInput('');
                  setMaxPriceInput('');
                }}
                className="text-rose-600 font-bold hover:underline cursor-pointer"
              >
                مسح النطاق
              </button>
            )}
          </div>
        )}

        {/* Interactive Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
              selectedCategory === 'all'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            جميع الأقسام ({businessProducts.length})
          </button>
          {categories.map((cat) => {
            const count = businessProducts.filter((p) => p.category === cat).length;
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                  isSelected
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading Indicator (Subtle) */}
      {isLoadingCatalog && serverItems === null && businessProducts.length === 0 && (
        <div className="grid grid-cols-3 gap-6 mb-6" aria-label="جاري تحميل الكتالوج">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden h-80 animate-pulse"
            >
              <div className="h-44 bg-slate-100" />
              <div className="p-4 space-y-3">
                <div className="h-3 bg-slate-100 rounded w-1/3" />
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {catalogLoadError && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-6 text-amber-900"
        >
          تعذر تحديث الكتالوج من الخادم الآن. نعرض البيانات المتاحة محلياً، ويمكنك إعادة المحاولة بتغيير عامل بحث أو تحديث الصفحة.
        </div>
      )}

      {/* Product Grid or List */}
      {isLoadingCatalog && serverItems === null && filteredItems.length === 0 ? null : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
            <Package className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-800">لا توجد منتجات أو خدمات مطابقة</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            جرب تغيير معايير البحث أو إزالة الفلاتر لعرض جميع أصناف {currentBusiness?.name}.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
            >
              عرض جميع الأصناف
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div data-testid="catalog-grid-view" className="grid grid-cols-3 gap-6">
          {visibleItems.map((product) => {
            const inCartQty = getItemCartQuantity(product.id);
            const isRecentlyAdded = addedItemEffect === product.id;
            const discountPercent = computeDiscountPercent(product);
            const hasDiscount = discountPercent > 0;
            const stockStatus = getProductStockStatus(product);
            const orderable = !isFrozen && isProductOrderable(product, 1);
            const hasVariants = (product.variants || []).filter((v) => v.isAvailable !== false).length > 0;

            return (
              <article
                key={product.id}
                data-testid={`catalog-product-card-${product.id}`}
                className="group bg-white rounded-2xl border border-slate-200/90 hover:border-slate-300 hover:shadow-lg transition-all duration-200 flex flex-col overflow-hidden hover:-translate-y-0.5"
              >
                {/* Clean 4:3 Image Frame */}
                <button
                  type="button"
                  onClick={() => setActiveDetailProduct(product)}
                  aria-label={`عرض تفاصيل ${product.name}`}
                  className="relative aspect-4/3 w-full bg-slate-100 overflow-hidden text-right cursor-pointer block"
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src={resolveProductImage(product, currentBusiness?.functionalGroupId)}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-103 ${
                      !orderable ? 'grayscale opacity-75' : ''
                    }`}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = resolveProductImage(
                        null,
                        currentBusiness?.functionalGroupId
                      );
                    }}
                  />

                  {/* Maximum 1 subtle corner status tag per 1_ecommerce_retail.md */}
                  {stockStatus === 'out_of_stock' ? (
                    <span className="absolute top-3 right-3 bg-slate-900/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">
                      غير متاح حالياً
                    </span>
                  ) : hasDiscount ? (
                    <span className="absolute top-3 right-3 bg-rose-600 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg tabular-nums">
                      خصم {discountPercent}%
                    </span>
                  ) : product.isFeatured ? (
                    <span className="absolute top-3 right-3 bg-slate-900/85 text-amber-300 text-[11px] font-bold px-2.5 py-1 rounded-lg">
                      الأكثر طلباً
                    </span>
                  ) : null}
                </button>

                {/* Card Body */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    {/* Unboxed Clean Metadata */}
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      <span className="truncate">{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{product.type === 'service' ? 'خدمة' : 'منتج'}</span>
                      {stockStatus === 'low_stock' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-bold shrink-0 tabular-nums">
                            متبقي {product.stockQuantity}
                          </span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveDetailProduct(product)}
                      className="text-right block w-full cursor-pointer"
                    >
                      <h3 className="font-extrabold text-slate-900 text-base leading-snug group-hover:text-emerald-700 transition-colors line-clamp-1">
                        {product.name}
                      </h3>
                    </button>

                    <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed">
                      {product.description}
                    </p>

                    {product.preparationTime && (
                      <div className="flex items-center gap-1 text-[11px] text-slate-400 font-medium pt-0.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>التجهيز: {product.preparationTime}</span>
                      </div>
                    )}
                  </div>

                  {/* Price Baseline & Tactile Action */}
                  <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-black text-slate-900 tabular-nums">
                          {product.price.toLocaleString('ar-EG')}
                        </span>
                        <span className="text-xs font-bold text-slate-500">
                          {adminSettings.currency}
                        </span>
                        {product.unit && (
                          <span className="text-[11px] text-slate-400 truncate">
                            / {product.unit}
                          </span>
                        )}
                      </div>
                      {hasDiscount && (
                        <div className="text-[11px] text-slate-400 line-through tabular-nums">
                          {product.comparePrice?.toLocaleString('ar-EG')} {adminSettings.currency}
                        </div>
                      )}
                    </div>

                    {/* Inline Quantity Stepper OR Add to Cart */}
                    {isFrozen ? (
                      <button
                        type="button"
                        disabled
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-400 cursor-not-allowed whitespace-nowrap"
                      >
                        موقوف مؤقتاً
                      </button>
                    ) : !orderable ? (
                      <button
                        type="button"
                        disabled
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-400 cursor-not-allowed whitespace-nowrap"
                      >
                        نفدت الكمية
                      </button>
                    ) : hasVariants ? (
                      <button
                        type="button"
                        onClick={() => setActiveDetailProduct(product)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-emerald-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        اختر الخيار
                      </button>
                    ) : inCartQty > 0 ? (
                      <div
                        data-testid={`card-qty-stepper-${product.id}`}
                        className="flex items-center border border-emerald-600 rounded-xl bg-emerald-50 overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-label={`زيادة كمية ${product.name}`}
                          onClick={() => updateCartQuantity(product.id, inCartQty + 1)}
                          className="w-8 h-9 flex items-center justify-center text-emerald-800 hover:bg-emerald-100 cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-black text-emerald-900 tabular-nums">
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          aria-label={`إنقاص كمية ${product.name}`}
                          onClick={() => updateCartQuantity(product.id, inCartQty - 1)}
                          className="w-8 h-9 flex items-center justify-center text-emerald-800 hover:bg-emerald-100 cursor-pointer transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddToCart(product, 1)}
                        aria-label={`أضف ${product.name} إلى السلة`}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          isRecentlyAdded
                            ? 'bg-emerald-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        {isRecentlyAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>تمت الإضافة</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>أضف للسلة</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div
          data-testid="catalog-list-view"
          className="bg-white rounded-2xl border border-slate-200/90 divide-y divide-slate-100 overflow-hidden"
        >
          {visibleItems.map((product) => {
            const inCartQty = getItemCartQuantity(product.id);
            const discountPercent = computeDiscountPercent(product);
            const stockStatus = getProductStockStatus(product);
            const orderable = !isFrozen && isProductOrderable(product, 1);

            return (
              <div
                key={product.id}
                className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setActiveDetailProduct(product)}
                    aria-label={`عرض تفاصيل ${product.name}`}
                    className="w-20 h-16 rounded-xl overflow-hidden bg-slate-100 shrink-0 cursor-pointer border border-slate-200"
                  >
                    <img
                      loading="lazy"
                      decoding="async"
                      src={resolveProductImage(product, currentBusiness?.functionalGroupId)}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                      <span>{product.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.type === 'service' ? 'خدمة' : 'منتج'}</span>
                      {discountPercent > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-600 font-bold tabular-nums">
                            خصم {discountPercent}%
                          </span>
                        </>
                      )}
                      {stockStatus === 'low_stock' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-bold tabular-nums">
                            متبقي {product.stockQuantity}
                          </span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveDetailProduct(product)}
                      className="text-right font-extrabold text-sm text-slate-900 hover:text-emerald-700 truncate block max-w-full cursor-pointer"
                    >
                      {product.name}
                    </button>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{product.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-left">
                    <div className="text-base font-black text-slate-900 tabular-nums">
                      {product.price.toLocaleString('ar-EG')} {adminSettings.currency}
                    </div>
                    {discountPercent > 0 && (
                      <div className="text-[11px] text-slate-400 line-through tabular-nums">
                        {product.comparePrice?.toLocaleString('ar-EG')} {adminSettings.currency}
                      </div>
                    )}
                  </div>

                  {orderable ? (
                    inCartQty > 0 ? (
                      <div className="flex items-center border border-emerald-600 rounded-xl bg-emerald-50 overflow-hidden">
                        <button
                          type="button"
                          aria-label={`زيادة كمية ${product.name}`}
                          onClick={() => updateCartQuantity(product.id, inCartQty + 1)}
                          className="w-8 h-9 flex items-center justify-center text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-black text-emerald-900 tabular-nums">
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          aria-label={`إنقاص كمية ${product.name}`}
                          onClick={() => updateCartQuantity(product.id, inCartQty - 1)}
                          className="w-8 h-9 flex items-center justify-center text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAddToCart(product, 1)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>أضف للسلة</span>
                      </button>
                    )
                  ) : (
                    <span className="text-xs font-bold text-slate-400">غير متاح</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filteredItems.length > visibleItemsCount && (
        <div className="flex flex-col items-center gap-2 pt-5" aria-live="polite">
          <p className="text-xs font-semibold text-slate-500">
            يتم عرض {visibleItems.length} من أصل {filteredItems.length} نتيجة
          </p>
          <button
            type="button"
            data-testid="catalog-load-more-products-btn"
            onClick={() => setVisibleItemsCount((count) => count + 20)}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-6 py-3 text-xs font-black text-slate-700 shadow-xs transition-colors hover:border-emerald-500 hover:text-emerald-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            عرض 20 صنفاً إضافياً ({filteredItems.length - visibleItemsCount} متبقٍ)
          </button>
        </div>
      )}

      {/* Product Detail & Variant Purchase Modal */}
      <ProductDetailModal
        product={activeDetailProduct}
        business={currentBusiness ?? null}
        currency={adminSettings.currency}
        isFrozen={isFrozen}
        onClose={() => setActiveDetailProduct(null)}
        onAddToCart={handleAddToCart}
      />
    </section>
  );
};
