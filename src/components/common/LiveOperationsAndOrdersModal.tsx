import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ORDER_STATUS_LABELS_AR,
  OrderFulfillmentStatus,
  computeOperationalReadinessScore,
  filterOrdersForActor,
} from '../../utils/liveOrderFulfillmentEngine';
import {
  evaluateMasterProductionGate,
  computeVerifiedMarketingFunnel,
  createInitialCrmLeads,
} from '../../utils/masterProductionDirectiveEngine';
import {
  X,
  PackageCheck,
  Receipt,
  Truck,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Store,
  User,
  Crown,
  CreditCard,
  Banknote,
  Wallet,
  Play,
  MapPin,
  Database,
  Upload,
  RotateCcw,
  Lock,
  TrendingUp,
} from 'lucide-react';

export const LiveOperationsAndOrdersModal: React.FC = () => {
  const {
    isLiveOperationsModalOpen,
    setIsLiveOperationsModalOpen,
    liveOrders,
    businesses,
    products,
    currentBusiness,
    authSession,
    rolePermissions,
    customerAccounts,
    submitOrderViaWhatsApp,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'orders' | 'quick_order' | 'readiness' | 'master_gate'>('orders');
  const [selectedOrderBizFilter, setSelectedOrderBizFilter] = useState<string>('all');
  const [quickOrderSuccessMsg, setQuickOrderSuccessMsg] = useState<string | null>(null);

  if (!isLiveOperationsModalOpen) return null;

  const { isAdmin, isMerchant } = rolePermissions;
  const currentCustomer =
    authSession.role === 'customer'
      ? customerAccounts.find((c) => c.id === authSession.subscriberId)
      : undefined;

  const visibleOrders = filterOrdersForActor(liveOrders, {
    role: authSession.role,
    businessId: authSession.businessId || currentBusiness?.id,
    customerPhone: currentCustomer?.phone,
    customerName: currentCustomer?.fullName || authSession.subscriberName,
  }).filter((o) =>
    isAdmin && selectedOrderBizFilter !== 'all' ? o.businessId === selectedOrderBizFilter : true
  );

  const handleInstantLiveOrderTest = async () => {
    const targetBiz = currentBusiness || businesses[0];
    if (!targetBiz) return;
    if (targetBiz.isPublicReadOnly) {
      setQuickOrderSuccessMsg('اختبار إنشاء الطلب من لوحة العمليات غير متاح لمتجر DEMO العام. تُرسل طلبات DEMO فقط من جلسة عميل موثقة وبموافقة نشر صريحة.');
      return;
    }
    const bizProds = products.filter((p) => p.businessId === targetBiz.id);
    const sampleProd = bizProds[0] || products[0];
    if (!sampleProd) return;

    const res = await submitOrderViaWhatsApp(
      {
        customerName: currentCustomer?.fullName || authSession.subscriberName || 'عميل اختبار',
        customerPhone: currentCustomer?.phone || '',
        customerAddress: `${targetBiz.governorate} - ${targetBiz.markaz} - التسليم الفوري`,
        deliveryNotes: 'اختبار من مركز التشغيل والطلبات الحية',
        paymentMethod: 'cod',
      },
      [{ product: sampleProd, quantity: 1 }]
    );
    if (res.success && res.order) {
      setQuickOrderSuccessMsg(
        `تم إنشاء طلب اختبار رقم (${res.order.orderNumber}) للنشاط "${targetBiz.name}".`
      );
      setActiveTab('orders');
    } else {
      setQuickOrderSuccessMsg(res.error || 'لم يتم إنشاء طلب الاختبار.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs overflow-y-auto"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      data-testid="live-operations-orders-modal"
    >
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Top Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-l from-slate-900 via-indigo-950/80 to-emerald-950/70 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 shadow-inner">
              <PackageCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-white">
                  مركز الطلبات ومراجعة حالة التشغيل
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                  الربط الإنتاجي غير مكتمل
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {isAdmin
                  ? 'وضع الإدارة العليا: متابعة شاملة لكافة الطلبات الحية والفواتير وبوابات الاعتماد الـ 23 والـ CRM'
                  : isMerchant
                  ? `وضع التاجر المعزول: متابعة وتجهيز طلبات نشاطك فقط (${currentBusiness?.name || ''})`
                  : 'وضع العميل: متابعة طلباتك وفواتيرك الإلكترونية وتتبع حالة التوصيل خطوة بخطوة'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-live-operations-modal-btn"
            onClick={() => setIsLiveOperationsModalOpen(false)}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer border border-slate-700"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              data-testid="live-ops-tab-orders"
              onClick={() => setActiveTab('orders')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                activeTab === 'orders'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-sm'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>الطلبات الحية والفواتير ({visibleOrders.length})</span>
            </button>

            <button
              type="button"
              data-testid="live-ops-tab-readiness"
              onClick={() => setActiveTab('readiness')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                activeTab === 'readiness'
                  ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-sm'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>حالة الجاهزية — غير متحقق</span>
            </button>

            <button
              type="button"
              data-testid="live-ops-tab-master-gate"
              onClick={() => setActiveTab('master_gate')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                activeTab === 'master_gate'
                  ? 'bg-purple-400 text-slate-950 border-purple-200 shadow-sm'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              <Database className="w-4 h-4" />
              <span>بوابة الإنتاج — تحتاج إلى تحقق خادمي</span>
            </button>

            <button
              type="button"
              data-testid="live-ops-tab-quick-order"
              onClick={() => setActiveTab('quick_order')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                activeTab === 'quick_order'
                  ? 'bg-sky-400 text-slate-950 border-sky-200 shadow-sm'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              <Play className="w-4 h-4" />
              <span>فحص مسار الطلب (دون إنشاء طلب Production)</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 font-bold flex items-center gap-1">
              {isAdmin ? (
                <>
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  <span>صلاحية الأدمن الشاملة</span>
                </>
              ) : isMerchant ? (
                <>
                  <Store className="w-3.5 h-3.5 text-emerald-400" />
                  <span>عزل التاجر: نشاطك فقط</span>
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5 text-sky-400" />
                  <span>واجهة العميل والفواتير</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {quickOrderSuccessMsg && (
            <div
              data-testid="quick-order-success-banner"
              className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-black flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{quickOrderSuccessMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setQuickOrderSuccessMsg(null)}
                className="text-emerald-300 hover:text-white text-[11px] underline cursor-pointer"
              >
                إخفاء
              </button>
            </div>
          )}

          {/* TAB 1: LIVE ORDERS & DIGITAL INVOICES */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              {/* Filter Bar for Admin */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800">
                <div>
                  <h3 className="text-sm font-black text-white">
                    سجل الطلبات الحية والفواتير الإلكترونية المعتمدة
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    جميع الطلبات مسجلة في الخادم الخلفي وتعمل داخل المنصة مباشرة حتى للأنشطة المعتمدة بدون أرقام تواصل
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {isAdmin && (
                    <select
                      aria-label="تصفية الطلبات حسب النشاط"
                      value={selectedOrderBizFilter}
                      onChange={(e) => setSelectedOrderBizFilter(e.target.value)}
                      className="bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold"
                    >
                      <option value="all">كل الأنشطة المعتمدة ({businesses.length})</option>
                      {businesses.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    data-testid="trigger-instant-order-from-list-btn"
                    onClick={handleInstantLiveOrderTest}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer transition-colors"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>+ إنشاء طلب وفاتورة حية الآن</span>
                  </button>
                </div>
              </div>

              {/* Orders Grid */}
              <div className="space-y-3.5">
                {visibleOrders.map((order) => {
                  const statusMeta =
                    ORDER_STATUS_LABELS_AR[order.fulfillmentStatus] || ORDER_STATUS_LABELS_AR.new;
                  const canManageStatus =
                    isAdmin || (isMerchant && order.businessId === authSession.businessId);

                  return (
                    <div
                      key={order.id}
                      data-testid={`live-order-card-${order.orderNumber}`}
                      className="bg-slate-950/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 space-y-3.5 transition-all"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                              فاتورة #{order.orderNumber}
                            </span>
                            <span
                              className={`text-[11px] font-black px-2.5 py-0.5 rounded-lg border ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                                order.platformCommissionEgp > 0
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              }`}
                            >
                              {order.platformCommissionEgp > 0
                                ? `عمولة المنصة: ${order.platformCommissionEgp} ج.م (مخصومة من محفظة التاجر ✓)`
                                : 'عمولة المنصة: 0 ج.م (الوضع الافتراضي)'}
                            </span>
                          </div>
                          <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                            <Store className="w-4 h-4 text-emerald-400" />
                            <span>{order.businessName}</span>
                            <span className="text-xs text-slate-400 font-normal">
                              ({order.governorate} - {order.markaz})
                            </span>
                          </h4>
                        </div>

                        <div className="text-left">
                          <div className="text-base font-black text-emerald-400">
                            {order.totalPaidEgp.toLocaleString('ar-EG')} ج.م
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1 justify-end">
                            {order.paymentMethod === 'paymob' ? (
                              <>
                                <CreditCard className="w-3 h-3 text-sky-400" />
                                <span>مسدد عبر Paymob ({order.transactionRef})</span>
                              </>
                            ) : order.paymentMethod === 'wallet' ? (
                              <>
                                <Wallet className="w-3 h-3 text-amber-400" />
                                <span>مسدد من المحفظة الرقمية</span>
                              </>
                            ) : (
                              <>
                                <Banknote className="w-3 h-3 text-emerald-400" />
                                <span>الدفع عند الاستلام (COD)</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Customer & Items Info */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800/80 space-y-1">
                          <div className="text-slate-400 font-bold text-[11px]">بيانات العميل والتوصيل:</div>
                          <div className="font-black text-slate-200 flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-sky-400" />
                            <span>{order.customerName}</span>
                            <span className="text-slate-400 font-mono">({order.customerPhone})</span>
                          </div>
                          <div className="text-slate-300 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>{order.customerAddress}</span>
                          </div>
                          <div className="text-[11px] text-amber-300/90 pt-0.5">
                            {order.directDispatchMode === 'in_app_secured_until_admin_phone'
                              ? '🔒 مسجل ومؤمن داخل المنصة (النشاط معتمد بدون رقم تواصل لحين تعديل الإدارة)'
                              : '📲 مسجل داخل المنصة + إشعار واتساب مباشر'}
                          </div>
                        </div>

                        <div className="bg-slate-900/90 p-3 rounded-xl border border-slate-800/80 space-y-1.5">
                          <div className="text-slate-400 font-bold text-[11px]">
                            الأصناف المطلوبة ({order.items.length}):
                          </div>
                          <div className="space-y-1 max-h-24 overflow-y-auto">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between text-slate-200">
                                <span className="font-bold truncate">
                                  {item.name} <span className="text-emerald-400">×{item.quantity}</span>
                                </span>
                                <span className="font-black text-slate-300">
                                  {item.total.toLocaleString('ar-EG')} ج.م
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* 4-Step Live Order Progress Stepper & Merchant/Admin Controls */}
                      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                          {(
                            [
                              { id: 'new', label: '1. استلام الطلب' },
                              { id: 'preparing', label: '2. قيد التجهيز' },
                              { id: 'out_for_delivery', label: '3. جاري التوصيل' },
                              { id: 'delivered', label: '4. تم التسليم ✓' },
                            ] as Array<{ id: OrderFulfillmentStatus; label: string }>
                          ).map((step, sIdx) => {
                            const currentStepIdx = statusMeta.stepIndex;
                            const isCompleted = currentStepIdx >= sIdx + 1;
                            return (
                              <span
                                key={step.id}
                                className={`px-2.5 py-1 rounded-lg font-black border ${
                                  isCompleted
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                    : 'bg-slate-900 text-slate-500 border-slate-800'
                                }`}
                              >
                                {step.label}
                              </span>
                            );
                          })}
                        </div>

                        {canManageStatus && (
                          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-200">
                            تحديث حالة الطلب متوقف مؤقتًا. لا يمكن تغيير الحالة أو تسجيل التسليم قبل ربط order-status-update والتحقق من صلاحية التاجر والفرع من الخادم.
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: QUICK END-TO-END ORDER TEST */}
          {activeTab === 'quick_order' && (
            <div className="bg-slate-950/80 border border-slate-800 rounded-3xl p-6 space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                  <Truck className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-black text-white">
                    إصدار طلب شراء وفاتورة إلكترونية فورية (دورة عمل كاملة)
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    يتيح لك هذا الاختبار العملي تجربة دورة الشراء الكاملة من اختيار المنتج، إصدار الفاتورة برقم مرجعي رسمي، إرسال الطلب إلى عقد خادمي معتمد بعد اكتمال التوصيل، وإرسال إشعار فوري للتاجر في صندوق رسائل المنصة دون الحاجة لوجود رقم هاتف أو واتساب.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <div className="text-slate-400 font-bold">النشاط المستهدف حالياً:</div>
                  <div className="text-sm font-black text-emerald-300">
                    {(currentBusiness || businesses[0])?.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {(currentBusiness || businesses[0])?.category} • {(currentBusiness || businesses[0])?.governorate}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <div className="text-slate-400 font-bold">حالة أرقام التواصل للنشاط:</div>
                  <div className="text-sm font-black text-amber-300">
                    {(currentBusiness || businesses[0])?.adminApprovedPhone
                      ? 'رقم معتمد من الإدارة'
                      : 'معتمد بدون رقم لحين تعديل الإدارة 🔒'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    يتم تسليم الطلب داخل المنصة وإصدار فاتورة فورية
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                  <div className="text-slate-400 font-bold">نظام العمولة والاشتراك للنشاط:</div>
                  <div className="text-sm font-black text-sky-300">
                    {(currentBusiness || businesses[0])?.adminConfiguredPricing
                      ? `محدد من الإدارة (${(currentBusiness || businesses[0])?.commissionType})`
                      : 'كله صفر افتراضياً (0 عمولة و0 اشتراك)'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    تحتسب العمولة (ثابت/نسبة على الأوردر أو القطعة) وتخصم تلقائياً من محفظة التاجر
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  data-testid="execute-instant-order-test-btn"
                  onClick={handleInstantLiveOrderTest}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-lg cursor-pointer transition-all"
                >
                  <Play className="w-4 h-4" />
                  <span>تنفيذ طلب شراء فوري وإصدار الفاتورة الآن</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: OPERATIONAL READINESS — NOT VERIFIED */}
          {activeTab === 'readiness' && (
            <div className="rounded-3xl border border-amber-300/30 bg-amber-500/10 p-5 space-y-3" data-testid="readiness-not-verified-panel">
              <div className="inline-flex items-center gap-2 text-amber-200 text-xs font-black">
                <ShieldCheck className="w-4 h-4" />
                حالة الجاهزية غير معتمدة
              </div>
              <h3 className="text-base font-black text-white">لا توجد شهادة جاهزية إنتاجية موثقة</h3>
              <p className="text-sm leading-relaxed text-slate-200">
                مؤشرات الأنشطة والمنتجات وحالات الطلبات المحلية لا تثبت تشغيل جميع الأدوار أو عزل المستأجرين أو جاهزية قاعدة الإنتاج.
                لن تُعرض نسبة مئوية للجاهزية قبل اكتمال ربط عقود Supabase واختبارات الصلاحيات وقبول المتصفح على الهاتف وسطح المكتب.
              </p>
              <p className="text-xs text-amber-100 font-bold">الحالة الحالية: BLOCKED / NOT CERTIFIED</p>
            </div>
          )}
          {/* TAB 4: MASTER PRODUCTION GATE — NO VERIFIED BACKEND REPORT */}
          {activeTab === 'master_gate' && (
            <div className="rounded-3xl border border-amber-300/30 bg-amber-500/10 p-5 space-y-3" data-testid="master-production-gate-view">
              <div className="inline-flex items-center gap-2 text-amber-200 text-xs font-black">
                <Database className="w-4 h-4" />
                بوابة الإنتاج غير متصلة
              </div>
              <h3 className="text-base font-black text-white">لا يوجد تقرير بوابة إنتاج خادمي موثوق</h3>
              <p className="text-sm leading-relaxed text-slate-200">
                تم إيقاف التقييم المحلي الذي كان يضيف سجل نسخة احتياطية تجريبيًا إلى حساب الجاهزية.
                لم يتم التحقق من RBAC أو RLS أو IDOR أو السجل المالي أو منع التكرار أو النسخ الاحتياطي من هذه اللوحة.
                كذلك لا تُعرض مقاييس خادم أو قاعدة بيانات افتراضية على أنها بيانات حية.
              </p>
              <div className="rounded-2xl border border-slate-700 bg-slate-950/70 p-3 text-xs text-slate-300 space-y-1">
                <div>• استيراد CSV وتصدير البيانات متوقفان حتى ربط عقد آمن يتحقق من هوية المشغل ونطاق النشاط.</div>
                <div>• اختبار النسخ الاحتياطي والاستعادة غير متاح دون خدمة Backup/Restore معتمدة ومختبرة.</div>
                <div>• فحص RLS/IDOR والعمليات المالية لا يمكن محاكاتهما بقيم مستخدم ثابتة أو بيانات محلية.</div>
              </div>
              <p className="text-xs font-black text-amber-100">الحالة: BLOCKED / NOT CERTIFIED</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
