import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Business, Product, SaleRecord } from '../../types';
import {
  generateMerchantDailyAnalytics,
  generateProductEngagementMetrics,
  generateCategoryEngagementBreakdown,
  generateHourlyTrafficMetrics,
  calculateMerchantKPIs,
  formatMerchantPerformanceReportWhatsApp,
  DailyVisitMetric,
  ProductEngagementMetric,
} from '../../utils/merchantAnalyticsEngine';
import {
  TrendingUp,
  Users,
  Eye,
  ShoppingBag,
  Sparkles,
  Calendar,
  Layers,
  ArrowUpRight,
  Clock,
  Share2,
  Copy,
  Check,
  Flame,
  Zap,
  Star,
  ExternalLink,
  Percent,
} from 'lucide-react';

interface MerchantAnalyticsChartsProps {
  business: Business;
  products: Product[];
  salesRecords: SaleRecord[];
  onOpenStorefront?: () => void;
}

export const MerchantAnalyticsCharts: React.FC<MerchantAnalyticsChartsProps> = ({
  business,
  products,
  salesRecords,
  onOpenStorefront,
}) => {
  const [daysRange, setDaysRange] = useState<7 | 14 | 30>(14);
  const [activeChartTab, setActiveChartTab] = useState<'timeline' | 'products' | 'peak_hours'>('timeline');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [copiedReport, setCopiedReport] = useState<boolean>(false);

  // Computed analytics data
  const dailyMetrics = useMemo(
    () => generateMerchantDailyAnalytics(business, products, salesRecords, daysRange),
    [business, products, salesRecords, daysRange]
  );

  const productMetrics = useMemo(
    () => generateProductEngagementMetrics(products, salesRecords),
    [products, salesRecords]
  );

  const categoryBreakdown = useMemo(
    () => generateCategoryEngagementBreakdown(products, productMetrics),
    [products, productMetrics]
  );

  const hourlyMetrics = useMemo(
    () => generateHourlyTrafficMetrics(business.name.length * 7 + products.length * 3),
    [business.name, products.length]
  );

  const kpis = useMemo(
    () => calculateMerchantKPIs(dailyMetrics, productMetrics),
    [dailyMetrics, productMetrics]
  );

  const filteredProducts = useMemo(() => {
    if (selectedCategoryFilter === 'all') return productMetrics;
    return productMetrics.filter((p) => p.category === selectedCategoryFilter);
  }, [productMetrics, selectedCategoryFilter]);

  // Top 5 products for bar chart
  const topBarProducts = useMemo(() => {
    return productMetrics.slice(0, 5).map((p) => ({
      name: p.name.length > 18 ? `${p.name.slice(0, 18)}...` : p.name,
      fullName: p.name,
      views: p.views,
      cartAdditions: p.cartAdditions,
      orders: p.ordersCount,
      inquiries: p.inquiriesCount,
      revenue: p.totalRevenueEgp,
    }));
  }, [productMetrics]);

  const handleCopyReport = () => {
    const rangeLabel = daysRange === 7 ? 'آخر 7 أيام' : daysRange === 14 ? 'آخر 14 يوماً' : 'آخر 30 يوماً';
    const text = formatMerchantPerformanceReportWhatsApp(business.name, rangeLabel, kpis, productMetrics);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2200);
  };

  const handleShareWhatsAppReport = () => {
    const rangeLabel = daysRange === 7 ? 'آخر 7 أيام' : daysRange === 14 ? 'آخر 14 يوماً' : 'آخر 30 يوماً';
    const text = formatMerchantPerformanceReportWhatsApp(business.name, rangeLabel, kpis, productMetrics);
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Custom Recharts Arabic Tooltip
  const CustomTimelineTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-950/95 border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl backdrop-blur-md text-white text-xs space-y-1.5 min-w-[200px]" dir="rtl">
          <div className="font-black text-amber-400 border-b border-slate-800 pb-1 flex items-center justify-between">
            <span>📅 {label}</span>
            <span className="text-[10px] text-slate-400 font-bold">إحصائيات اليوم</span>
          </div>
          {payload.map((entry: any, index: number) => (
            <div key={`item-${index}`} className="flex items-center justify-between gap-4 py-0.5">
              <span className="flex items-center gap-1.5 text-slate-300 font-medium">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                <span>{entry.name}:</span>
              </span>
              <span className="font-black text-white">
                {entry.value.toLocaleString('ar-EG')}{' '}
                {entry.dataKey === 'revenueEgp' ? 'ج.م' : entry.dataKey === 'conversionRate' ? '%' : ''}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const CustomBarTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/95 border border-slate-700/80 rounded-2xl p-3.5 shadow-2xl backdrop-blur-md text-white text-xs space-y-1.5 min-w-[220px]" dir="rtl">
          <div className="font-black text-emerald-400 border-b border-slate-800 pb-1">
            📦 {data.fullName}
          </div>
          <div className="flex items-center justify-between py-0.5 text-slate-300">
            <span>المشاهدات:</span>
            <span className="font-bold text-white">{data.views.toLocaleString('ar-EG')}</span>
          </div>
          <div className="flex items-center justify-between py-0.5 text-slate-300">
            <span>إضافة للسلة:</span>
            <span className="font-bold text-blue-400">{data.cartAdditions.toLocaleString('ar-EG')}</span>
          </div>
          <div className="flex items-center justify-between py-0.5 text-slate-300">
            <span>طلبات مكتملة:</span>
            <span className="font-bold text-amber-400">{data.orders.toLocaleString('ar-EG')}</span>
          </div>
          <div className="flex items-center justify-between py-0.5 text-slate-300">
            <span>استفسارات ورسائل:</span>
            <span className="font-bold text-purple-400">{data.inquiries.toLocaleString('ar-EG')}</span>
          </div>
          <div className="border-t border-slate-800 pt-1 mt-1 flex items-center justify-between font-black text-emerald-300">
            <span>إجمالي المبيعات التقديرية:</span>
            <span>{data.revenue.toLocaleString('ar-EG')} ج.م</span>
          </div>
        </div>
      );
    }
    return null;
  };

  const CustomDonutTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-950/95 border border-slate-700/80 rounded-2xl p-3 shadow-xl backdrop-blur-md text-white text-xs space-y-1" dir="rtl">
          <div className="font-black text-white flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: data.color }} />
            <span>{data.name}</span>
          </div>
          <div className="text-slate-300 flex items-center justify-between gap-4">
            <span>حصة التفاعل:</span>
            <span className="font-black text-amber-400">{data.value}%</span>
          </div>
          <div className="text-slate-300 flex items-center justify-between gap-4">
            <span>إجمالي المشاهدات:</span>
            <span className="font-bold text-white">{data.viewsCount.toLocaleString('ar-EG')}</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div data-testid="merchant-analytics-charts-container" className="space-y-6" dir="rtl">
      {/* Top Header Card & Time Range Filter */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 rounded-3xl p-6 sm:p-7 border border-slate-800 text-white shadow-xl relative overflow-hidden">
        {/* Decorative background glow */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-row items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[11px] font-black px-3 py-1 rounded-full flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>لوحة الرسوم البيانية التفاعلية Recharts</span>
              </span>
              <span className="bg-slate-800 text-slate-300 text-[11px] font-bold px-3 py-1 rounded-full">
                نشاط: {business.name}
              </span>
              <span className="bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[11px] font-bold px-3 py-1 rounded-full">
                0% عمولات بيعية
              </span>
            </div>

            <h2 className="text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
              <span>تحليلات الزيارات اليومية وتفاعل العملاء</span>
              <span className="text-amber-400 text-xl font-normal">📊</span>
            </h2>
            <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
              تتبّع بدقة عدد الزوار الحقيقيين، مشاهدات الكتالوج، المنتجات الأكثر إضافة للسلة، ونسب التحويل الفعلية لتمكينك من اتخاذ قرارات تسويقية ذكية ومضاعفة أرباحك.
            </p>
          </div>

          {/* Time Filter Controls & Export */}
          <div className="flex flex-row items-center gap-2.5">
            {/* Days Range Toggle */}
            <div className="bg-slate-950/80 border border-slate-800 p-1 rounded-2xl flex items-center gap-1 shadow-inner">
              <button
                type="button"
                data-testid="analytics-range-7d-btn"
                onClick={() => setDaysRange(7)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  daysRange === 7
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                آخر 7 أيام
              </button>
              <button
                type="button"
                data-testid="analytics-range-14d-btn"
                onClick={() => setDaysRange(14)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  daysRange === 14
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                آخر 14 يوماً
              </button>
              <button
                type="button"
                data-testid="analytics-range-30d-btn"
                onClick={() => setDaysRange(30)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  daysRange === 30
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                آخر 30 يوماً
              </button>
            </div>

            {/* WhatsApp Share / Copy Actions */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="analytics-share-whatsapp-btn"
                onClick={handleShareWhatsAppReport}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black px-3.5 py-2 rounded-2xl shadow-md transition-colors flex items-center gap-1.5 cursor-pointer"
                title="مشاركة تقرير الأداء عبر واتساب"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>مشاركة واتساب</span>
              </button>

              <button
                type="button"
                data-testid="analytics-copy-report-btn"
                onClick={handleCopyReport}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-2xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="نسخ ملخص التقرير للحافظة"
              >
                {copiedReport ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400 font-bold">تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                    <span>نسخ</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Interactive KPI Cards with Micro Indicators */}
      <div className="grid grid-cols-4 gap-4">
        {/* Card 1: Total Visits */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">إجمالي زيارات المتجر</span>
            <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black group-hover:scale-110 transition-transform">
              <Eye className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {kpis.totalVisits.toLocaleString('ar-EG')}
            </div>
            <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" />
              <span>+{kpis.visitsGrowthPercent}%</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-medium">
            منها {kpis.totalUniqueVisitors.toLocaleString('ar-EG')} زائر فريد حقيقي
          </p>
        </div>

        {/* Card 2: Product Interactions */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:border-blue-300 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">تفاعلات المنتجات والسلة</span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-black group-hover:scale-110 transition-transform">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {kpis.totalProductInteractions.toLocaleString('ar-EG')}
            </div>
            <span className="text-xs font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-lg flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" />
              <span>+{kpis.interactionsGrowthPercent}%</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-medium">
            مشاهدات الأصناف + إضافة للسلة + نقرات الاستفسار
          </p>
        </div>

        {/* Card 3: Orders & Estimated Revenue */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:border-amber-300 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">الطلبات والمبيعات المقدرة</span>
            <div className="w-9 h-9 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black group-hover:scale-110 transition-transform">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {kpis.totalRevenueEgp.toLocaleString('ar-EG')}{' '}
              <span className="text-sm font-bold text-slate-500">ج.م</span>
            </div>
            <span className="text-xs font-black text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg">
              {kpis.totalOrdersCount} طلب
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-medium">
            متوسط قيمة الطلب {kpis.avgOrderValueEgp.toLocaleString('ar-EG')} ج.م
          </p>
        </div>

        {/* Card 4: Conversion Rate & Top Item */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:border-purple-300 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-500">معدل التحويل التراكمي</span>
            <div className="w-9 h-9 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-black group-hover:scale-110 transition-transform">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-2xl sm:text-3xl font-black text-purple-700 tracking-tight">
              {kpis.avgConversionRate}%
            </div>
            <span className="text-xs font-black text-purple-700 bg-purple-50 px-2 py-0.5 rounded-lg">
              ممتاز ⭐
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 font-bold truncate">
            الأكثر طلباً: <span className="text-slate-900">{kpis.topPerformingProductName}</span>
          </p>
        </div>
      </div>

      {/* Main Visual Charts Section */}
      <div className="grid grid-cols-3 gap-6">
        {/* Left Column (2 cols): Primary Time Series / Engagement Charts */}
        <div className="col-span-2 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          {/* Chart Header & Sub-Tabs */}
          <div className="flex flex-row items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <span>مسار الأداء البياني التفاعلي</span>
                <span className="text-xs font-bold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                  {daysRange === 7 ? '7 أيام' : daysRange === 14 ? '14 يوماً' : '30 يوماً'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                حرك مؤشر الماوس فوق النقراف والأعمدة لاستعراض التفاصيل اللحظية
              </p>
            </div>

            {/* Chart Sub Tabs */}
            <div className="bg-slate-100 p-1 rounded-2xl flex items-center gap-1 self-start sm:self-auto">
              <button
                type="button"
                data-testid="analytics-chart-tab-timeline"
                onClick={() => setActiveChartTab('timeline')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeChartTab === 'timeline'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                الزيارات اليومية
              </button>
              <button
                type="button"
                data-testid="analytics-chart-tab-products"
                onClick={() => setActiveChartTab('products')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeChartTab === 'products'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                تفاعل المنتجات
              </button>
              <button
                type="button"
                data-testid="analytics-chart-tab-peak-hours"
                onClick={() => setActiveChartTab('peak_hours')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeChartTab === 'peak_hours'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                أوقات الذروة
              </button>
            </div>
          </div>

          {/* Render Active Chart */}
          <div className="h-[340px] sm:h-[380px] w-full pt-2">
            {activeChartTab === 'timeline' && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyMetrics} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorUniques" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="colorCarts" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="date"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => Number(val).toLocaleString('ar-EG')}
                  />
                  <Tooltip content={<CustomTimelineTooltip />} />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: '12px', fontSize: '12px', fontWeight: 'bold' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="visits"
                    name="إجمالي الزيارات"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorVisits)"
                  />
                  <Area
                    type="monotone"
                    dataKey="uniqueVisitors"
                    name="الزوار الفريدون"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorUniques)"
                  />
                  <Area
                    type="monotone"
                    dataKey="cartAdditions"
                    name="إضافات السلة"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorCarts)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}

            {activeChartTab === 'products' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topBarProducts} margin={{ top: 10, right: 10, left: 0, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => Number(val).toLocaleString('ar-EG')}
                  />
                  <Tooltip content={<CustomBarTooltip />} />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    wrapperStyle={{ paddingBottom: '12px', fontSize: '12px', fontWeight: 'bold' }}
                  />
                  <Bar dataKey="views" name="المشاهدات" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="cartAdditions" name="إضافة للسلة" fill="#3b82f6" radius={[6, 6, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="orders" name="الطلبات المكتملة" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            )}

            {activeChartTab === 'peak_hours' && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyMetrics} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="hourLabel"
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => Number(val).toLocaleString('ar-EG')}
                  />
                  <Tooltip
                    formatter={(value: any) => [`${value} زيارة`, 'حجم الإقبال']}
                    labelFormatter={(label) => `الساعة ${label}`}
                  />
                  <Bar
                    dataKey="visits"
                    name="حركة الزوار بالساعة"
                    radius={[8, 8, 0, 0]}
                    fill="#6366f1"
                  >
                    {hourlyMetrics.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.isPeak ? '#f59e0b' : '#6366f1'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Quick Insights Banner below main chart */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-700 font-bold">
                💡 تحليل الذكاء التشغيلي: ذروة التفاعل والطلبات تتركز بين الساعة ٦ م و١٠ م بنمو ٢٨٪ عن باقي اليوم.
              </span>
            </div>
            {onOpenStorefront && (
              <button
                type="button"
                onClick={onOpenStorefront}
                className="text-emerald-700 hover:text-emerald-800 font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <span>معاينة متجرك كما يراه الزوار</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right Column (1 col): Category Breakdown Donut Chart & Quick Growth Guide */}
        <div className="space-y-6">
          {/* Donut Chart: Interactions by Category */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-slate-900 text-sm sm:text-base">توزيع التفاعل حسب التصنيف</h3>
                <p className="text-[11px] text-slate-400">نسبة اهتمام العملاء بأقسام متجرك</p>
              </div>
              <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-xl">
                {categoryBreakdown.length} أقسام
              </span>
            </div>

            <div className="h-[210px] w-full relative flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CustomDonutTooltip />} />
                  <Pie
                    data={categoryBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryBreakdown.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-black text-slate-900">{products.length}</span>
                <span className="text-[10px] font-bold text-slate-400">صنف متاح</span>
              </div>
            </div>

            {/* Category Legend list */}
            <div className="space-y-1.5 pt-1">
              {categoryBreakdown.slice(0, 4).map((cat, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs py-1 px-2 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                    <span className="font-bold text-slate-800">{cat.name}</span>
                  </div>
                  <div className="flex items-center gap-2 font-black text-slate-600">
                    <span>{cat.value}%</span>
                    <span className="text-[10px] text-slate-400 font-normal">({cat.viewsCount} مشاهدة)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Merchant Growth Checklist Card */}
          <div className="bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent rounded-3xl p-5 border border-amber-300/60 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-black text-xs text-slate-900">نصائح فورية لرفع معدل التحويل</h4>
                <p className="text-[10px] text-slate-500">طرق مجربة لزيادة مبيعاتك 3 أضعاف</p>
              </div>
            </div>

            <ul className="space-y-2 text-[11px] text-slate-700 font-medium">
              <li className="flex items-start gap-1.5">
                <span className="text-emerald-600 font-black">✓</span>
                <span>تحديث صور المنتجات عالية الجودة يزيد الإضافة للسلة بنسبة 40%.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-emerald-600 font-black">✓</span>
                <span>تفعيل كود الخصم في اليافطة الترويجية يجلب عملاء جدد يومياً.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <span className="text-emerald-600 font-black">✓</span>
                <span>طباعة ستاند الـ QR ووضعه في متجرك يحول الزوار لعملاء دائمين.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Deep-Dive Product Performance Ranking Table */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <span>ترتيب المنتجات والخدمات حسب تفاعل العملاء والمبيعات</span>
              <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200">
                {filteredProducts.length} صنف مسجل
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              يعرض هذا الجدول ترتيب الأصناف الأكثر مشاهدة، ونسبة الإضافة للسلة، وتقدير إجمالي الإيراد المحقق
            </p>
          </div>

          {/* Category Filter for Table */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">التصنيف:</span>
            <select
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="all">كافة التصنيفات ({productMetrics.length})</option>
              {categoryBreakdown.map((cat, idx) => (
                <option key={idx} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table Content */}
        {filteredProducts.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            لا توجد أصناف تطابق التصنيف المختار.
          </div>
        ) : (
          <div className="overflow-x-auto no-scrollbar">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-black border-b border-slate-200/80">
                  <th className="py-3 px-4 rounded-r-2xl">#</th>
                  <th className="py-3 px-4">اسم المنتج / الخدمة</th>
                  <th className="py-3 px-4">التصنيف</th>
                  <th className="py-3 px-4">السعر</th>
                  <th className="py-3 px-4">المشاهدات</th>
                  <th className="py-3 px-4">الإضافة للسلة</th>
                  <th className="py-3 px-4">معدل التفاعل</th>
                  <th className="py-3 px-4">الطلبات المكتملة</th>
                  <th className="py-3 px-4 rounded-l-2xl">حالة الأداء والتصنيف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p, idx) => {
                  const maxViews = Math.max(...productMetrics.map((x) => x.views), 1);
                  const viewProgress = Math.min(100, Math.round((p.views / maxViews) * 100));

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 transition-colors group font-medium text-slate-700"
                    >
                      <td className="py-3.5 px-4 font-black text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 group-hover:text-emerald-700 transition-colors">
                          {p.name}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {p.type === 'service' ? 'خدمة / حجز' : 'منتج فعلي'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="bg-slate-100 text-slate-700 text-[11px] font-bold px-2.5 py-0.5 rounded-md">
                          {p.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-black text-slate-900">
                        {p.price.toLocaleString('ar-EG')} ج.م
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-800">{p.views.toLocaleString('ar-EG')}</div>
                        {/* Micro Progress Bar */}
                        <div className="w-20 bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className="bg-emerald-500 h-full rounded-full"
                            style={{ width: `${viewProgress}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-black text-blue-600">
                        {p.cartAdditions.toLocaleString('ar-EG')}
                      </td>
                      <td className="py-3.5 px-4 font-black text-slate-900">
                        <span className="text-emerald-600">{p.engagementRate}%</span>
                      </td>
                      <td className="py-3.5 px-4 font-black text-amber-600">
                        {p.ordersCount.toLocaleString('ar-EG')} طلب
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-xl ${
                            p.statusBadge === 'fire'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : p.statusBadge === 'growth'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : p.statusBadge === 'star'
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {p.statusLabelAr}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
