import React, { useMemo, useRef, useState } from 'react';
import { Business, Product } from '../../types';
import { resolveProductImage } from '../../utils/rules';
import {
  computeCatalogCategories,
  computeCatalogStats,
  computeDiscountPercent,
  getProductStockStatus,
} from '../../utils/catalogEngine';
import {
  Search,
  Plus,
  Download,
  FileSpreadsheet,
  FolderEdit,
  Sparkles,
  CheckCircle2,
  Copy,
  Edit,
  Trash2,
  Upload,
  Check,
  X,
  Percent,
  Star,
  AlertCircle,
} from 'lucide-react';

interface MerchantCatalogManagerProps {
  business: Business;
  products: Product[];
  maxLimit: number;
  currency: string;
  onOpenAddModal: () => void;
  onOpenEditModal: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onToggleAvailability: (productId: string) => Promise<{ success: boolean; message?: string }>;
  onDuplicateProduct: (
    businessId: string,
    productId: string
  ) => Promise<{ success: boolean; product?: Product; message?: string }>;
  onBulkAddDemo: (businessId: string, count: number) => { success: boolean; added: number };
  onImportCsv: (
    businessId: string,
    csvText: string
  ) => Promise<{
    success: boolean;
    importedCount: number;
    skippedCount: number;
    rowErrors: { row: number; error: string }[];
    message?: string;
  }>;
  onExportCatalog: (
    businessId: string,
    format?: 'csv' | 'json'
  ) => Promise<{ success: boolean; message?: string }>;
  onRenameCategory: (
    businessId: string,
    fromCategory: string,
    toCategory: string
  ) => Promise<{ success: boolean; updatedCount?: number; message?: string }>;
  onBulkAvailability: (
    businessId: string,
    payload: { isAvailable: boolean; productIds?: string[]; category?: string }
  ) => Promise<{ success: boolean; updatedCount?: number; message?: string }>;
  onBulkPrice: (
    businessId: string,
    payload: {
      mode: 'percentage' | 'fixed';
      value: number;
      applyAsDiscount?: boolean;
      productIds?: string[];
      category?: string;
    }
  ) => Promise<{ success: boolean; updatedCount?: number; message?: string }>;
}

const CSV_TEMPLATE =
  'الاسم,التصنيف,النوع,السعر,السعر قبل الخصم,الوحدة,الكود,المخزون,مميز,مدة التجهيز,الوصف\n' +
  'عرض التوفير العائلي,عروض حصرية,منتج,185,220,باقة,OFFER-001,25,نعم,20 دقيقة,صنف معتمد ومجهز للطلب المباشر\n' +
  'خدمة صيانة وفحص شامل,خدمات فنية,خدمة,350,,زيارة,SRV-002,,لا,نفس اليوم,فحص كامل مع تقرير معتمد';

export const MerchantCatalogManager: React.FC<MerchantCatalogManagerProps> = ({
  business,
  products,
  maxLimit,
  currency,
  onOpenAddModal,
  onOpenEditModal,
  onDeleteProduct,
  onToggleAvailability,
  onDuplicateProduct,
  onBulkAddDemo,
  onImportCsv,
  onExportCatalog,
  onRenameCategory,
  onBulkAvailability,
  onBulkPrice,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'available' | 'unavailable' | 'low_stock' | 'featured' | 'discounted'
  >('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Panels
  const [isCsvPanelOpen, setIsCsvPanelOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvRowErrors, setCsvRowErrors] = useState<{ row: number; error: string }[]>([]);
  const [isCategoryPanelOpen, setIsCategoryPanelOpen] = useState(false);
  const [renameFrom, setRenameFrom] = useState('');
  const [renameTo, setRenameTo] = useState('');

  // Bulk Price Editor
  const [isBulkPriceOpen, setIsBulkPriceOpen] = useState(false);
  const [bulkPriceMode, setBulkPriceMode] = useState<'percentage' | 'fixed'>('percentage');
  const [bulkPriceValue, setBulkPriceValue] = useState<string>('-10');
  const [bulkApplyAsDiscount, setBulkApplyAsDiscount] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (text: string, isError = false) => {
    setToastMsg({ text, isError });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const stats = useMemo(
    () => computeCatalogStats(products, business.id, maxLimit),
    [products, business.id, maxLimit]
  );

  const categorySummaries = useMemo(
    () => computeCatalogCategories(products, business.id),
    [products, business.id]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter === 'available' && p.isAvailable === false) return false;
      if (statusFilter === 'unavailable' && p.isAvailable !== false) return false;
      if (statusFilter === 'low_stock') {
        const st = getProductStockStatus(p);
        if (st !== 'low_stock' && st !== 'out_of_stock') return false;
      }
      if (statusFilter === 'featured' && !p.isFeatured) return false;
      if (statusFilter === 'discounted' && computeDiscountPercent(p) <= 0) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.sku || ''} ${p.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const allVisibleSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedIds.includes(p.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredProducts.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDownloadCsvTemplate = () => {
    const blob = new Blob([`\uFEFF${CSV_TEMPLATE}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mantiqatix-catalog-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setCsvRowErrors([]);
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  return (
    <div data-testid="merchant-catalog-manager" className="space-y-5" dir="rtl">
      {/* 1. Production Readiness KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-1.5">
          <div className="text-[11px] font-bold text-slate-500">إجمالي أصناف الكتالوج</div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{stats.totalItems}</span>
            <span className="text-xs font-semibold text-slate-400 tabular-nums">/ {maxLimit}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{ width: `${stats.quotaUsagePercent}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-500">متاح للطلب حالياً</div>
          <div className="text-2xl font-black text-emerald-700 tabular-nums">{stats.availableItems}</div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            غير متاح: {stats.unavailableItems} صنف
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-500">الأقسام والعروض</div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {stats.categoriesCount}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            عروض بخصم: {stats.discountedItemsCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-500">تنبيهات المخزون</div>
          <div
            className={`text-2xl font-black tabular-nums ${
              stats.outOfStockCount + stats.lowStockCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {stats.outOfStockCount + stats.lowStockCount}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            منخفض: {stats.lowStockCount} · نفد: {stats.outOfStockCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-500">جودة واكتمال البيانات</div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">
            {stats.completenessPercent}%
          </div>
          <div className="text-[11px] text-slate-500">صور وأوصاف وتصنيف وأسعار</div>
        </div>
      </div>

      {/* 2. Primary Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setIsBusy(true);
                const res = await onExportCatalog(business.id, 'csv');
                setIsBusy(false);
                if (res.message) showToast(res.message, !res.success);
              }}
              className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>تصدير CSV</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setIsBusy(true);
                const res = await onExportCatalog(business.id, 'json');
                setIsBusy(false);
                if (res.message) showToast(res.message, !res.success);
              }}
              className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              تصدير JSON
            </button>

            <button
              type="button"
              data-testid="merchant-open-csv-import-btn"
              onClick={() => {
                setIsCsvPanelOpen((prev) => !prev);
                setIsCategoryPanelOpen(false);
              }}
              className={`text-xs font-bold px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                isCsvPanelOpen
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>استيراد CSV</span>
            </button>

            <button
              type="button"
              data-testid="merchant-manage-categories-btn"
              onClick={() => {
                setIsCategoryPanelOpen((prev) => !prev);
                setIsCsvPanelOpen(false);
                if (!renameFrom && categorySummaries.length > 0) {
                  setRenameFrom(categorySummaries[0].name);
                }
              }}
              className={`text-xs font-bold px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                isCategoryPanelOpen
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <FolderEdit className="w-3.5 h-3.5" />
              <span>إدارة الأقسام</span>
            </button>

            {stats.totalItems < maxLimit && (
              <button
                type="button"
                onClick={() => {
                  const res = onBulkAddDemo(business.id, 10);
                  if (res.success) {
                    showToast(`تمت إضافة ${res.added} أصناف سريعة للكتالوج وحفظها بالخادم.`);
                  }
                }}
                className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>+10 أصناف سريعة</span>
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="merchant-add-product-btn"
            disabled={stats.totalItems >= maxLimit}
            onClick={onOpenAddModal}
            className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة منتج أو خدمة جديدة</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="merchant-catalog-search"
              aria-label="بحث في أصناف الكتالوج"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم، كود SKU، أو القسم..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-8 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-emerald-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="تصفية حسب القسم"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <option value="all">جميع الأقسام ({categorySummaries.length})</option>
            {categorySummaries.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.totalCount})
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب الحالة"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <option value="all">كل الحالات</option>
            <option value="available">المتاح فقط</option>
            <option value="unavailable">غير المتاح</option>
            <option value="low_stock">مخزون منخفض / نفد</option>
            <option value="featured">الأصناف المميزة</option>
            <option value="discounted">أصناف عليها خصم</option>
          </select>

          {toastMsg && (
            <div
              role="status"
              className={`text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1.5 border ${
                toastMsg.isError
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {toastMsg.isError ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{toastMsg.text}</span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Collapsible CSV Import Panel (File Picker + Template + Paste) */}
      {isCsvPanelOpen && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-slate-900">استيراد منتجات الكتالوج (CSV)</h4>
              <p className="text-xs text-slate-500 mt-0.5">
                يدعم الأعمدة: الاسم، التصنيف، النوع، السعر، السعر قبل الخصم، الوحدة، الكود (SKU)، المخزون، مميز، مدة التجهيز، الوصف
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>رفع ملف CSV</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 rounded-xl cursor-pointer"
              >
                تنزيل قالب جاهز
              </button>
              <button
                type="button"
                onClick={() => setCsvText(CSV_TEMPLATE)}
                className="text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 px-3 py-1.5 rounded-xl cursor-pointer"
              >
                تعبئة مثال
              </button>
            </div>
          </div>

          <textarea
            aria-label="نص CSV لاستيراد الكتالوج"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={4}
            placeholder="الصق بيانات CSV هنا أو ارفع ملف .csv من جهازك..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-emerald-500"
          />

          {csvRowErrors.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
              <div className="font-bold">تنبيهات الصفوف المتخطاة ({csvRowErrors.length}):</div>
              {csvRowErrors.slice(0, 5).map((err, i) => (
                <div key={i}>
                  صف #{err.row}: {err.error}
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsCsvPanelOpen(false)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="button"
              disabled={isBusy || !csvText.trim()}
              onClick={async () => {
                setIsBusy(true);
                const res = await onImportCsv(business.id, csvText);
                setIsBusy(false);
                setCsvRowErrors(res.rowErrors || []);
                showToast(
                  res.message || (res.success ? 'تم الاستيراد بنجاح' : 'فشل الاستيراد'),
                  !res.success
                );
                if (res.success) {
                  setCsvText('');
                  if ((res.rowErrors || []).length === 0) {
                    setIsCsvPanelOpen(false);
                  }
                }
              }}
              className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white cursor-pointer"
            >
              تنفيذ الاستيراد وحفظ بالخادم
            </button>
          </div>
        </div>
      )}

      {/* 4. Collapsible Category Rename Panel */}
      {isCategoryPanelOpen && (
        <div
          data-testid="merchant-category-manager-panel"
          className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-black text-slate-900">إدارة وإعادة تسمية أقسام الكتالوج</h4>
              <p className="text-xs text-slate-500">
                تغيير اسم أي قسم يتم تطبيقه فوراً على جميع الأصناف المرتبطة به بالخادم.
              </p>
            </div>
            <button
              type="button"
              aria-label="إغلاق لوحة الأقسام"
              onClick={() => setIsCategoryPanelOpen(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="القسم الحالي"
              value={renameFrom}
              onChange={(e) => setRenameFrom(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 min-w-[180px]"
            >
              {categorySummaries.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.totalCount} صنف)
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-400 font-bold">إلى</span>
            <input
              type="text"
              aria-label="الاسم الجديد للقسم"
              value={renameTo}
              onChange={(e) => setRenameTo(e.target.value)}
              placeholder="اكتب الاسم الجديد للقسم..."
              className="flex-1 min-w-[200px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-hidden focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={isBusy || !renameFrom || !renameTo.trim() || renameFrom === renameTo.trim()}
              onClick={async () => {
                setIsBusy(true);
                const res = await onRenameCategory(business.id, renameFrom, renameTo.trim());
                setIsBusy(false);
                showToast(res.message || 'تم تحديث القسم', !res.success);
                if (res.success) {
                  setRenameFrom(renameTo.trim());
                  setRenameTo('');
                }
              }}
              className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white cursor-pointer whitespace-nowrap"
            >
              تطبيق التسمية الجديدة
            </button>
          </div>
        </div>
      )}

      {/* 5. Contextual Multi-Select Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div
          data-testid="merchant-bulk-actions-bar"
          className="bg-slate-900 text-white rounded-2xl p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="bg-emerald-500 text-slate-950 font-black px-2.5 py-0.5 rounded-lg tabular-nums">
                {selectedIds.length} محدد
              </span>
              <span className="text-slate-300">إجراءات جماعية فورية على الأصناف المختارة:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  setIsBusy(true);
                  const res = await onBulkAvailability(business.id, {
                    isAvailable: true,
                    productIds: selectedIds,
                  });
                  setIsBusy(false);
                  showToast(res.message || 'تم تفعيل التوفر', !res.success);
                  if (res.success) setSelectedIds([]);
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                تفعيل التوفر
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  setIsBusy(true);
                  const res = await onBulkAvailability(business.id, {
                    isAvailable: false,
                    productIds: selectedIds,
                  });
                  setIsBusy(false);
                  showToast(res.message || 'تم إيقاف التوفر', !res.success);
                  if (res.success) setSelectedIds([]);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                إيقاف مؤقت
              </button>

              <button
                type="button"
                onClick={() => setIsBulkPriceOpen((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Percent className="w-3.5 h-3.5" />
                <span>تعديل الأسعار جماعياً</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setIsBulkPriceOpen(false);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                إلغاء التحديد
              </button>
            </div>
          </div>

          {isBulkPriceOpen && (
            <div className="pt-3 border-t border-slate-700/80 flex flex-wrap items-center gap-2.5 text-xs">
              <select
                aria-label="نوع تعديل السعر"
                value={bulkPriceMode}
                onChange={(e) => setBulkPriceMode(e.target.value as 'percentage' | 'fixed')}
                className="bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-1.5 font-bold"
              >
                <option value="percentage">نسبة مئوية (%)</option>
                <option value="fixed">مبلغ ثابت ({currency})</option>
              </select>

              <input
                type="number"
                aria-label="قيمة تعديل السعر"
                value={bulkPriceValue}
                onChange={(e) => setBulkPriceValue(e.target.value)}
                placeholder="مثال: -15 لخصم 15%"
                className="w-36 bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-1.5 font-bold tabular-nums"
              />

              <label className="flex items-center gap-1.5 text-slate-200 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkApplyAsDiscount}
                  onChange={(e) => setBulkApplyAsDiscount(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>إظهار السعر القديم كـ "قبل الخصم"</span>
              </label>

              <button
                type="button"
                disabled={isBusy || !bulkPriceValue.trim()}
                onClick={async () => {
                  setIsBusy(true);
                  const res = await onBulkPrice(business.id, {
                    mode: bulkPriceMode,
                    value: Number(bulkPriceValue),
                    applyAsDiscount: bulkApplyAsDiscount,
                    productIds: selectedIds,
                  });
                  setIsBusy(false);
                  showToast(res.message || 'تم تعديل الأسعار', !res.success);
                  if (res.success) {
                    setIsBulkPriceOpen(false);
                    setSelectedIds([]);
                  }
                }}
                className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black cursor-pointer flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تطبيق التعديل</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* 6. Products Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    aria-label="تحديد جميع الأصناف المعروضة"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="rounded accent-emerald-600 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">الصورة</th>
                <th className="py-3 px-3">اسم الصنف / SKU</th>
                <th className="py-3 px-3">النوع</th>
                <th className="py-3 px-3">التصنيف</th>
                <th className="py-3 px-3">السعر ({currency})</th>
                <th className="py-3 px-3">المخزون</th>
                <th className="py-3 px-3">الحالة</th>
                <th className="py-3 px-3 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-400">
                    لا توجد منتجات أو خدمات مطابقة لمعايير البحث الحالية.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const stockStatus = getProductStockStatus(p);
                  const isChecked = selectedIds.includes(p.id);
                  const variantsCount = (p.variants || []).length;

                  return (
                    <tr
                      key={p.id}
                      className={`transition-colors ${
                        isChecked ? 'bg-emerald-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`تحديد ${p.name}`}
                          checked={isChecked}
                          onChange={() => toggleSelectOne(p.id)}
                          className="rounded accent-emerald-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <img
                          src={resolveProductImage(p, business.functionalGroupId)}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover bg-slate-100 border border-slate-200"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = resolveProductImage(
                              null,
                              business.functionalGroupId
                            );
                          }}
                        />
                      </td>
                      <td className="py-3 px-3 max-w-[240px]">
                        <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                          <span className="truncate">{p.name}</span>
                          {p.isFeatured && (
                            <Star
                              className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0"
                              aria-label="صنف مميز"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          {p.sku && <span className="font-mono">SKU: {p.sku}</span>}
                          {variantsCount > 0 && <span>· {variantsCount} خيارات</span>}
                          {!p.sku && variantsCount === 0 && p.description && (
                            <span className="truncate max-w-[200px]">{p.description}</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-semibold whitespace-nowrap">
                        {p.type === 'service' ? 'خدمة' : 'منتج'}
                      </td>
                      <td className="py-3 px-3 text-slate-700 font-semibold whitespace-nowrap">
                        {p.category}
                      </td>
                      <td className="py-3 px-3 font-black text-slate-900 tabular-nums whitespace-nowrap">
                        <div>
                          {p.price.toLocaleString('ar-EG')} {currency}
                        </div>
                        {p.comparePrice && p.comparePrice > p.price && (
                          <div className="text-[10px] text-slate-400 line-through font-normal">
                            {p.comparePrice.toLocaleString('ar-EG')} {currency}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                        {stockStatus === 'unlimited' ? (
                          <span className="text-slate-500 font-semibold">غير محدود</span>
                        ) : stockStatus === 'out_of_stock' ? (
                          <span className="text-rose-700 font-bold">نفدت الكمية (0)</span>
                        ) : stockStatus === 'low_stock' ? (
                          <span className="text-amber-700 font-bold">منخفض ({p.stockQuantity})</span>
                        ) : (
                          <span className="text-emerald-700 font-bold">متوفر ({p.stockQuantity})</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          aria-label={`تبديل توفر ${p.name}`}
                          onClick={async () => {
                            const res = await onToggleAvailability(p.id);
                            if (!res.success && res.message) {
                              showToast(res.message, true);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                            p.isAvailable !== false
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {p.isAvailable !== false ? 'متاح' : 'غير متاح'}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            aria-label={`نسخ ${p.name}`}
                            disabled={isBusy || stats.totalItems >= maxLimit}
                            onClick={async () => {
                              setIsBusy(true);
                              const res = await onDuplicateProduct(business.id, p.id);
                              setIsBusy(false);
                              if (res.message) showToast(res.message, !res.success);
                            }}
                            className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-indigo-700 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
                            title="إنشاء نسخة سريعة من الصنف"
                          >
                            <Copy className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            aria-label={`تعديل ${p.name}`}
                            onClick={() => onOpenEditModal(p)}
                            className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-emerald-700 rounded-lg transition-colors cursor-pointer"
                            title="تعديل الصنف"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          {confirmDeleteId === p.id ? (
                            <button
                              type="button"
                              aria-label={`تأكيد حذف ${p.name}`}
                              onClick={() => {
                                onDeleteProduct(p.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 bg-rose-600 text-white text-[10px] font-black rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              تأكيد الحذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`حذف ${p.name}`}
                              onClick={() => setConfirmDeleteId(p.id)}
                              className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                              title="حذف الصنف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
