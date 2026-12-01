import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Business, Product, CartItem } from '../../types';
import {
  Printer,
  QrCode,
  Smartphone,
  FileCheck,
  TrendingUp,
  ChefHat,
  Truck,
  Scan,
  Sparkles,
  Zap,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MapPin,
  Phone,
  MessageCircle,
  Download,
  Share2,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  Layers,
  Cpu,
  BarChart3,
  Flame,
  X,
  CreditCard,
  Building2,
  UserCheck,
} from 'lucide-react';
import { resolveProductImage, resolveBusinessLogo } from '../../utils/rules';

interface Props {
  business?: Business;
  onClose?: () => void;
  initialToolTab?: 'pos' | 'gps' | 'kds' | 'white_label' | 'eta_tax' | 'ai_analytics';
}

export const EnterpriseBusinessToolsSuite: React.FC<Props> = ({
  business: propBiz,
  onClose,
  initialToolTab = 'pos',
}) => {
  const { currentBusiness, products, addToCart, setIsCartOpen } = useApp();
  const biz = propBiz || currentBusiness;

  const [activeTab, setActiveTab] = useState<'pos' | 'gps' | 'kds' | 'white_label' | 'eta_tax' | 'ai_analytics'>(initialToolTab);

  if (!biz) {
    return (
      <div className="p-8 text-center text-slate-400 font-bold dir-rtl">
        لم يتم العثور على بيانات النشاط التجاري المطلوب.
      </div>
    );
  }

  const bizProducts = products.filter((p) => p.businessId === biz.id);

  return (
    <div className="w-full bg-slate-950 text-slate-100 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden font-sans" dir="rtl">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-4 sm:p-6 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src={resolveBusinessLogo(biz)}
            alt={biz.name}
            className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400/80 bg-white shadow-md shrink-0"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-white">{biz.name}</h2>
              <span className="bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                <Sparkles className="w-3.5 h-3.5" />
                <span>حزمة التطوير الشاملة v4.0</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 font-bold mt-0.5">
              منظومة الأوتوماشن المخصصة • {biz.governorate} ({biz.category})
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="self-end md:self-center bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white p-2 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* 6 Tabs Navigation Bar */}
      <div className="bg-slate-900/90 border-b border-slate-800 p-2 overflow-x-auto no-scrollbar flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('pos')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
            activeTab === 'pos'
              ? 'bg-amber-400 text-slate-950 shadow-md scale-102'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Printer className="w-4 h-4" />
          <span>1. كاشير وطباعة باركود (POS)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gps')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
            activeTab === 'gps'
              ? 'bg-emerald-500 text-white shadow-md scale-102'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>2. تتبع GPS لطياري الدليفري</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('kds')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
            activeTab === 'kds'
              ? 'bg-purple-600 text-white shadow-md scale-102'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <ChefHat className="w-4 h-4" />
          <span>3. شاشة المطبخ (KDS Pro) والصلاحيات</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('white_label')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
            activeTab === 'white_label'
              ? 'bg-blue-600 text-white shadow-md scale-102'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>4. مولد تطبيق الموبايل المستقل</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('eta_tax')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
            activeTab === 'eta_tax'
              ? 'bg-rose-600 text-white shadow-md scale-102'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>5. الفاتورة والإيصال الضريبي (ETA)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ai_analytics')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer ${
            activeTab === 'ai_analytics'
              ? 'bg-cyan-500 text-slate-950 shadow-md scale-102'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>6. تحليلات الذكاء الاصطناعي والتنبوءات</span>
        </button>
      </div>

      {/* Tab Contents */}
      <div className="p-4 sm:p-6 min-h-[500px]">
        {activeTab === 'pos' && <PosHardwareSimulator biz={biz} products={bizProducts} />}
        {activeTab === 'gps' && <LiveGpsDeliveryTracker biz={biz} />}
        {activeTab === 'kds' && <KitchenDisplaySystemPro biz={biz} products={bizProducts} />}
        {activeTab === 'white_label' && <WhiteLabelAppGenerator biz={biz} />}
        {activeTab === 'eta_tax' && <EtaTaxComplianceSimulator biz={biz} products={bizProducts} />}
        {activeTab === 'ai_analytics' && <AiPredictiveAnalyticsAdvisor biz={biz} products={bizProducts} />}
      </div>
    </div>
  );
};

// ============================================================================
// 1. POS & HARDWARE SYNC SIMULATOR
// ============================================================================
const PosHardwareSimulator: React.FC<{ biz: Business; products: Product[] }> = ({ biz, products }) => {
  const [selectedProd, setSelectedProd] = useState<Product | null>(products[0] || null);
  const [scanQty, setScanQty] = useState<number>(1);
  const [receiptCart, setReceiptCart] = useState<{ product: Product; quantity: number }[]>(
    products.slice(0, 2).map((p) => ({ product: p, quantity: 1 }))
  );
  const [cashDrawerOpen, setCashDrawerOpen] = useState(false);
  const [printedSuccess, setPrintedSuccess] = useState(false);

  const handleScanItem = (p: Product) => {
    setReceiptCart((prev) => {
      const existing = prev.find((item) => item.product.id === p.id);
      if (existing) {
        return prev.map((item) => (item.product.id === p.id ? { ...item, quantity: item.quantity + scanQty } : item));
      }
      return [...prev, { product: p, quantity: scanQty }];
    });
  };

  const handleOpenCashDrawer = () => {
    setCashDrawerOpen(true);
    setTimeout(() => setCashDrawerOpen(false), 2500);
  };

  const handlePrintReceipt = () => {
    setPrintedSuccess(true);
    setTimeout(() => setPrintedSuccess(false), 3000);
  };

  const totalAmount = receiptCart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-slate-900 p-4 rounded-2xl border border-slate-800">
        <div>
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <Printer className="w-5 h-5 text-amber-400" />
            <span>برنامج الكاشير وطباعة الفواتير الحرارية والباركود (POS Simulator)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            ربط أوتوماتيكي مع قارئ الباركود، درج النقدية الأوتوماتيكي، وطابعة الفواتير الحرارية (80mm).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenCashDrawer}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ${
              cashDrawerOpen ? 'bg-emerald-500 text-slate-950 animate-bounce' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>{cashDrawerOpen ? 'فتح الدرج! 🔔' : 'فتح درج النقدية'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Scanner & Catalog Selection */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
            <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
              <Scan className="w-4 h-4" />
              <span>محاكي محطة قراءة الباركود السريعة (Barcode Scanner):</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {products.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleScanItem(p)}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-400/60 flex items-center gap-2 text-right transition-all group cursor-pointer"
                >
                  <img
                    src={resolveProductImage(p, biz.functionalGroupId)}
                    alt={p.name}
                    className="w-10 h-10 rounded-lg object-cover border border-slate-800 shrink-0 bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <h5 className="font-bold text-xs text-white truncate group-hover:text-amber-300">{p.name}</h5>
                    <div className="text-[11px] font-mono text-emerald-400 font-bold">{p.price} ج.م</div>
                  </div>
                  <span className="bg-amber-400/10 text-amber-300 font-mono text-[10px] px-2 py-1 rounded-md border border-amber-400/20">
                    + مسح
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* POS Cart Items */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-white">عناصر الفاتورة الحالية ({receiptCart.length}):</span>
              <button
                type="button"
                onClick={() => setReceiptCart([])}
                className="text-[11px] text-rose-400 font-bold hover:underline cursor-pointer"
              >
                تفريغ السلة
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto no-scrollbar">
              {receiptCart.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-xs">لا توجد أصناف في الفاتورة الحالية. اضغط على صنف لمسحه.</div>
              ) : (
                receiptCart.map((item, i) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-amber-300 font-bold">{i + 1}.</span>
                      <span className="font-bold text-white truncate max-w-[140px]">{item.product.name}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-slate-400">{item.quantity} × {item.product.price}</span>
                      <span className="text-emerald-400 font-bold">{item.quantity * item.product.price} ج.م</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right 80mm Thermal Receipt Preview */}
        <div className="lg:col-span-5">
          <div className="bg-white text-slate-950 p-5 rounded-2xl border-4 border-slate-800 shadow-2xl font-mono text-xs space-y-3 dir-rtl max-w-sm mx-auto">
            {/* Receipt Header */}
            <div className="text-center space-y-1 border-b border-dashed border-slate-400 pb-3">
              <div className="font-black text-base text-slate-900">{biz.name}</div>
              <div className="text-[11px] text-slate-600">{biz.governorate} • {biz.category}</div>
              <div className="text-[10px] text-slate-500">
                هاتف: {biz.ownerWhatsApp || biz.phone || 'بدون رقم (لحين تعديل الإدارة)'}
              </div>
              <div className="text-[10px] text-slate-400">س.ت: 894101 | ضريبة: 402-991-884</div>
            </div>

            {/* Receipt Details */}
            <div className="text-[11px] space-y-1 text-slate-700">
              <div className="flex justify-between">
                <span>رقم الفاتورة:</span>
                <span className="font-bold">#POS-{Date.now().toString().slice(-6)}</span>
              </div>
              <div className="flex justify-between">
                <span>التاريخ والوقت:</span>
                <span>{new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div className="flex justify-between">
                <span>الكاشير:</span>
                <span>محطة 01 (معتمد)</span>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border-t border-b border-dashed border-slate-400 py-2 space-y-1.5 text-[11px]">
              {receiptCart.map((item, idx) => (
                <div key={idx} className="flex justify-between text-slate-900">
                  <div className="truncate max-w-[150px]">
                    {item.product.name} ({item.quantity})
                  </div>
                  <div className="font-bold">{(item.quantity * item.product.price).toFixed(2)}</div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="space-y-1 text-slate-900 text-[11px]">
              <div className="flex justify-between font-bold text-sm">
                <span>الإجمالي الصافي:</span>
                <span className="text-emerald-700">{totalAmount.toFixed(2)} ج.م</span>
              </div>
              <div className="flex justify-between text-slate-500 text-[10px]">
                <span>ضريبة القيمة المضافة (0%):</span>
                <span>0.00 ج.م</span>
              </div>
            </div>

            {/* Receipt Footer with QR Code */}
            <div className="text-center pt-3 border-t border-dashed border-slate-400 space-y-2">
              <div className="flex justify-center">
                <QrCode className="w-16 h-16 text-slate-900" />
              </div>
              <div className="text-[9px] text-slate-500">شكراً لزيارتكم! مصفحة وموثقة عبر MantiqatiX POS</div>
            </div>

            <button
              type="button"
              onClick={handlePrintReceipt}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Printer className="w-4 h-4 text-amber-400" />
              <span>{printedSuccess ? 'تمت الطباعة بنجاح! ✅' : 'طباعة الفاتورة الحرارية (80mm)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. LIVE GPS COURIER DELIVERY TRACKER
// ============================================================================
const LiveGpsDeliveryTracker: React.FC<{ biz: Business }> = ({ biz }) => {
  const [courierStep, setCourierStep] = useState<number>(2); // 0: Recv, 1: Prep, 2: Dispatched, 3: Delivered
  const [progressPercent, setProgressPercent] = useState<number>(65);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgressPercent((prev) => (prev >= 95 ? 20 : prev + 5));
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <Truck className="w-5 h-5 text-emerald-400" />
            <span>نظام تتبع طياري التوصيل المباشر بالـ GPS (Live Courier Tracking)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            خريطة تفاعلية حية تعرض حركة طيار الدليفري خطوة بخطوة من متجر {biz.name} حتى قرية/حي العميل.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
          <span className="text-xs font-mono font-bold text-emerald-400">مباشر • GPS Active</span>
        </div>
      </div>

      {/* Driver Card & Order Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black text-lg border border-emerald-500/30">
                🏍️
              </div>
              <div>
                <h4 className="font-black text-sm text-white">الطيار: كابتن أحمد فتحي</h4>
                <p className="text-xs text-slate-400">سكوتر دليفري #481 • {biz.governorate}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono bg-slate-950 p-3 rounded-xl border border-slate-800">
              <div>
                <span className="text-slate-500 block text-[10px]">السرعة الحالية:</span>
                <span className="text-amber-400 font-bold">38 كم / س</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">الوقت المتبقي:</span>
                <span className="text-emerald-400 font-bold">~ 12 دقيقة</span>
              </div>
            </div>

            {(biz.ownerWhatsApp || biz.phone) ? (
              <div className="space-y-2">
                <a
                  href={`tel:${biz.phone || biz.ownerWhatsApp}`}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs py-2 rounded-xl flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>الاتصال بالطيار مباشرة</span>
                </a>
                {biz.ownerWhatsApp && (
                  <a
                    href={`https://wa.me/20${biz.ownerWhatsApp.replace(/^0+/, '')}?text=${encodeURIComponent('مرحباً كابتن الدليفري، أتابع طلبي الآن عبر الخريطة الحية')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-2 rounded-xl flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>مراسلة واتساب حي</span>
                  </a>
                )}
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-bold text-indigo-300 text-center">
                تتبع حي عبر المنصة (رقم التواصل يُضاف من الإدارة)
              </div>
            )}
          </div>
        </div>

        {/* Live GPS Map Display Area */}
        <div className="lg:col-span-8">
          <div className="relative rounded-3xl overflow-hidden border-2 border-emerald-500/40 shadow-2xl h-80 bg-slate-900 flex flex-col justify-between p-4">
            {/* Map Simulated Grid Background */}
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:16px_16px]" />

            {/* Map Header Overlay */}
            <div className="relative z-10 flex items-center justify-between bg-slate-950/80 backdrop-blur-md px-3.5 py-2 rounded-xl border border-slate-800 text-xs">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-rose-500" />
                <span>مسار التوصيل: {biz.name} ⬅️ {biz.governorate} (حي الزهور)</span>
              </span>
              <span className="text-[11px] font-mono text-emerald-400 font-bold">دقة الـ GPS: 99.4%</span>
            </div>

            {/* Animated Courier Marker */}
            <div className="relative z-10 my-auto flex items-center justify-around">
              {/* Store Point */}
              <div className="flex flex-col items-center gap-1">
                <div className="w-10 h-10 rounded-full bg-amber-400 text-slate-950 font-black flex items-center justify-center shadow-lg border-2 border-white">
                  🏪
                </div>
                <span className="text-[10px] font-bold text-amber-300">المتجر ({biz.name})</span>
              </div>

              {/* Progress Track Line with Animated Courier */}
              <div className="flex-1 relative mx-4 h-3 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                <div
                  className="bg-gradient-to-r from-amber-400 via-emerald-400 to-emerald-500 h-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 bg-emerald-500 text-slate-950 p-1.5 rounded-full shadow-lg border-2 border-white transition-all duration-500"
                  style={{ right: `${100 - progressPercent}%` }}
                >
                  🏍️
                </div>
              </div>

              {/* Customer Destination Point */}
              <div className="flex flex-col items-center gap-1">
                <div className="w-10 h-10 rounded-full bg-rose-500 text-white font-black flex items-center justify-center shadow-lg border-2 border-white">
                  🏠
                </div>
                <span className="text-[10px] font-bold text-rose-300">عنوان العميل</span>
              </div>
            </div>

            {/* Bottom Delivery Status Bar */}
            <div className="relative z-10 grid grid-cols-4 gap-2 text-center text-[10px] font-bold">
              <div className="bg-emerald-500/20 text-emerald-300 p-1.5 rounded-lg border border-emerald-500/30">
                1. استلام الطلب ✅
              </div>
              <div className="bg-emerald-500/20 text-emerald-300 p-1.5 rounded-lg border border-emerald-500/30">
                2. جاهزية المطبخ ✅
              </div>
              <div className="bg-amber-400/20 text-amber-300 p-1.5 rounded-lg border border-amber-400/40 animate-pulse">
                3. في الطريق بالـ GPS 🛵
              </div>
              <div className="bg-slate-800 text-slate-500 p-1.5 rounded-lg border border-slate-700">
                4. تم التسليم
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. KITCHEN DISPLAY SYSTEM (KDS PRO) & MULTI-ROLE STAFF
// ============================================================================
const KitchenDisplaySystemPro: React.FC<{ biz: Business; products: Product[] }> = ({ biz, products }) => {
  const [activeRole, setActiveRole] = useState<'chef' | 'cashier' | 'reception' | 'driver'>('chef');
  const [kdsTickets, setKdsTickets] = useState([
    {
      id: 'K-101',
      tableOrType: 'طاولة #04 (صالة)',
      items: products.slice(0, 2).map((p) => `${p.name} × 2`),
      status: 'preparing', // new, preparing, ready
      elapsedMinutes: 4,
    },
    {
      id: 'K-102',
      tableOrType: 'طلب دليفري سريـع',
      items: products.slice(1, 3).map((p) => `${p.name} × 1`),
      status: 'new',
      elapsedMinutes: 1,
    },
  ]);

  const handleBumpTicket = (id: string) => {
    setKdsTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: t.status === 'new' ? 'preparing' : 'ready' } : t))
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <ChefHat className="w-5 h-5 text-purple-400" />
            <span>نظام شاشة المطبخ (KDS Pro) وتحديد صلاحيات الموظفين</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            شاشة خاصة بطهاة المطبخ وموظفي الصالة تخفي الأسعار وتعرض أجهزة تذاكر الطلبات الملونة حسب أولوية التحضير.
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {(['chef', 'cashier', 'reception', 'driver'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setActiveRole(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                activeRole === r ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
              }`}
            >
              {r === 'chef' ? '👨‍🍳 الشيف (KDS)' : r === 'cashier' ? '💳 الكاشير' : r === 'reception' ? '🔔 الاستقبال' : '🛵 طيار التوصيل'}
            </button>
          ))}
        </div>
      </div>

      {/* KDS Active Tickets Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kdsTickets.map((ticket) => (
          <div
            key={ticket.id}
            className={`p-4 rounded-2xl border-2 space-y-3 shadow-lg transition-all ${
              ticket.status === 'ready'
                ? 'bg-emerald-950/40 border-emerald-500/60'
                : ticket.status === 'preparing'
                ? 'bg-amber-950/40 border-amber-500/60'
                : 'bg-purple-950/40 border-purple-500/60'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-mono font-black text-sm text-white">{ticket.id}</span>
              <span
                className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                  ticket.status === 'ready'
                    ? 'bg-emerald-500 text-slate-950'
                    : ticket.status === 'preparing'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-purple-500 text-white'
                }`}
              >
                {ticket.status === 'ready' ? 'جاهز للتقديم ✅' : ticket.status === 'preparing' ? 'جاري التحضير 🍳' : 'طلب جديد 🆕'}
              </span>
            </div>

            <div className="text-xs font-bold text-amber-300 flex items-center justify-between">
              <span>{ticket.tableOrType}</span>
              <span className="font-mono text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{ticket.elapsedMinutes} دقيقة</span>
              </span>
            </div>

            <div className="space-y-1 bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-xs font-bold text-slate-200">
              {ticket.items.map((it, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                  <span>{it}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleBumpTicket(ticket.id)}
              className="w-full bg-purple-600 hover:bg-purple-500 text-white font-black text-xs py-2 rounded-xl cursor-pointer shadow-md"
            >
              {ticket.status === 'new' ? 'بدء التحضير بالمطبخ 🍳' : ticket.status === 'preparing' ? 'تأكيد الجاهزية 🔔' : 'أرشفة الطلب ✅'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 4. WHITE-LABEL STANDALONE APP BUILDER
// ============================================================================
const WhiteLabelAppGenerator: React.FC<{ biz: Business }> = ({ biz }) => {
  const [appName, setAppName] = useState(biz.name);
  const [primaryColor, setPrimaryColor] = useState('#f59e0b');
  const [generatedSuccess, setGeneratedSuccess] = useState(false);

  const handleGenerateAppBundle = () => {
    setGeneratedSuccess(true);
    setTimeout(() => setGeneratedSuccess(false), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-blue-400" />
            <span>مولد تطبيق الموبايل المستقل (White-Label Standalone App Builder)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            بنقرة زر واحدة استخرج حزمة تطبيق أندرويد (APK) و PWA مستقلة خاصة بـ {biz.name} بنسبة 100%.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-4 bg-slate-900 p-4 rounded-2xl border border-slate-800">
          <span className="text-xs font-black text-blue-300">إعدادات هوية التطبيق المستقل:</span>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-300 font-bold mb-1">اسم التطبيق التجاري:</label>
              <input
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-bold mb-1">لون الشاشة الافتتاحي (Splash Primary Color):</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded-xl border border-slate-700 bg-slate-950 cursor-pointer"
                />
                <span className="font-mono text-slate-400">{primaryColor}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
              <span className="text-[11px] font-bold text-slate-300 block">حزم التوليد الجاهزة:</span>
              <ul className="text-[10px] text-slate-400 space-y-1 list-disc list-inside">
                <li>ملف `manifest.webmanifest` متوافق مع Android 14+</li>
                <li>حزمة أيقونات التطبيق بكل الأحجام (192x192, 512x512)</li>
                <li>رابط التثبيت المباشر PWA للزبائن بنقرة واحدة</li>
              </ul>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateAppBundle}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg"
          >
            <Download className="w-4 h-4" />
            <span>{generatedSuccess ? 'تم توليد حزمة APK والتظليل بنجاح! 🚀' : 'توليد وتحميل حزمة تطبيق الموبايل المستقل'}</span>
          </button>
        </div>

        {/* Mobile Device Mockup Preview */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="w-64 h-[440px] bg-slate-950 rounded-[40px] border-4 border-slate-800 shadow-2xl overflow-hidden p-3 relative flex flex-col justify-between">
            {/* Notch */}
            <div className="w-24 h-4 bg-slate-800 rounded-b-xl mx-auto mb-2" />

            {/* App Preview Content */}
            <div className="my-auto space-y-3 text-center">
              <img
                src={resolveBusinessLogo(biz)}
                alt={biz.name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-white mx-auto shadow-md"
              />
              <h4 className="font-black text-sm text-white">{appName}</h4>
              <p className="text-[10px] text-slate-400">تطبيق الموبايل الموثق • {biz.governorate}</p>
              <div className="w-full bg-blue-600 text-white font-black text-[11px] py-2 rounded-xl shadow-md">
                + تثبيت على هاتف العميل
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="w-20 h-1 bg-slate-700 rounded-full mx-auto" />
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. ETA ELECTRONIC INVOICING & TAX SIMULATOR
// ============================================================================
const EtaTaxComplianceSimulator: React.FC<{ biz: Business; products: Product[] }> = ({ biz, products }) => {
  const [taxId] = useState('402-991-884');
  const [eInvoiceRef] = useState(`ETA-${Date.now().toString().slice(-8)}`);

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-rose-400" />
            <span>منظومة الفاتورة والإيصال الضريبي الإلكتروني (ETA E-Invoicing)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            الربط المباشر مع مصلحة الضرائب المصرية وحساب ضريبة القيمة المضافة وتوليد الـ QR Token المعتمد.
          </p>
        </div>

        <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-xs px-3 py-1 rounded-full flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>مطابق للمواصفة المصرية ETA v1.0</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-slate-500 block text-[10px]">الرقم الضريبي الموحد:</span>
              <span className="text-rose-400 font-bold text-sm">{taxId}</span>
            </div>
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
              <span className="text-slate-500 block text-[10px]">مرجع الفاتورة الإلكترونية:</span>
              <span className="text-emerald-400 font-bold text-sm">{eInvoiceRef}</span>
            </div>
          </div>

          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-2">
            <span className="font-bold text-white block">ملخص التكاليف والضريبة:</span>
            <div className="flex justify-between text-slate-300">
              <span>إجمالي قيمة المنتجات المباعة:</span>
              <span className="font-mono">1,250.00 ج.م</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>ضريبة القيمة المضافة (14% VAT):</span>
              <span className="font-mono text-rose-400">175.00 ج.م</span>
            </div>
            <div className="flex justify-between font-bold text-white border-t border-slate-800 pt-2">
              <span>الإجمالي الكلي بعد الضريبة:</span>
              <span className="font-mono text-emerald-400">1,425.00 ج.م</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-slate-900 p-5 rounded-2xl border border-slate-800 text-center space-y-3">
          <QrCode className="w-24 h-24 text-white mx-auto p-2 bg-slate-950 rounded-2xl border border-slate-800 shadow-md" />
          <div className="text-xs font-bold text-slate-200">رمز التوثيق الضريبي (ETA Token QR)</div>
          <p className="text-[10px] text-slate-400">يمكن للزبون أو المفتش الضريبي مسح الكود للتحقق من سلامة الفاتورة.</p>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. AI PREDICTIVE ANALYTICS ADVISOR
// ============================================================================
const AiPredictiveAnalyticsAdvisor: React.FC<{ biz: Business; products: Product[] }> = ({ biz, products }) => {
  return (
    <div className="space-y-6">
      <div className="bg-slate-900 p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-base text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-cyan-400" />
            <span>المساعد الذكي لتوقعات الطلب والمخزون (AI Demand & Inventory Analytics)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            تقارير تنبؤية تعتمد على الذكاء الاصطناعي لتحليل سلوك المتسوقين في {biz.governorate} والتنبؤ بمعدلات الطلب.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-center space-y-1">
          <span className="text-[10px] text-slate-400 font-bold block">معدل صحة المخزون</span>
          <span className="text-2xl font-black text-emerald-400 font-mono">94%</span>
          <span className="text-[10px] text-emerald-300 block">ممتاز • لا يوجد أصناف تالفة</span>
        </div>

        <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-center space-y-1">
          <span className="text-[10px] text-slate-400 font-bold block">الطلب المتوقع لـ 7 أيام</span>
          <span className="text-2xl font-black text-amber-400 font-mono">+48 طلب</span>
          <span className="text-[10px] text-amber-300 block">زيادة 20% بسبب نهاية الأسبوع</span>
        </div>

        <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 text-center space-y-1">
          <span className="text-[10px] text-slate-400 font-bold block">الأصناف الأكثر رواجاً</span>
          <span className="text-xs font-bold text-white block truncate">{products[0]?.name || 'الأصناف الرئيسية'}</span>
          <span className="text-[10px] text-cyan-400 block">يوصى بزيادة المخزون 15%</span>
        </div>
      </div>
    </div>
  );
};
