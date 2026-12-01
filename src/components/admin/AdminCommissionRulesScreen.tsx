import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Business, BusinessCommissionType } from '../../types';
import {
  Coins,
  CheckCircle2,
  RefreshCw,
  Search,
  Filter,
  Check,
  Edit,
  X,
  Layers,
  Sparkles,
  Info,
  ShieldCheck,
  Building2,
  DollarSign,
  TrendingUp,
} from 'lucide-react';

export const AdminCommissionRulesScreen: React.FC = () => {
  const { businesses, updateBusiness, functionalGroups } = useApp();

  // Filters & Search
  const [commissionSearchQuery, setCommissionSearchQuery] = useState('');
  const [commissionPricingFilter, setCommissionPricingFilter] = useState<'all' | 'zero_default' | 'admin_configured'>('all');
  const [commissionGroupFilter, setCommissionGroupFilter] = useState('all');
  const [commissionGovFilter, setCommissionGovFilter] = useState('all');

  // Bulk & Single Selection
  const [selectedBizIdsForBulk, setSelectedBizIdsForBulk] = useState<string[]>([]);
  const [editingCommissionBiz, setEditingCommissionBiz] = useState<Business | null>(null);
  const [isBulkCommissionModalOpen, setIsBulkCommissionModalOpen] = useState(false);
  const [commissionToastMsg, setCommissionToastMsg] = useState<string | null>(null);

  // Single Edit Form Fields
  const [editBusinessCommissionType, setEditBusinessCommissionType] = useState<BusinessCommissionType>('subscription_only');
  const [editMonthlySubFee, setEditMonthlySubFee] = useState<number>(0);
  const [editCommissionFixed, setEditCommissionFixed] = useState<number>(0);
  const [editCommissionFixedPerItem, setEditCommissionFixedPerItem] = useState<number>(0);
  const [editCommissionPercentage, setEditCommissionPercentage] = useState<number>(0);
  const [editCommissionPercentagePerItem, setEditCommissionPercentagePerItem] = useState<number>(0);

  // Bulk Edit Form Fields
  const [bulkBusinessCommissionType, setBulkBusinessCommissionType] = useState<BusinessCommissionType>('subscription_only');
  const [bulkMonthlySubFee, setBulkMonthlySubFee] = useState<number>(0);
  const [bulkCommissionFixed, setBulkCommissionFixed] = useState<number>(0);
  const [bulkCommissionFixedPerItem, setBulkCommissionFixedPerItem] = useState<number>(0);
  const [bulkCommissionPercentage, setBulkCommissionPercentage] = useState<number>(0);
  const [bulkCommissionPercentagePerItem, setBulkCommissionPercentagePerItem] = useState<number>(0);

  const openSingleEdit = (biz: Business) => {
    setEditingCommissionBiz(biz);
    setEditBusinessCommissionType(biz.commissionType || 'subscription_only');
    setEditMonthlySubFee(biz.monthlySubscriptionFee ?? 0);
    setEditCommissionFixed(biz.commissionFixed ?? biz.commissionPerOrder ?? 0);
    setEditCommissionFixedPerItem(biz.commissionFixedPerItem ?? 0);
    setEditCommissionPercentage(biz.commissionPercentage ?? 0);
    setEditCommissionPercentagePerItem(biz.commissionPercentagePerItem ?? 0);
  };

  const handleSaveSingleCommission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCommissionBiz) return;

    const isNonZero =
      editMonthlySubFee > 0 ||
      editCommissionFixed > 0 ||
      editCommissionFixedPerItem > 0 ||
      editCommissionPercentage > 0 ||
      editCommissionPercentagePerItem > 0;

    const updated: Business = {
      ...editingCommissionBiz,
      commissionType: editBusinessCommissionType,
      monthlySubscriptionFee: Number(editMonthlySubFee) || 0,
      commissionPerOrder: Number(editCommissionFixed) || 0,
      commissionFixed: Number(editCommissionFixed) || 0,
      commissionFixedPerItem: Number(editCommissionFixedPerItem) || 0,
      commissionPercentage: Number(editCommissionPercentage) || 0,
      commissionPercentagePerItem: Number(editCommissionPercentagePerItem) || 0,
      adminConfiguredPricing: isNonZero,
    };

    updateBusiness(updated);
    setCommissionToastMsg(`تم حفظ قواعد التسعير والعمولات بنجاح للنشاط: ${updated.name}`);
    setEditingCommissionBiz(null);
  };

  const handleApplyBulkCommission = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBizIdsForBulk.length === 0) return;

    const isNonZero =
      bulkMonthlySubFee > 0 ||
      bulkCommissionFixed > 0 ||
      bulkCommissionFixedPerItem > 0 ||
      bulkCommissionPercentage > 0 ||
      bulkCommissionPercentagePerItem > 0;

    businesses
      .filter((b) => selectedBizIdsForBulk.includes(b.id))
      .forEach((biz) => {
        updateBusiness({
          ...biz,
          commissionType: bulkBusinessCommissionType,
          monthlySubscriptionFee: Number(bulkMonthlySubFee) || 0,
          commissionPerOrder: Number(bulkCommissionFixed) || 0,
          commissionFixed: Number(bulkCommissionFixed) || 0,
          commissionFixedPerItem: Number(bulkCommissionFixedPerItem) || 0,
          commissionPercentage: Number(bulkCommissionPercentage) || 0,
          commissionPercentagePerItem: Number(bulkCommissionPercentagePerItem) || 0,
          adminConfiguredPricing: isNonZero,
        });
      });

    setCommissionToastMsg(
      `تم بنجاح تطبيق قواعد العمولة والاشتراكات المحدثة على (${selectedBizIdsForBulk.length}) نشاط تجاري!`
    );
    setIsBulkCommissionModalOpen(false);
  };

  const handleResetAllToZero = () => {
    const confirmReset = window.confirm(
      `هل أنت متأكد من إعادة تعيين جميع أنشطة المنصة (${businesses.length} نشاط) إلى الوضع الافتراضي: كله صفر (0 عمولة و 0 اشتراك)؟`
    );
    if (!confirmReset) return;

    businesses.forEach((b) => {
      updateBusiness({
        ...b,
        commissionType: 'subscription_only',
        commissionPerOrder: 0,
        commissionFixed: 0,
        commissionFixedPerItem: 0,
        commissionPercentage: 0,
        commissionPercentagePerItem: 0,
        monthlySubscriptionFee: 0,
        adminConfiguredPricing: false,
      });
    });
    setSelectedBizIdsForBulk([]);
    setCommissionToastMsg(`تم بنجاح تصفير قواعد العمولة والاشتراكات لجميع الـ ${businesses.length} نشاطاً بالمنصة (كله صفر 0)!`);
  };

  // Filtered Businesses
  const filteredBusinesses = businesses.filter((b) => {
    if (commissionSearchQuery.trim()) {
      const q = commissionSearchQuery.toLowerCase();
      const matchName = b.name.toLowerCase().includes(q);
      const matchCat = b.category.toLowerCase().includes(q);
      if (!matchName && !matchCat) return false;
    }

    if (commissionPricingFilter === 'zero_default') {
      const isZero =
        (b.monthlySubscriptionFee ?? 0) === 0 &&
        (b.commissionFixed ?? 0) === 0 &&
        (b.commissionFixedPerItem ?? 0) === 0 &&
        (b.commissionPercentage ?? 0) === 0 &&
        (b.commissionPercentagePerItem ?? 0) === 0;
      if (!isZero) return false;
    } else if (commissionPricingFilter === 'admin_configured') {
      const isZero =
        (b.monthlySubscriptionFee ?? 0) === 0 &&
        (b.commissionFixed ?? 0) === 0 &&
        (b.commissionFixedPerItem ?? 0) === 0 &&
        (b.commissionPercentage ?? 0) === 0 &&
        (b.commissionPercentagePerItem ?? 0) === 0;
      if (isZero && !b.adminConfiguredPricing) return false;
    }

    if (commissionGroupFilter !== 'all' && b.functionalGroupId !== commissionGroupFilter) {
      return false;
    }

    if (commissionGovFilter !== 'all' && b.governorate !== commissionGovFilter) {
      return false;
    }

    return true;
  });

  return (
    <div className="space-y-6" data-testid="admin-commission-rules-screen">
      {commissionToastMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs p-3.5 rounded-2xl flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2 font-black">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{commissionToastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setCommissionToastMsg(null)}
            className="text-xs text-slate-400 hover:text-slate-700 font-bold cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Hero Rule Explanation & Financial Blueprint Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-7 shadow-xl border border-indigo-500/30 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 bg-amber-400/20 text-amber-300 text-xs font-black px-3 py-1 rounded-full border border-amber-400/30">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>السياسة المالية وقواعد المنصة الرسمية</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              شاشة إعداد قواعد العمولة والاشتراكات (الافتراضي صفر للجميع)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
              الافتراضي الصارم المتبع لجميع الأنشطة الجديدة هو <strong className="text-emerald-400">"صفر 0" للعمولات وصفر 0 للاشتراكات</strong>. تتيح هذه الشاشة للمسؤول تعديل وتطبيق القواعد المالية لكل نشاط على حدة أو تطبيقها دفعة واحدة على أنشطة متعددة محددة أو على جميع أنشطة المنصة.
            </p>
          </div>

          {/* Top Quick Actions */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              data-testid="bulk-configure-selected-btn"
              onClick={() => {
                if (selectedBizIdsForBulk.length === 0) {
                  alert('يرجى تحديد نشاط واحد على الأقل من الجدول أدناه لتطبيق التعديل الجماعي عليه.');
                  return;
                }
                setIsBulkCommissionModalOpen(true);
              }}
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-1.5"
            >
              <Coins className="w-4 h-4" />
              <span>تعديل جماعي للأنشطة المحددة ({selectedBizIdsForBulk.length})</span>
            </button>

            <button
              type="button"
              data-testid="bulk-reset-all-zero-btn"
              onClick={handleResetAllToZero}
              className="bg-rose-600 hover:bg-rose-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>تصفير الجميع للوضع الافتراضي (كله صفر 0)</span>
            </button>
          </div>
        </div>

        {/* 4 Commission Modes Legend Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-1">
            <span className="text-[10px] text-amber-400 font-bold block">1. الوضع الافتراضي العام:</span>
            <span className="text-xs font-black text-emerald-400 block">كله صفر (0 ج.م و 0%)</span>
            <p className="text-[11px] text-slate-300 leading-tight">
              لا توجد أي عمولات أو اشتراكات حتى يقوم المسؤول بتعيينها يدوياً.
            </p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-1">
            <span className="text-[10px] text-amber-400 font-bold block">2. رقم ثابت على الأوردر / القطعة:</span>
            <span className="text-xs font-black text-sky-400 block">Fixed Per Order / Item</span>
            <p className="text-[11px] text-slate-300 leading-tight">
              مبلغ مقطوع بالجنيه يخصم من محفظة التاجر على كل طلب كامل أو لكل قطعة مباعة.
            </p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-1">
            <span className="text-[10px] text-amber-400 font-bold block">3. نسبة مئوية على الأوردر / القطعة:</span>
            <span className="text-xs font-black text-indigo-300 block">Percentage Per Order / Item</span>
            <p className="text-[11px] text-slate-300 leading-tight">
              نسبة مئوية تحتسب من قيمة الطلب أو قيمة الصنف وتخصم تلقائياً عند إصدار الفاتورة.
            </p>
          </div>

          <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-1">
            <span className="text-[10px] text-amber-400 font-bold block">4. باقة / اشتراك شهري محدد:</span>
            <span className="text-xs font-black text-purple-300 block">Monthly Subscription Fee</span>
            <p className="text-[11px] text-slate-300 leading-tight">
              قيمة اشتراك شهري بالجنيه تُحدد من الإدارة لكل نشاط وفق الباقة المعتمدة.
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            placeholder="بحث باسم النشاط أو التصنيف..."
            value={commissionSearchQuery}
            onChange={(e) => setCommissionSearchQuery(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-bold w-56 focus:outline-hidden focus:border-amber-500"
          />

          <select
            aria-label="تصفية حسب حالة التسعير"
            value={commissionPricingFilter}
            onChange={(e) => setCommissionPricingFilter(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-bold cursor-pointer"
          >
            <option value="all">كافة حالات التسعير</option>
            <option value="zero_default">الوضع الافتراضي فقط (كله صفر 0)</option>
            <option value="admin_configured">المحددة من الإدارة فقط</option>
          </select>

          <select
            aria-label="تصفية حسب القطاع"
            value={commissionGroupFilter}
            onChange={(e) => setCommissionGroupFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-bold cursor-pointer"
          >
            <option value="all">كافة القطاعات الـ 15</option>
            {functionalGroups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب المحافظة"
            value={commissionGovFilter}
            onChange={(e) => setCommissionGovFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 font-bold cursor-pointer"
          >
            <option value="all">كافة المحافظات</option>
            {Array.from(new Set(businesses.map((b) => b.governorate).filter(Boolean))).map((gov) => (
              <option key={gov} value={gov}>
                محافظة {gov}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 font-bold">
          <span>
            المحدد: <strong className="text-amber-600">{selectedBizIdsForBulk.length}</strong> من أصل {businesses.length} نشاط
          </span>
          <button
            type="button"
            onClick={() => {
              if (selectedBizIdsForBulk.length === businesses.length) {
                setSelectedBizIdsForBulk([]);
              } else {
                setSelectedBizIdsForBulk(businesses.map((b) => b.id));
              }
            }}
            className="text-amber-700 hover:text-amber-900 underline cursor-pointer"
          >
            {selectedBizIdsForBulk.length === businesses.length ? 'إلغاء تحديد الكل' : 'تحديد جميع الأنشطة'}
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-black">
              <tr>
                <th className="p-3.5 text-center w-12">
                  <input
                    type="checkbox"
                    aria-label="تحديد جميع الأنشطة المعروضة"
                    checked={
                      selectedBizIdsForBulk.length > 0 &&
                      filteredBusinesses.every((b) => selectedBizIdsForBulk.includes(b.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        const newIds = Array.from(
                          new Set([...selectedBizIdsForBulk, ...filteredBusinesses.map((b) => b.id)])
                        );
                        setSelectedBizIdsForBulk(newIds);
                      } else {
                        setSelectedBizIdsForBulk(
                          selectedBizIdsForBulk.filter((id) => !filteredBusinesses.some((b) => b.id === id))
                        );
                      }
                    }}
                    className="rounded-md border-slate-300 text-amber-600 cursor-pointer w-4 h-4"
                  />
                </th>
                <th className="p-3.5">النشاط التجاري والموقع</th>
                <th className="p-3.5">القطاع والتصنيف</th>
                <th className="p-3.5">حالة التسعير الحالية</th>
                <th className="p-3.5">الاشتراك الشهري</th>
                <th className="p-3.5">نظام العمولة المعتمد</th>
                <th className="p-3.5">القيمة المطبقة</th>
                <th className="p-3.5 text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBusinesses.map((biz) => {
                const isSelected = selectedBizIdsForBulk.includes(biz.id);
                const isZero =
                  (biz.monthlySubscriptionFee ?? 0) === 0 &&
                  (biz.commissionFixed ?? 0) === 0 &&
                  (biz.commissionFixedPerItem ?? 0) === 0 &&
                  (biz.commissionPercentage ?? 0) === 0 &&
                  (biz.commissionPercentagePerItem ?? 0) === 0;

                return (
                  <tr
                    key={biz.id}
                    className={`hover:bg-amber-50/40 transition-colors ${
                      isSelected ? 'bg-amber-50/70 font-semibold' : ''
                    }`}
                  >
                    <td className="p-3.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={`تحديد ${biz.name}`}
                        checked={isSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedBizIdsForBulk([...selectedBizIdsForBulk, biz.id]);
                          } else {
                            setSelectedBizIdsForBulk(selectedBizIdsForBulk.filter((id) => id !== biz.id));
                          }
                        }}
                        className="rounded-md border-slate-300 text-amber-600 cursor-pointer w-4 h-4"
                      />
                    </td>
                    <td className="p-3.5">
                      <div className="font-black text-slate-900">{biz.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {biz.governorate} • {biz.markaz}
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className="text-[11px] font-bold text-slate-700">{biz.category}</span>
                    </td>
                    <td className="p-3.5">
                      {isZero ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                          الافتراضي (كله صفر 0)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-indigo-100 text-indigo-900 text-[10px] font-black px-2 py-0.5 rounded-full">
                          مخصص من الإدارة
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 font-bold text-slate-800">
                      {biz.monthlySubscriptionFee ?? 0} ج.م / شهر
                    </td>
                    <td className="p-3.5 text-[11px] text-slate-600">
                      {biz.commissionType === 'subscription_only' && 'باقة اشتراك فقط'}
                      {biz.commissionType === 'fixed_per_order' && 'مبلغ ثابت لكل طلب'}
                      {biz.commissionType === 'fixed_per_item' && 'مبلغ ثابت لكل قطعة'}
                      {biz.commissionType === 'percentage_per_order' && 'نسبة مئوية من الطلب'}
                      {biz.commissionType === 'percentage_per_item' && 'نسبة مئوية من القطعة'}
                    </td>
                    <td className="p-3.5 font-black text-slate-900">
                      {biz.commissionType === 'subscription_only' && '0 عمولة (صافي)'}
                      {biz.commissionType === 'fixed_per_order' && `${biz.commissionFixed || biz.commissionPerOrder || 0} ج.م`}
                      {biz.commissionType === 'fixed_per_item' && `${biz.commissionFixedPerItem || 0} ج.م / قطعة`}
                      {biz.commissionType === 'percentage_per_order' && `${biz.commissionPercentage || 0}%`}
                      {biz.commissionType === 'percentage_per_item' && `${biz.commissionPercentagePerItem || 0}%`}
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => openSingleEdit(biz)}
                        className="bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-[11px] px-3 py-1.5 rounded-lg transition-all cursor-pointer inline-flex items-center gap-1"
                      >
                        <Edit className="w-3 h-3" />
                        <span>تعديل</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Single Business Edit Modal */}
      {editingCommissionBiz && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-base text-slate-900">
                  تعديل قواعد العمولة والاشتراك: {editingCommissionBiz.name}
                </h3>
                <p className="text-xs text-slate-500">{editingCommissionBiz.category}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCommissionBiz(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSingleCommission} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">
                  نوع ونظام العمولة المعتمد:
                </label>
                <select
                  value={editBusinessCommissionType}
                  onChange={(e) => setEditBusinessCommissionType(e.target.value as BusinessCommissionType)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                >
                  <option value="subscription_only">1. اشتراك شهري فقط (0% عمولة على المبيعات)</option>
                  <option value="fixed_per_order">2. مبلغ ثابت بالجنيه على كل طلب كامل (Fixed Per Order)</option>
                  <option value="fixed_per_item">3. مبلغ ثابت بالجنيه على كل قطعة مباعة (Fixed Per Item)</option>
                  <option value="percentage_per_order">4. نسبة مئوية % من إجمالي الطلب (Percentage Per Order)</option>
                  <option value="percentage_per_item">5. نسبة مئوية % من سعر كل قطعة مباعة (Percentage Per Item)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    الاشتراك الشهري (ج.م):
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={editMonthlySubFee}
                    onChange={(e) => setEditMonthlySubFee(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                  />
                  <span className="text-[10px] text-slate-400">0 تعني مجاني بدون اشتراك</span>
                </div>

                {editBusinessCommissionType === 'fixed_per_order' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      مبلغ العمولة الثابت (ج.م):
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={editCommissionFixed}
                      onChange={(e) => setEditCommissionFixed(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}

                {editBusinessCommissionType === 'fixed_per_item' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      مبلغ العمولة لكل قطعة (ج.م):
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={editCommissionFixedPerItem}
                      onChange={(e) => setEditCommissionFixedPerItem(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}

                {editBusinessCommissionType === 'percentage_per_order' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      النسبة المئوية من الطلب (%):
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={editCommissionPercentage}
                      onChange={(e) => setEditCommissionPercentage(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}

                {editBusinessCommissionType === 'percentage_per_item' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      النسبة المئوية لكل قطعة (%):
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={editCommissionPercentagePerItem}
                      onChange={(e) => setEditCommissionPercentagePerItem(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCommissionBiz(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-md cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Edit Modal */}
      {isBulkCommissionModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-base text-slate-900">
                  تعديل جماعي لقواعد العمولات ({selectedBizIdsForBulk.length} نشاط)
                </h3>
                <p className="text-xs text-slate-500">
                  سيتم تطبيق القواعد التالية على جميع الأنشطة المحددة دفعة واحدة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkCommissionModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyBulkCommission} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1.5">
                  نوع ونظام العمولة المعتمد:
                </label>
                <select
                  value={bulkBusinessCommissionType}
                  onChange={(e) => setBulkBusinessCommissionType(e.target.value as BusinessCommissionType)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                >
                  <option value="subscription_only">1. اشتراك شهري فقط (0% عمولة على المبيعات)</option>
                  <option value="fixed_per_order">2. مبلغ ثابت بالجنيه على كل طلب كامل (Fixed Per Order)</option>
                  <option value="fixed_per_item">3. مبلغ ثابت بالجنيه على كل قطعة مباعة (Fixed Per Item)</option>
                  <option value="percentage_per_order">4. نسبة مئوية % من إجمالي الطلب (Percentage Per Order)</option>
                  <option value="percentage_per_item">5. نسبة مئوية % من سعر كل قطعة مباعة (Percentage Per Item)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    الاشتراك الشهري (ج.م):
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={bulkMonthlySubFee}
                    onChange={(e) => setBulkMonthlySubFee(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                  />
                </div>

                {bulkBusinessCommissionType === 'fixed_per_order' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      مبلغ العمولة الثابت (ج.م):
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={bulkCommissionFixed}
                      onChange={(e) => setBulkCommissionFixed(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}

                {bulkBusinessCommissionType === 'fixed_per_item' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      مبلغ العمولة لكل قطعة (ج.م):
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={bulkCommissionFixedPerItem}
                      onChange={(e) => setBulkCommissionFixedPerItem(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}

                {bulkBusinessCommissionType === 'percentage_per_order' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      النسبة المئوية من الطلب (%):
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={bulkCommissionPercentage}
                      onChange={(e) => setBulkCommissionPercentage(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}

                {bulkBusinessCommissionType === 'percentage_per_item' && (
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      النسبة المئوية لكل قطعة (%):
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={bulkCommissionPercentagePerItem}
                      onChange={(e) => setBulkCommissionPercentagePerItem(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-bold"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsBulkCommissionModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs px-5 py-2.5 rounded-xl shadow-md cursor-pointer"
                >
                  تطبيق على ({selectedBizIdsForBulk.length}) نشاط الآن
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
