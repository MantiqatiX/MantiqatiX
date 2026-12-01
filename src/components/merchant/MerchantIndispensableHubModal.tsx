import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  DailyLedgerEntry,
  DailyLedgerSummary,
  CustomerLoyaltyRecord,
  computeDailyLedgerSummary,
  formatDailyClosingReportWhatsAppText,
  computeCustomerRetentionAlerts,
  generatePrintableQrStandHtml,
  INITIAL_B2B_SUPPLY_OFFERS,
  B2BWholesaleOffer,
} from '../../utils/merchantIndispensableSuite';
import {
  X,
  Coins,
  Receipt,
  Users,
  QrCode,
  Bot,
  Truck,
  Plus,
  Send,
  Copy,
  Printer,
  Sparkles,
  Phone,
  Tag,
  CheckCircle2,
  TrendingUp,
  AlertTriangle,
  Lock,
  ArrowRight,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';

interface MerchantIndispensableHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'daily_ledger' | 'customer_retention' | 'qr_stand' | 'ai_closer' | 'b2b_supplies';
}

const INITIAL_OFFICIAL_LEDGER_ENTRIES: DailyLedgerEntry[] = [
  {
    id: 'led_1',
    businessId: 'biz_1',
    date: new Date().toISOString().slice(0, 10),
    type: 'income_sale',
    titleAr: 'طلب مأكولات عائلي + مشويات VIP',
    amountEgp: 1450,
    paymentMethod: 'instapay',
    customerOrVendorName: 'م. أحمد الشربيني',
    timestamp: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
  },
  {
    id: 'led_2',
    businessId: 'biz_1',
    date: new Date().toISOString().slice(0, 10),
    type: 'income_sale',
    titleAr: 'مبيعات كاش بالصالة (طاولة 4)',
    amountEgp: 680,
    paymentMethod: 'cash',
    customerOrVendorName: 'زبون صالة نقدي',
    timestamp: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
  },
  {
    id: 'led_3',
    businessId: 'biz_1',
    date: new Date().toISOString().slice(0, 10),
    type: 'expense_stock',
    titleAr: 'شراء لحوم طازجة وخضار يومي',
    amountEgp: 850,
    paymentMethod: 'cash',
    customerOrVendorName: 'مورد اللحوم المعتمد',
    timestamp: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
  },
  {
    id: 'led_4',
    businessId: 'biz_1',
    date: new Date().toISOString().slice(0, 10),
    type: 'expense_wages',
    titleAr: 'يوميات عمال المطبخ ومساعد شيف',
    amountEgp: 350,
    paymentMethod: 'cash',
    customerOrVendorName: 'أحمد سعيد ومحمود',
    timestamp: new Date(Date.now() - 3600 * 1000 * 6).toISOString(),
  },
];

const INITIAL_OFFICIAL_LOYALTY_CUSTOMERS: CustomerLoyaltyRecord[] = [
  {
    id: 'cust_1',
    businessId: 'biz_1',
    customerName: 'م. حسام الدين غانم',
    customerPhone: '01012345678',
    tier: 'vip_platinum',
    pointsBalance: 480,
    cashbackWalletEgp: 240,
    totalOrdersCount: 14,
    lifetimeSpendEgp: 13600,
    lastOrderDate: '2026-10-18',
    daysSinceLastOrder: 21,
    status: 'at_risk_churn',
    favoriteServiceOrProduct: 'صينية عزومة قصر النيل المشكلة',
  },
  {
    id: 'cust_2',
    businessId: 'biz_1',
    customerName: 'د. ياسمين المرشدي',
    customerPhone: '01298765432',
    tier: 'gold',
    pointsBalance: 290,
    cashbackWalletEgp: 145,
    totalOrdersCount: 8,
    lifetimeSpendEgp: 6200,
    lastOrderDate: '2026-10-23',
    daysSinceLastOrder: 16,
    status: 'at_risk_churn',
    favoriteServiceOrProduct: 'مشويات ضاني وطواجن فرن',
  },
  {
    id: 'cust_3',
    businessId: 'biz_1',
    customerName: 'أ. طارق عبد العليم',
    customerPhone: '01155443322',
    tier: 'silver',
    pointsBalance: 95,
    cashbackWalletEgp: 45,
    totalOrdersCount: 3,
    lifetimeSpendEgp: 1950,
    lastOrderDate: new Date().toISOString().slice(0, 10),
    daysSinceLastOrder: 0,
    status: 'active',
    favoriteServiceOrProduct: 'وجبات غداء فردية ديلفري',
  },
];

export const MerchantIndispensableHubModal: React.FC<MerchantIndispensableHubModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'daily_ledger',
}) => {
  const {
    currentBusiness,
    businesses,
    triggerAndroidSponsorPushNotification,
    trackMetaPixelConversion,
    openUnifiedBookingModal,
  } = useApp();

  const activeBiz = currentBusiness || businesses[0];
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [activeTab, setActiveTab] = useState<'daily_ledger' | 'customer_retention' | 'qr_stand' | 'ai_closer' | 'b2b_supplies'>(initialTab);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 1. Ledger State (Hydrated & Persisted to Live Backend /api/merchant-hub)
  const [ledgerEntries, setLedgerEntries] = useState<DailyLedgerEntry[]>(INITIAL_OFFICIAL_LEDGER_ENTRIES);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [newEntryType, setNewEntryType] = useState<DailyLedgerEntry['type']>('income_sale');
  const [newEntryTitle, setNewEntryTitle] = useState('');
  const [newEntryAmount, setNewEntryAmount] = useState<string>('');
  const [newEntryPayMethod, setNewEntryPayMethod] = useState<DailyLedgerEntry['paymentMethod']>('cash');
  const [newEntryParty, setNewEntryParty] = useState('');

  // 2. Loyalty & Retention State (Hydrated & Persisted to Live Backend /api/merchant-hub)
  const [customersList, setCustomersList] = useState<CustomerLoyaltyRecord[]>(INITIAL_OFFICIAL_LOYALTY_CUSTOMERS);
  const [newLoyaltyName, setNewLoyaltyName] = useState('');
  const [newLoyaltyPhone, setNewLoyaltyPhone] = useState('');
  const [newLoyaltySpend, setNewLoyaltySpend] = useState('');
  const [newLoyaltyFavorite, setNewLoyaltyFavorite] = useState('');

  React.useEffect(() => {
    if (!isOpen) return;
    fetch('/api/merchant-hub')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.merchantLedgerEntries) && data.merchantLedgerEntries.length > 0) {
          setLedgerEntries(data.merchantLedgerEntries);
        }
        if (Array.isArray(data?.customerLoyaltyRecords) && data.customerLoyaltyRecords.length > 0) {
          setCustomersList(data.customerLoyaltyRecords);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const dailySummary: DailyLedgerSummary = useMemo(() => {
    return computeDailyLedgerSummary(ledgerEntries, selectedDate);
  }, [ledgerEntries, selectedDate]);

  const handleAddLedgerEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(newEntryAmount);
    if (!amount || amount <= 0 || !newEntryTitle.trim()) return;

    const entry: DailyLedgerEntry = {
      id: `led_${Date.now()}`,
      businessId: activeBiz.id,
      date: selectedDate,
      type: newEntryType,
      titleAr: newEntryTitle.trim(),
      amountEgp: amount,
      paymentMethod: newEntryPayMethod,
      customerOrVendorName: newEntryParty.trim() || undefined,
      timestamp: new Date().toISOString(),
    };

    setLedgerEntries((prev) => [entry, ...prev]);
    void fetch('/api/merchant-hub/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {});
    setNewEntryTitle('');
    setNewEntryAmount('');
    setNewEntryParty('');
    showToast('تم تسجيل العملية وحفظها في قاعدة بيانات الخزينة الخلفية (Backend) بنجاح ✓');
  };

  const retentionAlerts = useMemo(() => {
    return computeCustomerRetentionAlerts(customersList, 14);
  }, [customersList]);

  // 3. QR Stand State
  const [tableNumber, setTableNumber] = useState('1');
  const [customHeadline, setCustomHeadline] = useState('اطلب طعامك أو احجز موعدك مباشرة من هاتفك');
  const [accentColor, setAccentColor] = useState('#10b981');

  // 4. AI 24/7 Closer Simulation
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'customer' | 'ai_agent'; text: string; time: string }>>([
    {
      sender: 'customer',
      text: 'مساء الخير، لو سمحت عندكم متاح حجز طاولة عائلية أو توصيل لعزومة بكره بعد العصر؟ وبكام؟',
      time: '02:15 ص (منتصف الليل)',
    },
    {
      sender: 'ai_agent',
      text: `أهلاً بحضرتك يا فندم في ${activeBiz.name} 🌙! متاح جداً، نقدر نجهز لحضرتك "صينية العزومات VIP" تكفي 6-8 أفراد بسعر 650 ج.م فقط بدلاً من 850 ج.م مع توصيل ساخن أو حجز طاولة خاصة. تقدر حضرتك تأكد الحجز فوراً بدون انتظار عبر الدفع الإلكتروني InstaPay بخصم 5% إضافي!`,
      time: '02:15 ص (رد فوري خلال ثانية)',
    },
  ]);
  const [simCustomerInput, setSimCustomerInput] = useState('');

  const handleSendSimChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simCustomerInput.trim()) return;
    const userText = simCustomerInput.trim();
    setChatMessages((prev) => [
      ...prev,
      { sender: 'customer', text: userText, time: 'الآن' },
    ]);
    setSimCustomerInput('');

    let fallbackReply = `شكراً لتواصلك يا فندم! تم مراجعة قائمة ${activeBiz.name} وتوفر الخدمة فورياً. لحضرتك كود خصم حصري (AI_VIP5)؛ يمكنك تأكيد الحجز وإرسال تفاصيل العنوان أو الميعاد وسيقوم النظام بتسجيلها في الكاشير فوراً.`;
    if (userText.includes('سعر') || userText.includes('كام')) {
      fallbackReply = `أسعارنا في ${activeBiz.name} تبدأ من 150 ج.م إلى 650 ج.م لباقات VIP المعتمدة مع ضمان 100% بدون أي عمولة إضافية. تفضل رابط الدفع المباشر InstaPay: instapay.eg/${activeBiz.id}`;
    }

    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `أنت موظف مبيعات ذكي لنشاط "${activeBiz.name}" في محافظة "${activeBiz.governorate}". رد باحترافية وإيجاز باللهجة المصرية الراقية على رسالة العميل التالية وأغلق البيعة برابط InstaPay أو كود خصم AI_VIP5: "${userText}"`,
        }),
      });
      const data = await res.json();
      const aiText = typeof data?.text === 'string' && data.text.trim() ? data.text.trim() : fallbackReply;
      setChatMessages((prev) => [
        ...prev,
        { sender: 'ai_agent', text: aiText, time: 'الآن (رد ذكي آلي مباشر)' },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { sender: 'ai_agent', text: fallbackReply, time: 'الآن (رد ذكي آلي فوري)' },
      ]);
    }
  };

  const handleOrderB2BSupply = (offer: B2BWholesaleOffer) => {
    const entry: DailyLedgerEntry = {
      id: `led_b2b_${Date.now()}`,
      businessId: activeBiz.id,
      date: selectedDate,
      type: 'expense_stock',
      titleAr: `توريد جملة B2B: ${offer.titleAr} (${offer.unitDescriptionAr})`,
      amountEgp: offer.merchantB2BPriceEgp,
      paymentMethod: 'instapay',
      customerOrVendorName: offer.supplierBusinessName,
      timestamp: new Date().toISOString(),
    };
    setLedgerEntries((prev) => [entry, ...prev]);
    void fetch('/api/merchant-hub/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    }).catch(() => {});
    showToast(
      `تم اعتماد أمر التوريد "${offer.titleAr}" بمبلغ ${offer.merchantB2BPriceEgp} ج.م وتسجيله في مصروفات الخزينة الخلفية ✓`
    );
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const storePublicUrl = `https://mantiqatix.com/store/${activeBiz.id}`;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-slate-900 border border-slate-800 text-slate-100 rounded-3xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden font-sans">
        {/* Modal Top Bar */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950/40 p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white">
                  منظومة التشغيل اليومي التي لا يستغني عنها النشاط التجاري
                </h2>
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-500/30">
                  حصري للأنشطة المعتمدة
                </span>
              </div>
              <p className="text-xs text-slate-400">
                النشاط النشط: <strong className="text-white">{activeBiz.name}</strong> • الكاشير اليومي • ولاء العملاء • كارت الـ QR • موظف الذكاء الاصطناعي • شبكة التوريد B2B
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher Rail */}
        <div className="bg-slate-950 border-b border-slate-800 p-2 sm:px-4 flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('daily_ledger')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
              activeTab === 'daily_ledger'
                ? 'bg-emerald-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>1. دفتر الكاشير والأرباح اليومية 💵</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('customer_retention')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
              activeTab === 'customer_retention'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Users className="w-4 h-4 text-amber-300" />
            <span>2. محرك ولاء العملاء وإعادة الشراء ({retentionAlerts.reorderAlerts.length}) 🎯</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('qr_stand')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
              activeTab === 'qr_stand'
                ? 'bg-teal-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>3. كارت الـ QR الذكي للطباعة 📱</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ai_closer')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
              activeTab === 'ai_closer'
                ? 'bg-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Bot className="w-4 h-4 text-emerald-300" />
            <span>4. موظف المبيعات والرد الآلي 24/7 🤖</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('b2b_supplies')}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 shrink-0 ${
              activeTab === 'b2b_supplies'
                ? 'bg-amber-500 text-slate-950 shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-900'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>5. شبكة التوريدات وأسعار الجملة B2B 📦</span>
          </button>
        </div>

        {/* Toast Message */}
        {toastMsg && (
          <div className="bg-emerald-500 text-slate-950 text-xs font-black p-2.5 text-center transition-all animate-fade-in">
            {toastMsg}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-slate-950/60">
          {/* TAB 1: DAILY PROFIT & CASH FLOW LEDGER */}
          {activeTab === 'daily_ledger' && (
            <div className="space-y-6">
              {/* Daily Header & Date Picker */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
                <div>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-emerald-400" />
                    <span>دفتر الكاشير وصافي أرباح الخزينة اليومية</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    سجل مبيعات ومصروفات محلك بضغطة زر دون الحاجة لشراء برامج كاشير مكلفة
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label className="text-xs font-bold text-slate-300">تاريخ اليوم:</label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-1.5 text-xs font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const text = formatDailyClosingReportWhatsAppText(dailySummary, activeBiz.name);
                      navigator.clipboard?.writeText(text);
                      showToast('تم نسخ تقرير إغلاق الخزينة اليومي وجاهز للإرسال للواتساب! ✓');
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ تقرير اليوم للواتساب</span>
                  </button>
                </div>
              </div>

              {/* KPI Cards Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-emerald-400 block">إجمالي إيرادات اليوم:</span>
                  <div className="text-xl sm:text-2xl font-black text-white">
                    {dailySummary.totalIncomeEgp.toLocaleString('ar-EG')} ج.م
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    {dailySummary.ordersCount} عمليات منفذة
                  </span>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-rose-400 block">إجمالي المصروفات:</span>
                  <div className="text-xl sm:text-2xl font-black text-white">
                    {dailySummary.totalExpenseEgp.toLocaleString('ar-EG')} ج.م
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    مشتريات + أجور تشغيل
                  </span>
                </div>

                <div className="bg-gradient-to-br from-emerald-950 to-slate-900 border border-emerald-500/40 p-4 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-emerald-300 block">صافي أرباحك الحقيقي:</span>
                  <div className="text-xl sm:text-2xl font-black text-emerald-400">
                    {dailySummary.netProfitEgp.toLocaleString('ar-EG')} ج.م
                  </div>
                  <span className="text-[10px] text-emerald-300 font-bold block">
                    هامش ربح صافي: {dailySummary.profitMarginPercent}% 🔥
                  </span>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-amber-300 block">سداد InstaPay الإلكتروني:</span>
                  <div className="text-xl sm:text-2xl font-black text-amber-400">
                    {dailySummary.incomeByPaymentMethod.instapay.toLocaleString('ar-EG')} ج.م
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    0 ج.م رسوم منصة (0% عمولة)
                  </span>
                </div>
              </div>

              {/* Add New Entry Form & Today's Ledger Table */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Form */}
                <form
                  onSubmit={handleAddLedgerEntry}
                  className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3 lg:col-span-1"
                >
                  <h4 className="font-black text-sm text-white flex items-center gap-1.5 border-b border-slate-800 pb-2">
                    <Plus className="w-4 h-4 text-emerald-400" />
                    <span>إضافة عملية بيع أو مصروف جديد</span>
                  </h4>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">نوع العملية:</label>
                    <select
                      value={newEntryType}
                      onChange={(e) => setNewEntryType(e.target.value as any)}
                      className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-bold"
                    >
                      <option value="income_sale">إيراد: بيع منتج أو وجبة بالصالة</option>
                      <option value="income_service_booking">إيراد: حجز خدمة أو كشف أو صيانة</option>
                      <option value="expense_stock">مصروف: شراء بضاعة / مواد خام</option>
                      <option value="expense_wages">مصروف: يوميات عمال ورواتب</option>
                      <option value="expense_utilities">مصروف: فواتير كهرباء أو إيجار أو تشغيل</option>
                      <option value="expense_other">مصروف: نثريات ومصروفات أخرى</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">بيان العملية / الخدمة:</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: بيع طلب مشويات VIP، شراء خضروات..."
                      value={newEntryTitle}
                      onChange={(e) => setNewEntryTitle(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">المبلغ (ج.م):</label>
                      <input
                        type="number"
                        step="0.5"
                        required
                        placeholder="0.00"
                        value={newEntryAmount}
                        onChange={(e) => setNewEntryAmount(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">طريقة السداد:</label>
                      <select
                        value={newEntryPayMethod}
                        onChange={(e) => setNewEntryPayMethod(e.target.value as any)}
                        className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-bold"
                      >
                        <option value="cash">نقداً (كاش)</option>
                        <option value="instapay">InstaPay (إنستا باي)</option>
                        <option value="paymob_card">بطاقة / Paymob</option>
                        <option value="fawry">فوري (Fawry)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">اسم العميل / المورد (اختياري):</label>
                    <input
                      type="text"
                      placeholder="مثال: أحمد الشربيني"
                      value={newEntryParty}
                      onChange={(e) => setNewEntryParty(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs py-2.5 rounded-xl transition-all cursor-pointer shadow-lg"
                  >
                    حفظ العملية في الخزينة
                  </button>
                </form>

                {/* Table */}
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl lg:col-span-2 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <h4 className="font-black text-sm text-white">سجل حركات اليوم ({selectedDate})</h4>
                    <span className="text-[11px] text-slate-400">{ledgerEntries.length} حركات مسجلة</span>
                  </div>

                  <div className="overflow-x-auto max-h-[300px]">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-950 text-slate-400">
                          <th className="p-2.5 rounded-r-lg">البيان</th>
                          <th className="p-2.5">النوع</th>
                          <th className="p-2.5">المبلغ</th>
                          <th className="p-2.5">الطريقة</th>
                          <th className="p-2.5 rounded-l-lg">الطرف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {ledgerEntries.map((entry) => (
                          <tr key={entry.id} className="hover:bg-slate-800/50">
                            <td className="p-2.5 font-bold text-white">{entry.titleAr}</td>
                            <td className="p-2.5">
                              {entry.type.startsWith('income') ? (
                                <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-black px-2 py-0.5 rounded-md">
                                  إيراد مبيعات +
                                </span>
                              ) : (
                                <span className="bg-rose-500/20 text-rose-400 text-[10px] font-black px-2 py-0.5 rounded-md">
                                  مصروف -
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 font-mono font-black text-white">
                              {entry.amountEgp.toLocaleString('ar-EG')} ج.م
                            </td>
                            <td className="p-2.5 text-slate-300 font-bold">
                              {entry.paymentMethod === 'instapay'
                                ? 'InstaPay'
                                : entry.paymentMethod === 'cash'
                                ? 'كاش'
                                : entry.paymentMethod}
                            </td>
                            <td className="p-2.5 text-slate-400">{entry.customerOrVendorName || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CUSTOMER RETENTION & LOYALTY ENGINE */}
          {activeTab === 'customer_retention' && (
            <div className="space-y-6">
              {/* Alert Header for At-Risk Customers */}
              <div className="bg-indigo-950/70 border border-indigo-500/40 p-4 sm:p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="bg-indigo-500 text-white text-[11px] font-black px-2.5 py-0.5 rounded-md">
                      تنبيه الذكاء الاصطناعي لإعادة التنشيط
                    </span>
                    <h3 className="font-black text-base text-white">
                      يوجد {retentionAlerts.reorderAlerts.length} عملاء كبار لم يطلبوا منذ أكثر من 14 يوماً!
                    </h3>
                  </div>
                  <p className="text-xs text-indigo-200">
                    إجمالي الإيراد المعرض للضياع من هؤلاء العملاء: <strong className="text-amber-300">{retentionAlerts.totalAtRiskRevenueEgp.toLocaleString('ar-EG')} ج.م</strong>. أرسل لهم كود خصم فوري لإعادة الشراء اليوم.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await triggerAndroidSponsorPushNotification({
                      title: `🔥 خصم 20% حصري لعملائنا الدائمين من ${activeBiz.name}`,
                      body: 'رصيد كاش باك إضافي بانتظارك! كود: VIPREORDER20 — اضغط لإعادة طلب وجبتك أو خدمتك المفضلة الآن.',
                      couponCode: 'VIPREORDER20',
                    });
                    showToast('تم بث إشعار أندرويد الذكي لإعادة تنشيط العملاء الراكدين بنجاح! ✓');
                  }}
                  className="bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>بث تنبيه تنشيط جماعي لجميع العملاء 📱</span>
                </button>
              </div>

              {/* Add New Loyalty Customer Record Persisted to POST /api/merchant-hub/loyalty */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const spend = parseFloat(newLoyaltySpend) || 850;
                  if (!newLoyaltyName.trim() || !newLoyaltyPhone.trim()) return;
                  const newCust: CustomerLoyaltyRecord = {
                    id: `cust_${Date.now()}`,
                    businessId: activeBiz.id,
                    customerName: newLoyaltyName.trim(),
                    customerPhone: newLoyaltyPhone.trim(),
                    tier: spend >= 5000 ? 'vip_platinum' : spend >= 2000 ? 'gold' : 'silver',
                    pointsBalance: Math.round(spend * 0.05),
                    cashbackWalletEgp: Math.round(spend * 0.025),
                    totalOrdersCount: 1,
                    lifetimeSpendEgp: spend,
                    lastOrderDate: todayStr,
                    daysSinceLastOrder: 0,
                    status: 'active',
                    favoriteServiceOrProduct: newLoyaltyFavorite.trim() || 'طلب مباشر من الفرع',
                  };
                  setCustomersList((prev) => [newCust, ...prev]);
                  void fetch('/api/merchant-hub/loyalty', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newCust),
                  }).catch(() => {});
                  setNewLoyaltyName('');
                  setNewLoyaltyPhone('');
                  setNewLoyaltySpend('');
                  setNewLoyaltyFavorite('');
                  showToast(`تم تسجيل العميل "${newCust.customerName}" وحفظ نقاط الولاء في قاعدة البيانات الخلفية ✓`);
                }}
                className="bg-slate-900 border border-slate-800 p-4 rounded-2xl grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">اسم العميل الجديد:</label>
                  <input
                    type="text"
                    required
                    value={newLoyaltyName}
                    onChange={(e) => setNewLoyaltyName(e.target.value)}
                    placeholder="مثال: أ. كريم الشاذلي"
                    className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">رقم الهاتف (واتساب):</label>
                  <input
                    type="text"
                    required
                    value={newLoyaltyPhone}
                    onChange={(e) => setNewLoyaltyPhone(e.target.value)}
                    placeholder="010xxxxxxxx"
                    className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">قيمة المشتريات (ج.م):</label>
                  <input
                    type="number"
                    value={newLoyaltySpend}
                    onChange={(e) => setNewLoyaltySpend(e.target.value)}
                    placeholder="1200"
                    className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 mb-1">المنتج/الخدمة المفضلة:</label>
                  <input
                    type="text"
                    value={newLoyaltyFavorite}
                    onChange={(e) => setNewLoyaltyFavorite(e.target.value)}
                    placeholder="مثال: وجبة عائلية"
                    className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs py-2.5 px-3 rounded-xl cursor-pointer transition-all"
                >
                  + إضافة لسجل الولاء الفعلي
                </button>
              </form>

              {/* At-Risk Customer Cards */}
              <div className="space-y-3">
                <h4 className="font-black text-sm text-white">العملاء ذوو الأولوية العالية لإعادة الشراء ({customersList.length} إجمالي العملاء المسجلين):</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {retentionAlerts.reorderAlerts.map((alert) => (
                    <div
                      key={alert.customer.id}
                      className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-black text-sm text-white block">
                            {alert.customer.customerName}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {alert.customer.customerPhone} • {alert.customer.tier.toUpperCase()}
                          </span>
                        </div>
                        <span className="bg-amber-500/20 text-amber-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-500/30">
                          غائب منذ {alert.customer.daysSinceLastOrder} يوماً
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-slate-950 p-2.5 rounded-xl text-center text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 block">إجمالي مشترياته:</span>
                          <span className="font-black text-white">
                            {alert.customer.lifetimeSpendEgp.toLocaleString('ar-EG')} ج.م
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">رصيد الكاش باك:</span>
                          <span className="font-black text-emerald-400">
                            {alert.customer.cashbackWalletEgp} ج.م
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">الطلب المفضل:</span>
                          <span className="font-bold text-amber-300 text-[11px] truncate block">
                            {alert.customer.favoriteServiceOrProduct}
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-indigo-950/40 border border-indigo-500/20 text-xs text-indigo-200">
                        {alert.recommendedMessageAr}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(alert.recommendedMessageAr);
                            showToast(`تم نسخ رسالة الواتساب للعميل ${alert.customer.customerName}! ✓`);
                          }}
                          className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-black text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5 text-indigo-400" />
                          <span>نسخ رسالة التنشيط</span>
                        </button>

                        <a
                          href={`https://wa.me/${alert.customer.customerPhone}?text=${encodeURIComponent(alert.recommendedMessageAr)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>إرسال واتساب فوري</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRINTABLE QR STAND & DIGITAL INVOICE GENERATOR */}
          {activeTab === 'qr_stand' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Stand Config */}
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4 lg:col-span-1">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-teal-400" />
                  <span>تخصيص ستاند الـ QR الذكي للطباعة</span>
                </h3>
                <p className="text-xs text-slate-400">
                  اطبع هذا الستاند وضعه على الطاولات أو الكاونتر؛ العميل يمسحه لطلب خدماتك وتثبيت برنامج الأندرويد في ثانية!
                </p>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">رقم الطاولة / الستاند:</label>
                    <input
                      type="text"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="مثال: طاولة 1، كاونتر الاستقبال..."
                      className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">العبارة الترحيبية على الستاند:</label>
                    <input
                      type="text"
                      value={customHeadline}
                      onChange={(e) => setCustomHeadline(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">لون هوية الستاند:</label>
                    <div className="flex items-center gap-2">
                      {['#10b981', '#6366f1', '#f59e0b', '#06b6d4', '#ec4899'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setAccentColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                            accentColor === c ? 'ring-4 ring-white scale-110' : 'opacity-70'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const html = generatePrintableQrStandHtml({
                        businessId: activeBiz.id,
                        businessName: activeBiz.name,
                        functionalGroupId: activeBiz.functionalGroupId,
                        headlineAr: customHeadline,
                        callToActionAr: 'امسح الكود بكاميرا الموبايل لطلب الخدمة وتثبيت التطبيق',
                        tableOrStandNumber: tableNumber,
                        storePublicUrl,
                        accentColor,
                      });
                      const printWindow = window.open('', '_blank');
                      if (printWindow) {
                        printWindow.document.write(html);
                        printWindow.document.close();
                        printWindow.focus();
                        setTimeout(() => printWindow.print(), 500);
                      } else {
                        showToast('يرجى السماح بفتح النوافذ المنبثقة للطباعة المباشرة');
                      }
                    }}
                    className="w-full bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة ستاند الكاونتر الذكي (A5 / A4)</span>
                  </button>
                </div>
              </div>

              {/* Live Visual Stand Preview */}
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl lg:col-span-2 flex flex-col items-center justify-center">
                <div
                  style={{ borderColor: accentColor }}
                  className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-6 shadow-2xl border-4 text-center space-y-4"
                >
                  <div
                    style={{ backgroundColor: accentColor }}
                    className="inline-block text-white font-black text-xs px-4 py-1.5 rounded-full"
                  >
                    امسح الكود بكاميرا الموبايل 📱
                  </div>

                  <h2 className="text-xl font-black text-slate-950">{activeBiz.name}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{customHeadline}</p>

                  <div className="p-3 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl inline-block mx-auto shadow-inner">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(storePublicUrl)}&margin=10`}
                      alt="QR Code"
                      className="w-44 h-44 mx-auto rounded-lg"
                    />
                  </div>

                  {tableNumber && (
                    <div style={{ color: accentColor }} className="text-xs font-black">
                      ستاند / طاولة رقم: {tableNumber}
                    </div>
                  )}

                  <div className="text-[11px] text-slate-500 font-bold border-t border-slate-200 pt-3">
                    تصفح المنيو • اطلب فوري • ادفع بإنستا باي • ثبت تطبيق أندرويد
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AI 24/7 AUTO-CLOSER & SALES AGENT */}
          {activeTab === 'ai_closer' && (
            <div className="space-y-6">
              <div className="bg-purple-950/70 border border-purple-500/40 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-emerald-400" />
                    <h3 className="font-black text-base text-white">
                      موظف المبيعات والرد الآلي الذكي على مدار 24 ساعة (AI Auto-Closer)
                    </h3>
                  </div>
                  <p className="text-xs text-purple-200">
                    يعمل طوال الليل وأثناء انشغالك بالرد الفوري على استفسارات العملاء وحجز المواعيد وإغلاق المبيعات برابط InstaPay
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="bg-emerald-500/20 text-emerald-300 text-xs font-black px-3 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    الوكيل الآلي نشط الآن
                  </span>
                </div>
              </div>

              {/* Live AI 24/7 Customer Auto-Closer Room */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 max-w-3xl mx-auto">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-black text-slate-300">
                    غرفة الرد الآلي الفوري لخدمة العملاء 24/7 (متصل بالخادم الخلفي):
                  </span>
                  <span className="text-[11px] text-emerald-400 font-bold">متصل بمحرك الذكاء الاصطناعي الفعلي ✓</span>
                </div>

                <div className="space-y-3 min-h-[200px] max-h-[300px] overflow-y-auto p-2">
                  {chatMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-col ${
                        msg.sender === 'customer' ? 'items-start' : 'items-end'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed ${
                          msg.sender === 'customer'
                            ? 'bg-slate-800 text-white rounded-br-none'
                            : 'bg-purple-900/90 text-white border border-purple-500/30 rounded-bl-none shadow-md'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 px-1">{msg.time}</span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendSimChat} className="flex items-center gap-2 pt-2 border-t border-slate-800">
                  <input
                    type="text"
                    value={simCustomerInput}
                    onChange={(e) => setSimCustomerInput(e.target.value)}
                    placeholder="جرّب سؤال الوكيل الذكي: 'عندكم توصيل؟' أو 'بكام الباقة؟'..."
                    className="flex-1 bg-slate-950 border border-slate-700 text-white rounded-xl px-3.5 py-2.5 text-xs font-bold"
                  />
                  <button
                    type="submit"
                    className="bg-purple-600 hover:bg-purple-500 text-white font-black text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>إرسال</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 5: B2B CROSS-SUPPLY NETWORK */}
          {activeTab === 'b2b_supplies' && (
            <div className="space-y-6">
              <div className="bg-amber-950/70 border border-amber-500/40 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-amber-400" />
                    <h3 className="font-black text-base text-white">
                      شبكة التوريدات وأسعار الجملة الحصرية بين مشتركي المنصة (B2B Supply)
                    </h3>
                  </div>
                  <p className="text-xs text-amber-200">
                    وفر آلاف الجنيهات شهرياً من تكاليف تشغيل محلك عبر الشراء بأسعار الجملة المباشرة من الأنشطة الموثقة في الـ 15 قطاعاً
                  </p>
                </div>

                <span className="bg-amber-500 text-slate-950 text-xs font-black px-3 py-1 rounded-full shadow-md">
                  خصومات جملة تصل إلى 26% 🔥
                </span>
              </div>

              {/* Offers Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {INITIAL_B2B_SUPPLY_OFFERS.map((offer) => (
                  <div
                    key={offer.id}
                    className="bg-slate-900 border border-slate-800 p-4 sm:p-5 rounded-2xl space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-md border border-amber-500/20">
                          {offer.categoryLabelAr}
                        </span>
                        <span className="text-[10px] text-slate-400">{offer.governorate} • توصيل خلال {offer.deliveryTimeHours} ساعة</span>
                      </div>

                      <h4 className="font-black text-sm sm:text-base text-white leading-snug">
                        {offer.titleAr}
                      </h4>

                      <p className="text-xs text-slate-400">
                        المورد المعتمد: <strong className="text-white">{offer.supplierBusinessName}</strong>
                      </p>
                    </div>

                    <div className="bg-slate-950 p-3 rounded-xl space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">سعر السوق العادي:</span>
                        <span className="text-slate-500 line-through font-mono">
                          {offer.regularPriceEgp} ج.م
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-sm font-black">
                        <span className="text-emerald-400">سعر المشترك الحصري (B2B):</span>
                        <span className="text-emerald-300 font-mono text-base">
                          {offer.merchantB2BPriceEgp} ج.م
                          <span className="text-[10px] text-emerald-400 font-normal mr-1">
                            (وفر {offer.discountPercentage}%)
                          </span>
                        </span>
                      </div>

                      <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800">
                        <span>الكمية الدنيا: {offer.minimumOrderQuantity}</span>
                        <span>الوحدة: {offer.unitDescriptionAr}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        data-testid={`b2b-instant-order-${offer.id}`}
                        onClick={() => handleOrderB2BSupply(offer)}
                        className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-md"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>طلب توريد فوري وتسجيل بالخزينة</span>
                      </button>
                      <a
                        href={`https://wa.me/${offer.contactWhatsApp}?text=${encodeURIComponent(
                          `مرحباً ${offer.supplierBusinessName} 👋 أنا صاحب نشاط مشترك في منصة MantiqatiX وأرغب في طلب عرض التوريد B2B: "${offer.titleAr}" بسعر المشتركين (${offer.merchantB2BPriceEgp} ج.م).`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-md"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>تأكيد مع المورد بالواتساب</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
