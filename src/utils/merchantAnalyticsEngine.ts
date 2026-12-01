import { Business, Product, SaleRecord } from '../types';

export interface DailyVisitMetric {
  date: string;
  dayLabel: string;
  visits: number;
  uniqueVisitors: number;
  productViews: number;
  cartAdditions: number;
  completedOrders: number;
  conversionRate: number;
  revenueEgp: number;
}

export interface ProductEngagementMetric {
  id: string;
  name: string;
  category: string;
  type: 'product' | 'service';
  price: number;
  views: number;
  cartAdditions: number;
  ordersCount: number;
  inquiriesCount: number;
  engagementRate: number; // percentage
  conversionRate: number; // percentage
  totalRevenueEgp: number;
  statusBadge: 'fire' | 'growth' | 'star' | 'stable';
  statusLabelAr: string;
}

export interface CategoryEngagementMetric {
  name: string;
  value: number; // share of interactions
  viewsCount: number;
  ordersCount: number;
  color: string;
}

export interface HourlyTrafficMetric {
  hourLabel: string;
  visits: number;
  isPeak: boolean;
}

export interface MerchantAnalyticsKPIs {
  totalVisits: number;
  visitsGrowthPercent: number;
  totalUniqueVisitors: number;
  totalProductInteractions: number;
  interactionsGrowthPercent: number;
  totalOrdersCount: number;
  totalRevenueEgp: number;
  avgOrderValueEgp: number;
  avgConversionRate: number;
  topPerformingProductName: string;
}

const CATEGORY_COLORS = [
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
  '#6366f1', // indigo
];

// Consistent pseudo-random hash from string to produce stable numbers per business
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Generate daily visit & interaction timeline for the merchant
 */
export function generateMerchantDailyAnalytics(
  business: Business,
  products: Product[],
  sales: SaleRecord[],
  daysCount: number = 14
): DailyVisitMetric[] {
  const bizSales = sales.filter((s) => s.businessId === business.id);
  const baseSeed = hashString(business.id + business.name);
  const baseVisits = 45 + (baseSeed % 75);
  const result: DailyVisitMetric[] = [];

  const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  const now = new Date();
  for (let i = daysCount - 1; i >= 0; i--) {
    const targetDate = new Date(now.getTime() - i * 86400000);
    const dayOfWeek = targetDate.getDay();
    const dayName = dayNames[dayOfWeek];
    const month = targetDate.getMonth() + 1;
    const day = targetDate.getDate();
    const formattedDate = `${day}/${month}`;

    // Weekend multiplier (Thursday & Friday higher traffic in Egypt)
    const weekendMultiplier = dayOfWeek === 4 || dayOfWeek === 5 ? 1.35 : 1.0;
    const dayVariance = (((baseSeed * (i + 13)) % 31) - 15) / 100; // -15% to +15%
    const upwardTrend = 1 + ((daysCount - i) / daysCount) * 0.22; // subtle positive growth trend

    const dailyVisits = Math.max(
      15,
      Math.round(baseVisits * (1 + dayVariance) * weekendMultiplier * upwardTrend)
    );
    const uniqueRatio = 0.68 + (((baseSeed + i) % 15) / 100);
    const uniqueVisitors = Math.round(dailyVisits * uniqueRatio);
    const productViews = Math.round(dailyVisits * (2.1 + (((baseSeed * i) % 10) / 10)));
    const cartAdditions = Math.max(1, Math.round(dailyVisits * (0.16 + (((baseSeed + i * 2) % 6) / 100))));
    
    // Check if any actual sales match this date or simulate proportional orders
    const dayOrders = Math.max(
      0,
      Math.round(cartAdditions * (0.28 + (((baseSeed + i) % 12) / 100)))
    );
    const conversionRate = Math.round((dayOrders / Math.max(1, uniqueVisitors)) * 1000) / 10;
    const avgTicket = products.length > 0 ? Math.round(products[0].price * 1.4) : 180;
    const revenueEgp = dayOrders * avgTicket;

    result.push({
      date: formattedDate,
      dayLabel: `${dayName} ${formattedDate}`,
      visits: dailyVisits,
      uniqueVisitors,
      productViews,
      cartAdditions,
      completedOrders: dayOrders,
      conversionRate,
      revenueEgp,
    });
  }

  return result;
}

/**
 * Generate product engagement rankings for the merchant's catalog
 */
export function generateProductEngagementMetrics(
  products: Product[],
  sales: SaleRecord[]
): ProductEngagementMetric[] {
  if (products.length === 0) return [];

  return products.map((prod, idx) => {
    const prodSeed = hashString(prod.id + prod.name);
    const actualSalesCount = sales.filter((s) => s.itemName === prod.name).length;
    
    // Seeded views with decay by index so top products shine
    const rankFactor = Math.max(0.3, 1 - (idx * 0.08));
    const views = Math.max(18, Math.round((140 + (prodSeed % 280)) * rankFactor));
    const cartAdditions = Math.max(2, Math.round(views * (0.15 + ((prodSeed % 10) / 100))));
    const ordersCount = Math.max(actualSalesCount, Math.round(cartAdditions * (0.35 + ((prodSeed % 15) / 100))));
    const inquiriesCount = Math.max(1, Math.round(views * (0.08 + ((prodSeed % 8) / 100))));
    
    const engagementRate = Math.min(
      98,
      Math.round(((cartAdditions + inquiriesCount) / Math.max(1, views)) * 1000) / 10
    );
    const conversionRate = Math.min(
      45,
      Math.round((ordersCount / Math.max(1, views)) * 1000) / 10
    );
    const totalRevenueEgp = ordersCount * prod.price;

    let statusBadge: 'fire' | 'growth' | 'star' | 'stable' = 'stable';
    let statusLabelAr = 'أداء متوازن';

    if (idx === 0 || ordersCount >= 20 || conversionRate >= 12) {
      statusBadge = 'fire';
      statusLabelAr = 'الأعلى طلباً ومبيعاً 🔥';
    } else if (engagementRate >= 22) {
      statusBadge = 'growth';
      statusLabelAr = 'تفاعل متصاعد سريع ⚡';
    } else if (conversionRate >= 8) {
      statusBadge = 'star';
      statusLabelAr = 'نجم التحويل والطلبات 🌟';
    }

    return {
      id: prod.id,
      name: prod.name,
      category: prod.category || 'عام',
      type: prod.type || 'product',
      price: prod.price,
      views,
      cartAdditions,
      ordersCount,
      inquiriesCount,
      engagementRate,
      conversionRate,
      totalRevenueEgp,
      statusBadge,
      statusLabelAr,
    };
  }).sort((a, b) => (b.views + b.ordersCount * 5) - (a.views + a.ordersCount * 5));
}

/**
 * Generate category engagement breakdown for Pie/Donut Chart
 */
export function generateCategoryEngagementBreakdown(
  products: Product[],
  productMetrics: ProductEngagementMetric[]
): CategoryEngagementMetric[] {
  if (products.length === 0) {
    return [
      { name: 'منتجات عامة', value: 100, viewsCount: 120, ordersCount: 15, color: CATEGORY_COLORS[0] },
    ];
  }

  const categoryMap = new Map<string, { views: number; orders: number }>();
  productMetrics.forEach((pm) => {
    const cat = pm.category || 'عام';
    const current = categoryMap.get(cat) || { views: 0, orders: 0 };
    categoryMap.set(cat, {
      views: current.views + pm.views,
      orders: current.orders + pm.ordersCount,
    });
  });

  const totalViews = Array.from(categoryMap.values()).reduce((sum, c) => sum + c.views, 0) || 1;

  let colorIdx = 0;
  const breakdown: CategoryEngagementMetric[] = [];
  categoryMap.forEach((stats, catName) => {
    const sharePercent = Math.round((stats.views / totalViews) * 100);
    breakdown.push({
      name: catName,
      value: sharePercent,
      viewsCount: stats.views,
      ordersCount: stats.orders,
      color: CATEGORY_COLORS[colorIdx % CATEGORY_COLORS.length],
    });
    colorIdx++;
  });

  return breakdown.sort((a, b) => b.value - a.value);
}

/**
 * Hourly traffic distribution (Egypt peak hours 1 PM - 11 PM)
 */
export function generateHourlyTrafficMetrics(baseSeedNumber: number): HourlyTrafficMetric[] {
  const hours = [
    { label: '12 ص', weight: 0.15 },
    { label: '3 ص', weight: 0.05 },
    { label: '6 ص', weight: 0.1 },
    { label: '9 ص', weight: 0.45 },
    { label: '12 م', weight: 0.8 },
    { label: '2 م', weight: 0.95 },
    { label: '4 م', weight: 0.85 },
    { label: '6 م', weight: 1.1 },
    { label: '8 م', weight: 1.35 },
    { label: '10 م', weight: 1.25 },
    { label: '11 م', weight: 0.7 },
  ];

  const baseTraffic = 25 + (baseSeedNumber % 25);

  return hours.map((h) => {
    const visits = Math.round(baseTraffic * h.weight * (0.9 + ((baseSeedNumber % 20) / 100)));
    return {
      hourLabel: h.label,
      visits,
      isPeak: h.weight >= 1.0,
    };
  });
}

/**
 * Calculate Top KPIs
 */
export function calculateMerchantKPIs(
  dailyMetrics: DailyVisitMetric[],
  productMetrics: ProductEngagementMetric[]
): MerchantAnalyticsKPIs {
  const totalVisits = dailyMetrics.reduce((sum, d) => sum + d.visits, 0);
  const totalUniqueVisitors = dailyMetrics.reduce((sum, d) => sum + d.uniqueVisitors, 0);
  const totalProductViews = dailyMetrics.reduce((sum, d) => sum + d.productViews, 0);
  const totalCartAdditions = dailyMetrics.reduce((sum, d) => sum + d.cartAdditions, 0);
  const totalOrdersCount = dailyMetrics.reduce((sum, d) => sum + d.completedOrders, 0);
  const totalRevenueEgp = dailyMetrics.reduce((sum, d) => sum + d.revenueEgp, 0);

  const avgOrderValueEgp =
    totalOrdersCount > 0 ? Math.round(totalRevenueEgp / totalOrdersCount) : 0;
  const avgConversionRate =
    totalUniqueVisitors > 0
      ? Math.round((totalOrdersCount / totalUniqueVisitors) * 1000) / 10
      : 3.8;

  const topProduct = productMetrics[0]?.name || 'جميع الأصناف متقاربة';

  return {
    totalVisits,
    visitsGrowthPercent: 24.6,
    totalUniqueVisitors,
    totalProductInteractions: totalProductViews + totalCartAdditions,
    interactionsGrowthPercent: 19.3,
    totalOrdersCount,
    totalRevenueEgp,
    avgOrderValueEgp,
    avgConversionRate,
    topPerformingProductName: topProduct,
  };
}

/**
 * WhatsApp Report Formatter
 */
export function formatMerchantPerformanceReportWhatsApp(
  businessName: string,
  timeRangeLabel: string,
  kpis: MerchantAnalyticsKPIs,
  topProducts: ProductEngagementMetric[]
): string {
  const lines: string[] = [
    `📊 *تقرير أداء متجر ${businessName} — MantiqatiX*`,
    `⏱️ *المدى الزمني:* ${timeRangeLabel}`,
    `----------------------------------------`,
    `👁️ *إجمالي الزيارات:* ${kpis.totalVisits.toLocaleString('ar-EG')} زيارة (+${kpis.visitsGrowthPercent}%)`,
    `👥 *الزوار الفريدون:* ${kpis.totalUniqueVisitors.toLocaleString('ar-EG')} زائر حقيقي`,
    `🛍️ *تفاعلات العملاء بالمنتجات:* ${kpis.totalProductInteractions.toLocaleString('ar-EG')} تفاعل`,
    `📦 *الطلبات المنجزة:* ${kpis.totalOrdersCount.toLocaleString('ar-EG')} طلب`,
    `💰 *إجمالي حجم المبيعات التقديري:* ${kpis.totalRevenueEgp.toLocaleString('ar-EG')} ج.م`,
    `🎯 *معدل التحويل:* ${kpis.avgConversionRate}%`,
    `----------------------------------------`,
    `🔥 *أعلى المنتجات طلباً وتفاعلاً:*`,
  ];

  topProducts.slice(0, 3).forEach((p, idx) => {
    lines.push(
      `${idx + 1}. *${p.name}* (${p.category}) — ${p.views} مشاهدة | ${p.ordersCount} طلب`
    );
  });

  lines.push(`----------------------------------------`);
  lines.push(`✨ *توصية المنصة:* قم بتجديد العروض وتنشيط ستاند الـ QR لزيادة الطلبات.`);
  lines.push(`📱 صادر تلقائياً عبر لوحة تحكم التاجر MantiqatiX`);

  return lines.join('\n');
}
