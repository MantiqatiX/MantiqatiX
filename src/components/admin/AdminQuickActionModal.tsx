import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Business, BusinessCommissionType, SubscriptionPlanTier } from '../../types';
import {
  getSectorDefaultCover,
  getSectorDefaultLogo,
  resolveBusinessCover,
  resolveBusinessLogo,
} from '../../utils/rules';
import { calculateFlexibleOrderCommission } from '../../utils/liveOrderFulfillmentEngine';
import { ImageLibraryModal } from '../common/ImageLibraryModal';
import {
  X,
  Edit,
  User,
  Coins,
  Megaphone,
  Ban,
  Trash2,
  Check,
  Building2,
  Sparkles,
  Plus,
  Globe,
  Trash,
  Image as ImageIcon,
} from 'lucide-react';

interface AdminQuickActionModalProps {
  business: Business | null;
  initialAction: 'edit' | 'owner' | 'commission' | 'ad' | null;
  onClose: () => void;
}

export const AdminQuickActionModal: React.FC<AdminQuickActionModalProps> = ({
  business,
  initialAction,
  onClose,
}) => {
  const { updateBusiness, deleteBusiness, subscribers, updateSubscriber, wallets } = useApp();

  if (!business || !initialAction) return null;

  const [modalAction, setModalAction] = useState<'edit' | 'owner' | 'commission' | 'ad'>(initialAction);

  // Edit form state
  const [name, setName] = useState(business.name);
  const [category, setCategory] = useState(business.category);
  const [logoUrl, setLogoUrl] = useState(resolveBusinessLogo(business));
  const [coverUrl, setCoverUrl] = useState(resolveBusinessCover(business));
  const [imageLibTarget, setImageLibTarget] = useState<'logo' | 'cover' | null>(null);
  const [governorate, setGovernorate] = useState(business.governorate || 'القاهرة');
  const [markaz, setMarkaz] = useState(business.markaz || '');
  const [village, setVillage] = useState(business.village || '');
  const [phone, setPhone] = useState(business.phone || '');
  const [whatsapp, setWhatsapp] = useState(business.ownerWhatsApp || '');
  const [bio, setBio] = useState(business.bio || '');

  // Social / Web Links (مواقع تعرض على الإدارة للموافقة - حتى 10 لينكات)
  const [socialLinks, setSocialLinks] = useState<Array<{ name: string; url: string; status: 'pending' | 'approved' }>>(
    business.socialLinks || []
  );
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');

  // Owner state
  const [ownerSubId, setOwnerSubId] = useState(business.ownerSubscriberId || '');

  // Commission & Subscription state (Default for everyone is ALL ZERO until Admin configures it)
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionPlanTier>(
    business.subscriptionTier || 'free'
  );
  const [monthlySubFee, setMonthlySubFee] = useState<number>(
    business.monthlySubscriptionFee ?? 0
  );
  const [commissionType, setCommissionType] = useState<BusinessCommissionType>(
    business.commissionType || 'subscription_only'
  );
  const [commissionPerOrder, setCommissionPerOrder] = useState<number>(
    business.commissionPerOrder || business.commissionFixed || 0
  );
  const [commissionFixedPerItem, setCommissionFixedPerItem] = useState<number>(
    business.commissionFixedPerItem || 0
  );
  const [commissionPercentage, setCommissionPercentage] = useState<number>(
    business.commissionPercentage || 0
  );
  const [commissionPercentagePerItem, setCommissionPercentagePerItem] = useState<number>(
    business.commissionPercentagePerItem ?? business.commissionPercentage ?? 0
  );

  // Ad Boost state
  const [adTitle, setAdTitle] = useState(`إعلان مميز لـ ${business.name} - خصومات كبرى وحصرياً عبر MantiqatiX`);
  const [adDurationDays, setAdDurationDays] = useState(30);
  const [adPayer, setAdPayer] = useState<'admin' | 'subscriber'>('admin');
  const [adBuyerSubId, setAdBuyerSubId] = useState(business.ownerSubscriberId || subscribers[0]?.id || '');
  const [costPerDay] = useState(15);

  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleAddSocialLink = () => {
    if (!newSiteName.trim() || !newSiteUrl.trim()) return;
    if (socialLinks.length >= 10) {
      setErrorMsg('الحد الأقصى المسموح به هو 10 روابط فقط.');
      return;
    }
    setSocialLinks([
      ...socialLinks,
      { name: newSiteName.trim(), url: newSiteUrl.trim(), status: 'pending' },
    ]);
    setNewSiteName('');
    setNewSiteUrl('');
    setErrorMsg('');
  };

  const handleRemoveSocialLink = (index: number) => {
    setSocialLinks(socialLinks.filter((_, i) => i !== index));
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!governorate.trim() || !markaz.trim()) {
      setErrorMsg('المحافظة والمركز حقلان إجباربان.');
      return;
    }

    updateBusiness({
      ...business,
      name,
      category,
      logoUrl: resolveBusinessLogo({ logoUrl, functionalGroupId: business.functionalGroupId }),
      coverUrl: resolveBusinessCover({ coverUrl, functionalGroupId: business.functionalGroupId }),
      governorate,
      markaz,
      village,
      phone: phone.trim(),
      ownerWhatsApp: whatsapp.trim(),
      adminApprovedPhone: Boolean(phone.trim() || whatsapp.trim()),
      bio,
      socialLinks,
    });
    setSuccessMsg('تم تحديث بيانات النشاط وروابط المواقع بنجاح (مع إرسالها للمراجعة)!');
    setTimeout(() => {
      setSuccessMsg('');
      onClose();
    }, 1200);
  };

  const handleSaveOwner = (e: React.FormEvent) => {
    e.preventDefault();
    updateBusiness({
      ...business,
      ownerSubscriberId: ownerSubId || undefined,
    });
    setSuccessMsg('تم تعيين مالك النشاط بنجاح!');
    setTimeout(() => {
      setSuccessMsg('');
      onClose();
    }, 1200);
  };

  const handleResetToZeroDefault = () => {
    setSubscriptionTier('free');
    setMonthlySubFee(0);
    setCommissionType('subscription_only');
    setCommissionPerOrder(0);
    setCommissionFixedPerItem(0);
    setCommissionPercentage(0);
    setCommissionPercentagePerItem(0);
  };

  const handleSaveCommission = (e: React.FormEvent) => {
    e.preventDefault();
    const safeSubFee = Math.max(0, Number(monthlySubFee) || 0);
    const safeOrderFixed = Math.max(0, Number(commissionPerOrder) || 0);
    const safeItemFixed = Math.max(0, Number(commissionFixedPerItem) || 0);
    const safeOrderPct = Math.max(0, Number(commissionPercentage) || 0);
    const safeItemPct = Math.max(0, Number(commissionPercentagePerItem) || 0);

    const isAllZero =
      safeSubFee === 0 &&
      safeOrderFixed === 0 &&
      safeItemFixed === 0 &&
      safeOrderPct === 0 &&
      safeItemPct === 0 &&
      (commissionType === 'subscription_only' || commissionType === 'zero_all');

    updateBusiness({
      ...business,
      subscriptionTier,
      commissionType: isAllZero ? 'subscription_only' : commissionType,
      monthlySubscriptionFee: safeSubFee,
      commissionPerOrder: safeOrderFixed,
      commissionFixed: safeOrderFixed,
      commissionFixedPerItem: safeItemFixed,
      commissionPercentage: safeOrderPct,
      commissionPercentagePerItem: safeItemPct,
      adminConfiguredPricing: !isAllZero,
    });
    setSuccessMsg(
      isAllZero
        ? 'تم اعتماد الوضع الافتراضي (كله صفر: 0 عمولة و0 اشتراك) لهذا النشاط بنجاح!'
        : 'تم حفظ إعدادات العمولة والاشتراك المحددة من الإدارة (تخصم العمولة تلقائياً من محفظة صاحب العمل)!'
    );
    setTimeout(() => {
      setSuccessMsg('');
      onClose();
    }, 1200);
  };

  const handleSaveAd = (e: React.FormEvent) => {
    e.preventDefault();
    const totalCost = adDurationDays * costPerDay;

    if (adPayer === 'subscriber') {
      const sub = subscribers.find((s) => s.id === adBuyerSubId);
      if (!sub) {
        setErrorMsg('يرجى تحديد المشتري / صاحب النشاط المسدد للتكلفة.');
        return;
      }
      const currentBalance = sub.walletBalance || 0;
      if (currentBalance < totalCost) {
        setErrorMsg(`رصيد محفظة المشتري (${currentBalance} ج.م) غير كافٍ لتغطية تكلفة الإعلان (${totalCost} ج.م).`);
        return;
      }

      updateSubscriber({
        ...sub,
        walletBalance: currentBalance - totalCost,
      });
    }

    updateBusiness({
      ...business,
      isVerified: true,
      verificationStatus: 'verified',
    });

    const msg =
      adPayer === 'admin'
        ? `تم نشر الإعلان المميز مجاناً من قبل الإدارة لمدة ${adDurationDays} يوماً في واجهة المنصة!`
        : `تم نشر الإعلان المميز لمدة ${adDurationDays} يوماً وخصم مبلغ ${totalCost} ج.م بنجاح من محفظة المشتري (${
            subscribers.find((s) => s.id === adBuyerSubId)?.fullName || ''
          })!`;

    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg('');
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 text-right shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 left-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header & Quick Switch Tabs */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-md font-black">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-black text-base text-slate-900">إدارة نشاط: {business.name}</h2>
            <p className="text-xs text-slate-500">التحكم الفوري من نافذة منبثقة بدون مغادرة الصفحة.</p>
          </div>
        </div>

        {/* Action Tabs Selector */}
        <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1.5 rounded-2xl text-[11px] font-bold">
          <button
            onClick={() => setModalAction('edit')}
            className={`py-2 px-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
              modalAction === 'edit' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Edit className="w-3.5 h-3.5 text-blue-600" />
            <span>التعديل</span>
          </button>
          <button
            onClick={() => setModalAction('owner')}
            className={`py-2 px-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
              modalAction === 'owner' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5 text-amber-600" />
            <span>المالك</span>
          </button>
          <button
            onClick={() => setModalAction('commission')}
            className={`py-2 px-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
              modalAction === 'commission' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Coins className="w-3.5 h-3.5 text-emerald-600" />
            <span>العمولات والاشتراك</span>
          </button>
          <button
            onClick={() => setModalAction('ad')}
            className={`py-2 px-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1 ${
              modalAction === 'ad' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5 text-purple-600" />
            <span>إعلان</span>
          </button>
        </div>

        {successMsg && (
          <div className="p-3.5 bg-emerald-50 text-emerald-800 rounded-2xl text-xs font-black border border-emerald-200 flex items-center gap-2 animate-fadeIn">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-rose-50 text-rose-800 rounded-2xl text-xs font-black border border-rose-200 flex items-center gap-2">
            <span>{errorMsg}</span>
          </div>
        )}

        {/* TAB 1: EDIT BUSINESS DATA */}
        {modalAction === 'edit' && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            {/* Logo & Cover Selection from Default Images */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                  <span>شعار النشاط (Logo) والغلاف (Cover) الافتراضيان:</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl(getSectorDefaultLogo(business.functionalGroupId));
                    setCoverUrl(getSectorDefaultCover(business.functionalGroupId));
                  }}
                  className="text-[10px] font-black bg-amber-100 hover:bg-amber-200 text-amber-950 px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  استعادة افتراضي المجال ⭐
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-slate-200">
                  <img
                    src={resolveBusinessLogo({ logoUrl, functionalGroupId: business.functionalGroupId })}
                    alt="Logo"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-black text-slate-800">شعار النشاط (Logo)</div>
                    <button
                      type="button"
                      onClick={() => setImageLibTarget('logo')}
                      className="text-[11px] font-black text-indigo-600 hover:underline cursor-pointer"
                    >
                      اختر من الصور الافتراضية ←
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 bg-white p-2 rounded-xl border border-slate-200">
                  <img
                    src={resolveBusinessCover({ coverUrl, functionalGroupId: business.functionalGroupId })}
                    alt="Cover"
                    className="w-18 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-black text-slate-800">غلاف النشاط (Cover)</div>
                    <button
                      type="button"
                      onClick={() => setImageLibTarget('cover')}
                      className="text-[11px] font-black text-indigo-600 hover:underline cursor-pointer"
                    >
                      اختر من الأغلفة الافتراضية ←
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">اسم النشاط التجاري</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  المحافظة <span className="text-rose-500">* (إجباري)</span>
                </label>
                <input
                  type="text"
                  required
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold"
                  placeholder="مثال: الدقهلية"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  المركز / المدينة <span className="text-rose-500">* (إجباري)</span>
                </label>
                <input
                  type="text"
                  required
                  value={markaz}
                  onChange={(e) => setMarkaz(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold"
                  placeholder="مثال: المنصورة"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  القرية أو المنطقة <span className="text-slate-400 font-normal">(اختياري)</span>
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold"
                  placeholder="مثال: حي الجامعة"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">رقم الهاتف (اتصال)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-right"
                  placeholder="0502345678"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">رقم الواتساب</label>
                <input
                  type="text"
                  dir="ltr"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold text-right"
                  placeholder="201010171770"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">التصنيف</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">نبذة تعريفية مختصرة</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold"
              ></textarea>
            </div>

            {/* Social/Web Links Section (مواقع تعرض على الإدارة للموافقة - حتى 10 لينكات) */}
            <div className="p-4 bg-indigo-50/60 rounded-2xl border border-indigo-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-black text-xs text-indigo-950 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-indigo-600" />
                  <span>مواقع وروابط إضافية تعرض على الإدارة للموافقة (حتى 10 لينكات):</span>
                </span>
                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-md">
                  {socialLinks.length} / 10
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  placeholder="اسم الموقع (مثل: facebook)"
                  value={newSiteName}
                  onChange={(e) => setNewSiteName(e.target.value)}
                  className="sm:col-span-2 bg-white border border-indigo-200 rounded-xl p-2.5 text-xs font-bold"
                />
                <input
                  type="text"
                  dir="ltr"
                  placeholder="لينك الموقع (www.facebook.com)"
                  value={newSiteUrl}
                  onChange={(e) => setNewSiteUrl(e.target.value)}
                  className="sm:col-span-2 bg-white border border-indigo-200 rounded-xl p-2.5 text-xs font-bold text-right"
                />
                <button
                  type="button"
                  onClick={handleAddSocialLink}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة</span>
                </button>
              </div>

              {socialLinks.length > 0 && (
                <div className="space-y-1.5 pt-2 max-h-36 overflow-y-auto">
                  {socialLinks.map((link, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-indigo-100 text-xs shadow-xs">
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-black text-indigo-900">{link.name}:</span>
                        <span dir="ltr" className="text-slate-600 truncate">{link.url}</span>
                        <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md font-bold">
                          {link.status === 'approved' ? 'معتمد' : 'قيد موافقة الإدارة'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSocialLink(idx)}
                        className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-3 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>حفظ التعديلات وتقديم الروابط للمراجعة</span>
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: ASSIGN OWNER */}
        {modalAction === 'owner' && (
          <form onSubmit={handleSaveOwner} className="space-y-4">
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-3">
              <label className="block text-xs font-black text-amber-950 flex items-center gap-1.5">
                <User className="w-4 h-4 text-amber-700" />
                <span>تعيين مالك النشاط (مشترك مسجل - إدارة فقط):</span>
              </label>
              <select
                value={ownerSubId}
                onChange={(e) => setOwnerSubId(e.target.value)}
                className="w-full bg-white border border-amber-300 rounded-xl p-3 text-xs font-bold text-slate-900 cursor-pointer"
              >
                <option value="">-- بدون مالك مسند حالياً --</option>
                {subscribers.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.fullName} ({sub.email} - {sub.phone})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-amber-800">
                عند ربط النشاط بمشترك، يستطيع المشترك إدارة منتجاته وموظفيه من لوحة تحكمه.
              </p>
            </div>
            <button
              type="submit"
              className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs py-3 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>تثبيت المالك المعين</span>
            </button>
          </form>
        )}

        {/* TAB 3: FLEXIBLE COMMISSION & SUBSCRIPTION SYSTEM (ADMIN CONFIGURED) */}
        {modalAction === 'commission' && (() => {
          const sampleItems = [
            { quantity: 2, unitPrice: 150, total: 300 },
            { quantity: 1, unitPrice: 200, total: 200 },
          ];
          const samplePreview = calculateFlexibleOrderCommission(
            {
              commissionType,
              commissionPerOrder,
              commissionFixed: commissionPerOrder,
              commissionFixedPerItem,
              commissionPercentage,
              commissionPercentagePerItem,
              adminConfiguredPricing: true,
            },
            sampleItems,
            500
          );
          const bizWallet = wallets.find(
            (w) => (w.ownerType === 'business' && w.ownerId === business.id) || w.id === `wallet_biz_${business.id}`
          );
          const currentWalletBalance = bizWallet?.availableBalance ?? 1200;

          return (
            <form onSubmit={handleSaveCommission} className="space-y-4">
              <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-200 space-y-3.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-indigo-700" />
                    <span>نظام احتساب العمولة والاشتراك (تحدد من الإدارة):</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleResetToZeroDefault}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black px-3 py-1 rounded-full cursor-pointer shadow-xs transition-all"
                  >
                    إعادة للوضع الافتراضي (كله صفر 0)
                  </button>
                </div>

                <div className="p-2.5 bg-white/90 rounded-xl border border-indigo-100 text-[11px] font-bold text-slate-700">
                  📌 <span className="font-black text-indigo-950">القاعدة المعتمدة:</span> المتبع مع أي أحد يكون{' '}
                  <span className="text-emerald-700 font-black">كله صفر (0 عمولة و0 اشتراك)</span>، ويتم تحديد العمولات أو الاشتراكات من الإدارة فقط، وتُخصم العمولة تلقائياً من محفظة صاحب العمل عند كل أوردر.
                </div>

                {/* Commission Mode Selector */}
                <div>
                  <label className="block text-[11px] font-black text-slate-800 mb-1.5">
                    طريقة احتساب العمولة على الطلبات (تخصم من محفظة صاحب العمل):
                  </label>
                  <select
                    value={commissionType}
                    onChange={(e) => {
                      const nextMode = e.target.value as BusinessCommissionType;
                      setCommissionType(nextMode);
                      if (nextMode === 'subscription_only' || nextMode === 'zero_all') {
                        setCommissionPerOrder(0);
                        setCommissionFixedPerItem(0);
                        setCommissionPercentage(0);
                        setCommissionPercentagePerItem(0);
                      }
                    }}
                    className="w-full bg-white border border-indigo-300 rounded-xl p-2.5 text-xs font-black text-slate-900 cursor-pointer"
                  >
                    <option value="subscription_only">
                      0. بدون عمولة على الطلبات (0 ج.م — الوضع الافتراضي الصفري)
                    </option>
                    <option value="fixed_per_order">
                      1. رقم ثابت على الأوردر بالكامل (ج.م / أوردر)
                    </option>
                    <option value="fixed_per_item">
                      2. رقم ثابت على القطعة الواحدة (ج.م / قطعة × العدد)
                    </option>
                    <option value="percentage_per_order">
                      3. نسبة مئوية على الأوردر بالكامل (% من إجمالي الأوردر)
                    </option>
                    <option value="percentage_per_item">
                      4. نسبة مئوية على القطعة الواحدة (% على سعر كل قطعة × العدد)
                    </option>
                    <option value="all_combined">
                      5. نظام مدمج مخصص (يجمع ثابت + نسبة حسب تحديد الإدارة)
                    </option>
                  </select>
                </div>

                {/* Dynamic Commission Value Inputs */}
                {(commissionType === 'fixed_per_order' ||
                  commissionType === 'fixed' ||
                  commissionType === 'all_combined') && (
                  <div className="bg-white p-3 rounded-xl border border-indigo-200">
                    <label className="block text-[11px] font-black text-slate-800 mb-1">
                      قيمة العمولة الثابتة على الأوردر (ج.م لكل أوردر)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={commissionPerOrder}
                      onChange={(e) => setCommissionPerOrder(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-black text-slate-900"
                      placeholder="مثال: 15 ج.م على الأوردر"
                    />
                  </div>
                )}

                {(commissionType === 'fixed_per_item' || commissionType === 'all_combined') && (
                  <div className="bg-white p-3 rounded-xl border border-indigo-200">
                    <label className="block text-[11px] font-black text-slate-800 mb-1">
                      قيمة العمولة الثابتة على القطعة الواحدة (ج.م لكل قطعة)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={commissionFixedPerItem}
                      onChange={(e) => setCommissionFixedPerItem(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-black text-slate-900"
                      placeholder="مثال: 5 ج.م على كل قطعة في الأوردر"
                    />
                  </div>
                )}

                {(commissionType === 'percentage_per_order' ||
                  commissionType === 'percentage' ||
                  commissionType === 'all_combined') && (
                  <div className="bg-white p-3 rounded-xl border border-indigo-200">
                    <label className="block text-[11px] font-black text-slate-800 mb-1">
                      النسبة المئوية للعمولة على إجمالي الأوردر (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={commissionPercentage}
                      onChange={(e) => setCommissionPercentage(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-black text-slate-900"
                      placeholder="مثال: 5% من قيمة الأوردر"
                    />
                  </div>
                )}

                {(commissionType === 'percentage_per_item' || commissionType === 'all_combined') && (
                  <div className="bg-white p-3 rounded-xl border border-indigo-200">
                    <label className="block text-[11px] font-black text-slate-800 mb-1">
                      النسبة المئوية للعمولة على القطعة الواحدة (% من سعر كل قطعة)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={commissionPercentagePerItem}
                      onChange={(e) => setCommissionPercentagePerItem(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-black text-slate-900"
                      placeholder="مثال: 4% على سعر كل قطعة × عدد القطع"
                    />
                  </div>
                )}

                {/* Subscription Fee Section */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-indigo-200/70">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      مستوى الباقة (الافتراضي: مجاني 0 ج.م)
                    </label>
                    <select
                      value={subscriptionTier}
                      onChange={(e) => {
                        const val = e.target.value as SubscriptionPlanTier;
                        setSubscriptionTier(val);
                        if (val === 'free') setMonthlySubFee(0);
                      }}
                      className="w-full bg-white border border-indigo-200 rounded-xl p-2.5 text-xs font-bold text-slate-900 cursor-pointer"
                    >
                      <option value="free">الوضع الافتراضي المجاني (0 ج.م)</option>
                      <option value="starter">الباقة الاقتصادية Starter</option>
                      <option value="regular">باقة التشغيل Pro</option>
                      <option value="advanced">الباقة المتقدمة VIP</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      قيمة الاشتراك الشهري المحدد من الإدارة (ج.م)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={monthlySubFee}
                      onChange={(e) => setMonthlySubFee(Number(e.target.value))}
                      className="w-full bg-white border border-indigo-200 rounded-xl p-2.5 text-xs font-bold text-slate-900"
                    />
                  </div>
                </div>

                {/* Live Wallet Deduction Preview Box */}
                <div className="p-3 bg-slate-900 text-white rounded-2xl space-y-2 text-[11px]">
                  <div className="flex items-center justify-between border-b border-slate-700 pb-1.5">
                    <span className="font-black text-amber-400">
                      ⚡ معاينة احتساب العمولة والخصم من محفظة التاجر:
                    </span>
                    <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded-md text-slate-300">
                      مثال أوردر: 3 قطع إجمالي 500 ج.م
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-slate-800/90 p-2 rounded-xl">
                      <div className="text-[10px] text-slate-400">العمولة المحتسبة</div>
                      <div className="font-black text-amber-400 text-sm">
                        {samplePreview.totalCommissionEgp} ج.م
                      </div>
                    </div>
                    <div className="bg-slate-800/90 p-2 rounded-xl">
                      <div className="text-[10px] text-slate-400">رصيد محفظة التاجر</div>
                      <div className="font-black text-emerald-400 text-sm">
                        {currentWalletBalance} ج.م
                      </div>
                    </div>
                    <div className="bg-slate-800/90 p-2 rounded-xl">
                      <div className="text-[10px] text-slate-400">المحفظة بعد الخصم</div>
                      <div className="font-black text-sky-300 text-sm">
                        {Math.max(0, Number((currentWalletBalance - samplePreview.totalCommissionEgp).toFixed(2)))} ج.م
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-300 font-bold">
                    القاعدة المطبقة: {samplePreview.formulaLabelAr} | الاشتراك الشهري: {monthlySubFee || 0} ج.م
                  </div>
                </div>
              </div>
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs py-3 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>حفظ واعتماد العمولة والاشتراك من الإدارة</span>
              </button>
            </form>
          );
        })()}

        {/* TAB 4: PROMOTIONAL AD BOOST */}
        {modalAction === 'ad' && (
          <form onSubmit={handleSaveAd} className="space-y-4">
            <div className="p-4 bg-purple-50 rounded-2xl border border-purple-200 space-y-3">
              <label className="block text-xs font-black text-purple-950 flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-purple-700" />
                <span>وضع إعلان مميز في واجهة المنصة:</span>
              </label>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">عنوان الإعلان ومحتواه</label>
                <input
                  type="text"
                  value={adTitle}
                  onChange={(e) => setAdTitle(e.target.value)}
                  className="w-full bg-white border border-purple-200 rounded-xl p-3 text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">مدة العرض (بالأيام)</label>
                  <select
                    value={adDurationDays}
                    onChange={(e) => setAdDurationDays(Number(e.target.value))}
                    className="w-full bg-white border border-purple-200 rounded-xl p-2.5 text-xs font-bold cursor-pointer"
                  >
                    <option value={7}>7 أيام (أسبوع مميز - {7 * costPerDay} ج.م)</option>
                    <option value={15}>15 يوم (نصف شهر - {15 * costPerDay} ج.م)</option>
                    <option value={30}>30 يوم (شهر كامل - {30 * costPerDay} ج.م)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">الجهة المسددة للتكلفة</label>
                  <select
                    value={adPayer}
                    onChange={(e: any) => setAdPayer(e.target.value)}
                    className="w-full bg-white border border-purple-200 rounded-xl p-2.5 text-xs font-bold cursor-pointer"
                  >
                    <option value="admin">الإدارة (مجاناً تماماً)</option>
                    <option value="subscriber">مشتري / صاحب النشاط (خصم من محفظته)</option>
                  </select>
                </div>
              </div>

              {adPayer === 'subscriber' && (
                <div className="space-y-2 pt-1 border-t border-purple-200/60">
                  <label className="block text-[11px] font-bold text-slate-700">اختر المشتري / صاحب النشاط المسدد:</label>
                  <select
                    value={adBuyerSubId}
                    onChange={(e) => setAdBuyerSubId(e.target.value)}
                    className="w-full bg-white border border-purple-200 rounded-xl p-2.5 text-xs font-bold cursor-pointer"
                  >
                    {subscribers.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.fullName} (رصيد المحفظة: {sub.walletBalance || 0} ج.م)
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-purple-900 font-bold">
                    التكلفة الإجمالية: {adDurationDays * costPerDay} ج.م ({costPerDay} ج.م / يوم) ستخصم مباشرة من محفظة المشتري المختار.
                  </p>
                </div>
              )}
            </div>
            <button
              type="submit"
              className="w-full bg-purple-600 hover:bg-purple-700 text-white font-black text-xs py-3 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>نشر الإعلان المميز فوراً</span>
            </button>
          </form>
        )}
      </div>

      <ImageLibraryModal
        isOpen={Boolean(imageLibTarget)}
        onClose={() => setImageLibTarget(null)}
        defaultSectorId={business.functionalGroupId}
        defaultAssetType={imageLibTarget === 'logo' ? 'logo' : 'cover'}
        onSelectImage={(url) => {
          if (imageLibTarget === 'logo') setLogoUrl(url);
          if (imageLibTarget === 'cover') setCoverUrl(url);
          setImageLibTarget(null);
        }}
      />
    </div>
  );
};
