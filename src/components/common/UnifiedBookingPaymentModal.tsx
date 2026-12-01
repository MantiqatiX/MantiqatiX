import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  BookingCategoryType,
  BookingPaymentMethod,
  BookingPaymentSchedule,
  PAYMENT_METHOD_LABELS_AR,
  PAYMENT_SCHEDULE_LABELS_AR,
  calculateUnifiedBookingTotals,
  createUnifiedBookingReceipt,
  getSectorBookingPresets,
  UnifiedBookingRecord,
} from '../../utils/bookingPaymentEngine';
import {
  X,
  Calendar,
  Clock,
  CreditCard,
  Smartphone,
  Wallet,
  Banknote,
  QrCode,
  Zap,
  CheckCircle2,
  ShieldCheck,
  User,
  Phone,
  MapPin,
  Tag,
  Send,
  FileText,
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';

const TIME_SLOTS = [
  '10:00 صباحاً - 12:00 ظهراً',
  '12:00 ظهراً - 03:00 عصراً',
  '03:00 عصراً - 06:00 مساءً',
  '06:00 مساءً - 09:00 مساءً',
  '09:00 مساءً - 11:30 مساءً',
];

export const UnifiedBookingPaymentModal: React.FC = () => {
  const {
    bookingModalState,
    closeUnifiedBookingModal,
    businesses,
    addUnifiedBooking,
    unifiedBookings,
    performWalletTransaction,
    currentWallet,
    businessActiveStages,
    authSession,
    customerAccounts,
    addSaleRecord,
  } = useApp();

  const [selectedBizId, setSelectedBizId] = useState<string>('');
  const [serviceTitleAr, setServiceTitleAr] = useState<string>('');
  const [bookingCategory, setBookingCategory] = useState<BookingCategoryType>('service_appointment');
  const [stageNumber, setStageNumber] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [unitPriceEgp, setUnitPriceEgp] = useState<number>(350);
  const [quantityOrGuests, setQuantityOrGuests] = useState<number>(1);
  const [couponCode, setCouponCode] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerAddressOrBranch, setCustomerAddressOrBranch] = useState<string>('');
  const [bookingDate, setBookingDate] = useState<string>(() => {
    const tomorrow = new Date(Date.now() + 86400000);
    return tomorrow.toISOString().split('T')[0];
  });
  const [bookingTimeSlot, setBookingTimeSlot] = useState<string>(TIME_SLOTS[3]);
  const [paymentMethod, setPaymentMethod] = useState<BookingPaymentMethod>('instapay');
  const [paymentSchedule, setPaymentSchedule] = useState<BookingPaymentSchedule>('full_100');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [confirmedReceipt, setConfirmedReceipt] = useState<UnifiedBookingRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const activeBusiness =
    businesses.find((b) => b.id === selectedBizId) ||
    bookingModalState.targetBusiness ||
    businesses[0];

  const sectorPresets = React.useMemo(
    () => (activeBusiness ? getSectorBookingPresets(activeBusiness.functionalGroupId) : []),
    [activeBusiness]
  );

  useEffect(() => {
    if (!bookingModalState.isOpen) return;
    setConfirmedReceipt(null);
    setErrorMsg('');

    const loggedCustomer =
      authSession.role === 'customer'
        ? customerAccounts.find((c) => c.id === authSession.subscriberId)
        : undefined;
    if (loggedCustomer) {
      setCustomerName((prev) => prev || loggedCustomer.fullName);
      setCustomerPhone((prev) => prev || loggedCustomer.phone);
    }

    const targetBiz = bookingModalState.targetBusiness || businesses[0];
    if (targetBiz) {
      setSelectedBizId(targetBiz.id);
      const presets = getSectorBookingPresets(targetBiz.functionalGroupId);
      const firstPreset = presets[0];
      setServiceTitleAr(
        bookingModalState.presetLabel || firstPreset?.titleAr || `حجز خدمة لدى ${targetBiz.name}`
      );
      setUnitPriceEgp(bookingModalState.presetPriceEgp || firstPreset?.basePriceEgp || 350);
      setBookingCategory(firstPreset?.categoryType || 'service_appointment');
      setStageNumber(
        bookingModalState.presetStageNumber ||
          businessActiveStages[targetBiz.id] ||
          firstPreset?.stageNumber ||
          3
      );
      setCustomerAddressOrBranch(
        loggedCustomer
          ? `${loggedCustomer.governorate} - ${loggedCustomer.markaz}`
          : `${targetBiz.governorate} - ${targetBiz.markaz}`
      );
    }
    setCouponCode(bookingModalState.couponCode || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    bookingModalState.isOpen,
    bookingModalState.targetBusiness?.id,
    bookingModalState.presetLabel,
    bookingModalState.presetPriceEgp,
    bookingModalState.presetStageNumber,
    bookingModalState.couponCode,
  ]);

  if (!bookingModalState.isOpen || !activeBusiness) return null;

  const calculation = calculateUnifiedBookingTotals({
    unitPriceEgp,
    quantityOrGuests,
    couponCode,
    paymentMethod,
    paymentSchedule,
  });

  const handleSelectPreset = (presetId: string) => {
    const found = sectorPresets.find((p) => p.id === presetId);
    if (!found) return;
    setServiceTitleAr(found.titleAr);
    setBookingCategory(found.categoryType);
    setUnitPriceEgp(found.basePriceEgp);
    setStageNumber(found.stageNumber);
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customerName.trim()) {
      setErrorMsg('يرجى إدخال اسم العميل أو طالب الحجز.');
      return;
    }
    if (!customerPhone.trim()) {
      setErrorMsg('يرجى إدخال رقم الهاتف أو الواتساب لتأكيد الحجز وإرسال الإيصال.');
      return;
    }

    if (paymentMethod === 'platform_wallet') {
      const walletRes = performWalletTransaction({
        type: 'withdrawal',
        amount: calculation.totalPayableNowEgp,
        description: `سداد حجز (${serviceTitleAr}) لدى ${activeBusiness.name}`,
        paymentMethod: 'internal_ledger',
      });
      if (!walletRes.success) {
        setErrorMsg(walletRes.error || 'رصيد المحفظة غير كافٍ لإتمام السداد.');
        return;
      }
    }

    const receipt = createUnifiedBookingReceipt({
      business: activeBusiness,
      customerName,
      customerPhone,
      customerAddressOrBranch,
      bookingDate,
      bookingTimeSlot,
      serviceTitleAr,
      bookingCategory,
      stageNumber,
      unitPriceEgp,
      quantityOrGuests,
      couponCode,
      paymentMethod,
      paymentSchedule,
      notes,
    });

    addUnifiedBooking(receipt);
    addSaleRecord({
      businessId: activeBusiness.id,
      itemType: 'service',
      itemName: serviceTitleAr,
      quantity: quantityOrGuests,
      unitPrice: unitPriceEgp,
      totalAmount: calculation.totalPayableNowEgp,
      platformCommission: 0,
      netRevenue: calculation.totalPayableNowEgp,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      status: receipt.status === 'confirmed_paid' ? 'completed' : 'pending',
    });
    setConfirmedReceipt(receipt);
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unified-booking-modal-title"
    >
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[94vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col">
        {/* Top Sticky Header */}
        <div className="sticky top-0 z-30 bg-gradient-to-l from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-6 border-b border-indigo-500/30 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-emerald-300 font-bold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>نظام الحجز والدفع الرقمي الموحد · 0% عمولة مبيعات · إيصال فوري معتمد</span>
            </div>
            <h2 id="unified-booking-modal-title" className="text-lg sm:text-2xl font-black text-white">
              حجز المواعيد والخدمات والسداد المتكامل — {activeBusiness.name}
            </h2>
            <p className="text-xs text-slate-300">
              يدعم إنستا باي (InstaPay)، بطاقات ميزة وفيزا ومحافظ الكاش عبر Paymob، أكواد فوري وأمان، ومحفظة المنصة
            </p>
          </div>

          <button
            type="button"
            onClick={closeUnifiedBookingModal}
            className="w-9 h-9 rounded-2xl bg-white/10 hover:bg-rose-600 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            aria-label="إغلاق نافذة الحجز والدفع"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-6 bg-slate-50/60">
          {confirmedReceipt ? (
            <div className="bg-white rounded-3xl border-2 border-emerald-400 p-6 shadow-xl space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-emerald-700">
                      {confirmedReceipt.status === 'confirmed_paid'
                        ? 'تم تأكيد الحجز والسداد بنجاح ✓'
                        : 'تم إصدار الحجز وكود السداد المرجعي ✓'}
                    </div>
                    <h3 className="text-lg font-black text-slate-900">
                      إيصال حجز رقم: {confirmedReceipt.receiptNumber}
                    </h3>
                  </div>
                </div>

                <div className="bg-slate-900 text-white px-4 py-2 rounded-2xl text-left">
                  <div className="text-[10px] text-slate-400">المبلغ المسدد / المطلوب الآن</div>
                  <div className="text-lg font-black text-amber-300">
                    {confirmedReceipt.calculation.totalPayableNowEgp} ج.م
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-black text-slate-900 border-b border-slate-200 pb-1.5">
                    تفاصيل الخدمة والنشاط المحجوز
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">النشاط الموثق:</span>
                    <span className="font-black text-slate-900">{confirmedReceipt.businessName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">الخدمة / الباقة:</span>
                    <span className="font-bold text-emerald-800">{confirmedReceipt.serviceTitleAr}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">المرحلة التطويرية:</span>
                    <span className="font-bold text-indigo-700">المرحلة {confirmedReceipt.stageNumber} من 5</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">الموعد المحدد:</span>
                    <span className="font-bold text-slate-900">
                      {confirmedReceipt.bookingDate} • {confirmedReceipt.bookingTimeSlot}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">العميل والجوال:</span>
                    <span className="font-bold text-slate-900">
                      {confirmedReceipt.customerName} ({confirmedReceipt.customerPhone})
                    </span>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-black text-slate-900 border-b border-slate-200 pb-1.5">
                    البيان المالي ومرجع الدفع
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">وسيلة السداد:</span>
                    <span className="font-black text-indigo-900">
                      {PAYMENT_METHOD_LABELS_AR[confirmedReceipt.paymentMethod]}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">صافي قيمة الخدمة:</span>
                    <span className="font-bold text-slate-900">
                      {confirmedReceipt.calculation.netServiceAmountEgp} ج.م
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">المطلوب سداده الآن:</span>
                    <span className="font-black text-emerald-700">
                      {confirmedReceipt.calculation.totalPayableNowEgp} ج.م
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">المتبقي عند التنفيذ:</span>
                    <span className="font-bold text-slate-700">
                      {confirmedReceipt.calculation.remainingBalanceEgp} ج.م
                    </span>
                  </div>

                  {confirmedReceipt.fawryReferenceCode && (
                    <div className="mt-2 p-2.5 bg-amber-50 border border-amber-300 rounded-xl flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-bold text-amber-800">كود ماكينة فوري / أمان:</div>
                        <div className="font-mono font-black text-sm text-slate-950">
                          {confirmedReceipt.fawryReferenceCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(confirmedReceipt.fawryReferenceCode || '')}
                        className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCode ? 'تم النسخ' : 'نسخ الكود'}</span>
                      </button>
                    </div>
                  )}

                  {confirmedReceipt.instaPayIpaHandle && (
                    <div className="mt-2 p-2.5 bg-purple-50 border border-purple-300 rounded-xl flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-bold text-purple-800">عنوان الدفع اللحظي InstaPay:</div>
                        <div className="font-mono font-black text-xs text-purple-950" dir="ltr">
                          {confirmedReceipt.instaPayIpaHandle}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(confirmedReceipt.instaPayIpaHandle || '')}
                        className="bg-purple-600 hover:bg-purple-500 text-white font-black text-[11px] px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedCode ? 'تم النسخ' : 'نسخ IPA'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {bookingModalState.targetBusiness?.ownerWhatsApp ? (
                  <a
                    href={confirmedReceipt.whatsappDispatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-6 py-3 rounded-2xl shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال إيصال الحجز والسداد لواتساب النشاط</span>
                  </a>
                ) : (
                  <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 font-black text-xs px-4 py-2.5 rounded-2xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>تم تسجيل الإيصال وإشعار النشاط عبر المنصة (الرقم يُضاف من الإدارة)</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmedReceipt(null)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs px-4 py-3 rounded-2xl cursor-pointer"
                  >
                    حجز خدمة أخرى
                  </button>
                  <button
                    type="button"
                    onClick={closeUnifiedBookingModal}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-black text-xs px-5 py-3 rounded-2xl cursor-pointer"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitBooking} className="space-y-5">
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-black">
                  {errorMsg}
                </div>
              )}

              {/* Step 1: Select Business & Sector Service Preset */}
              <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>1. اختيار النشاط والخدمة أو المرحلة المطلوبة للحجز</span>
                  </div>
                  <select
                    value={activeBusiness.id}
                    onChange={(e) => {
                      const newBiz = businesses.find((b) => b.id === e.target.value);
                      setSelectedBizId(e.target.value);
                      if (newBiz) {
                        const presets = getSectorBookingPresets(newBiz.functionalGroupId);
                        if (presets[0]) {
                          setServiceTitleAr(presets[0].titleAr);
                          setUnitPriceEgp(presets[0].basePriceEgp);
                          setBookingCategory(presets[0].categoryType);
                          setStageNumber(presets[0].stageNumber);
                        }
                        setCustomerAddressOrBranch(`${newBiz.governorate} - ${newBiz.markaz}`);
                      }
                    }}
                    aria-label="اختيار النشاط للحجز"
                    className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-black text-slate-900"
                  >
                    {businesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.governorate} - {b.category})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quick Sector Presets */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {sectorPresets.map((preset) => {
                    const isSelected = serviceTitleAr === preset.titleAr;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                          isSelected
                            ? 'bg-indigo-950 text-white border-indigo-600 shadow-md'
                            : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                              isSelected ? 'bg-amber-400 text-slate-950' : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            المرحلة {preset.stageNumber}
                          </span>
                          <span
                            className={`text-xs font-black ${
                              isSelected ? 'text-emerald-300' : 'text-emerald-700'
                            }`}
                          >
                            {preset.basePriceEgp} ج.م / {preset.unitLabelAr}
                          </span>
                        </div>
                        <div>
                          <div className="font-black text-xs sm:text-sm">{preset.titleAr}</div>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {preset.descriptionAr}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Service Title, Price, Quantity, Coupon */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      بيان الخدمة أو التعاقد المحجوز
                    </label>
                    <input
                      type="text"
                      required
                      value={serviceTitleAr}
                      onChange={(e) => setServiceTitleAr(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      سعر الوحدة (ج.م)
                    </label>
                    <input
                      type="number"
                      min={10}
                      value={unitPriceEgp}
                      onChange={(e) => setUnitPriceEgp(Math.max(0, Number(e.target.value)))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-black text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      العدد / الأفراد / الكمية
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={quantityOrGuests}
                      onChange={(e) => setQuantityOrGuests(Math.max(1, Number(e.target.value)))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-black"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Date, Time Slot & Customer Info */}
              <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 space-y-4">
                <div className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span>2. موعد الحجز وبيانات العميل</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      تاريخ الحجز أو التنفيذ <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      الفترة الزمنية المفضلة
                    </label>
                    <select
                      value={bookingTimeSlot}
                      onChange={(e) => setBookingTimeSlot(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      كود كوبون الخصم الترويجي (اختياري)
                    </label>
                    <div className="relative">
                      <Tag className="w-3.5 h-3.5 text-amber-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="مثال: NILE25 أو STAGE5VIP"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        className="w-full bg-amber-50/60 border border-amber-300 rounded-xl pr-9 pl-3 py-2 text-xs font-mono font-black text-amber-900 uppercase"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      اسم العميل بالكامل <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        placeholder="الاسم الثلاثي..."
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      رقم الموبايل / الواتساب <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        placeholder="01012345678"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs font-bold text-right"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-700 mb-1">
                      العنوان أو الفرع المطلوب
                    </label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="المحافظة - المركز - العنوان"
                        value={customerAddressOrBranch}
                        onChange={(e) => setCustomerAddressOrBranch(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs font-bold"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 3: Multi-Channel Payment Method & Schedule */}
              <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 space-y-4">
                <div className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                  <CreditCard className="w-4 h-4 text-blue-600" />
                  <span>3. نظام السداد ووسيلة الدفع المعتمدة</span>
                </div>

                {/* Payment Schedule Tabs */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['full_100', 'deposit_25', 'stage_milestone_50'] as BookingPaymentSchedule[]).map(
                    (sched) => (
                      <button
                        key={sched}
                        type="button"
                        onClick={() => setPaymentSchedule(sched)}
                        className={`p-3 rounded-2xl border text-right text-xs font-black transition-all cursor-pointer ${
                          paymentSchedule === sched
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        {PAYMENT_SCHEDULE_LABELS_AR[sched]}
                      </button>
                    )
                  )}
                </div>

                {/* 6 Payment Methods Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('instapay')}
                    className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                      paymentMethod === 'instapay'
                        ? 'bg-purple-950 text-white border-purple-500 shadow-md'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-purple-400'
                    }`}
                  >
                    <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black text-xs">إنستا باي (InstaPay)</div>
                      <div className="text-[10px] opacity-80">تحويل لحظي مجاني (0 ج.م رسوم)</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('paymob_card')}
                    className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                      paymentMethod === 'paymob_card'
                        ? 'bg-blue-950 text-white border-blue-500 shadow-md'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black text-xs">بطاقة بنكية / ميزة (Paymob)</div>
                      <div className="text-[10px] opacity-80">فيزا • ماستركارد • كارت ميزة</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('paymob_wallet')}
                    className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                      paymentMethod === 'paymob_wallet'
                        ? 'bg-emerald-950 text-white border-emerald-500 shadow-md'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black text-xs">محافظ الكاش (Paymob)</div>
                      <div className="text-[10px] opacity-80">فودافون • أورنج • اتصالات • WE</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('fawry_kiosk')}
                    className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                      paymentMethod === 'fawry_kiosk'
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-md'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-amber-400'
                    }`}
                  >
                    <QrCode className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black text-xs">كود فوري / أمان / مصاري</div>
                      <div className="text-[10px] opacity-80">إصدار كود مرجعي للسداد النقدي</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('platform_wallet')}
                    className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                      paymentMethod === 'platform_wallet'
                        ? 'bg-indigo-900 text-white border-indigo-500 shadow-md'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    <Wallet className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black text-xs">محفظة المنصة والائتمان</div>
                      <div className="text-[10px] opacity-80">
                        الرصيد المتاح: {(currentWallet?.availableBalance ?? 0).toLocaleString('ar-EG')} ج.م
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash_on_attendance')}
                    className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                      paymentMethod === 'cash_on_attendance'
                        ? 'bg-slate-900 text-white border-slate-700 shadow-md'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <Banknote className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-black text-xs">نقداً عند الحضور / الاستلام</div>
                      <div className="text-[10px] opacity-80">بدون أي رسوم دفع إلكتروني</div>
                    </div>
                  </button>
                </div>

                {/* Live Financial Summary Bar */}
                <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-slate-400">
                        الإجمالي الأساسي: <strong className="text-white">{calculation.baseAmountEgp} ج.م</strong>
                      </span>
                      {calculation.couponDiscountEgp > 0 && (
                        <span className="text-amber-300 font-bold">
                          • خصم الكوبون: -{calculation.couponDiscountEgp} ج.م
                        </span>
                      )}
                      {calculation.electronicPrepayBonusEgp > 0 && (
                        <span className="text-emerald-300 font-bold">
                          • مكافأة السداد الإلكتروني (5%): -{calculation.electronicPrepayBonusEgp} ج.م
                        </span>
                      )}
                      {calculation.gatewayFeeEgp > 0 && (
                        <span className="text-sky-300">
                          • رسوم البوابة: +{calculation.gatewayFeeEgp} ج.م
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      المتبقي عند التنفيذ: {calculation.remainingBalanceEgp} ج.م • عمولة المنصة على المبيعات: 0%
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-left">
                      <div className="text-[10px] text-slate-400">المطلوب سداده الآن</div>
                      <div className="text-xl font-black text-amber-300">
                        {calculation.totalPayableNowEgp} ج.م
                      </div>
                    </div>

                    <button
                      type="submit"
                      data-testid="submit-unified-booking-btn"
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm px-6 py-3.5 rounded-2xl shadow-lg flex items-center gap-2 cursor-pointer transition-all"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تأكيد الحجز وإصدار الإيصال</span>
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* Recent Confirmed Bookings Log */}
          {unifiedBookings.length > 0 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
              <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-indigo-600" />
                <span>أحدث الحجوزات والإيصالات الرقمية المسجلة ({unifiedBookings.length}):</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {unifiedBookings.slice(0, 4).map((bk) => (
                  <div
                    key={bk.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-[11px]"
                  >
                    <div>
                      <span className="font-black text-slate-900">{bk.businessName}</span>
                      <span className="text-slate-500 mr-1">• {bk.serviceTitleAr}</span>
                      <div className="text-[10px] text-slate-500">
                        {bk.customerName} • إيصال {bk.receiptNumber}
                      </div>
                    </div>
                    <span className="font-black text-emerald-700 shrink-0">
                      {bk.calculation.totalPayableNowEgp} ج.م
                    </span>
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
