import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Business, SubscriptionPlanTier } from '../../types';
import {
  Bell,
  Sparkles,
  Target,
  Send,
  MessageCircle,
  Crown,
  Zap,
  TrendingUp,
  CheckCircle2,
  Filter,
  Flame,
  Award,
  DollarSign,
  Phone,
  Building,
  ChevronLeft,
  X,
  RefreshCw,
} from 'lucide-react';
import { resolveBusinessLogo, formatPrice } from '../../utils/rules';

interface Props {
  onClose?: () => void;
}

export interface TargetLeadCandidate {
  business: Business;
  leadScore: number; // 0-100
  tierRecommendation: 'regular' | 'advanced';
  reason: string;
  expectedRevenueEgp: number;
  badgeTag: 'hot' | 'warm' | 'vip' | 'renewal';
  customPitch: string;
}

export const AdminTargetLeadsNotifier: React.FC<Props> = ({ onClose }) => {
  const { businesses, adminSettings, updateBusiness, performWalletTransaction } = useApp();

  const [activeFilter, setActiveFilter] = useState<'all' | 'hot' | 'vip' | 'renewal'>('all');
  const [selectedLead, setSelectedLead] = useState<TargetLeadCandidate | null>(null);
  const [customDiscountPercent, setCustomDiscountPercent] = useState<number>(25);
  const [offerSentToast, setOfferSentToast] = useState<string>('');

  // Algorithmic Lead Scoring & Target List Suggestion Engine
  const evaluateTargetLeads = (): TargetLeadCandidate[] => {
    return businesses.map((b) => {
      let score = 50;
      let reason = 'نشاط مسجل بالدليل الفرعي';
      let rec: 'regular' | 'advanced' = 'regular';
      let tag: 'hot' | 'warm' | 'vip' | 'renewal' = 'warm';
      let expected = 500;

      // Rule 1: High views or order activity on Free tier -> Hot Lead for Pro
      if ((b.viewsCount || 0) > 200 || (b.totalOrdersCount || 0) > 10) {
        score += 35;
        reason = 'نشاط عالي الإقبال والزيارات (مرشح قوي لباقة Pro 500 ج.م)';
        tag = 'hot';
        expected = 500;
      }

      // Rule 2: Dining/Retail/Healthcare sector leader -> VIP Candidate
      if (['dining', 'healthcare', 'retail', 'real_estate'].includes(b.functionalGroupId)) {
        if (b.subscriptionTier === 'regular' || b.isVerified) {
          score += 40;
          rec = 'advanced';
          reason = 'قائد قطاع حيوي (مرشح لـ باقة الريادة VIP 1,000 ج.م/شهرياً)';
          tag = 'vip';
          expected = 1000;
        }
      }

      // Rule 3: Overdue or renewal approaching
      if (b.paymentStatus === 'overdue' || (b.overdueDaysCount && b.overdueDaysCount > 0)) {
        score += 25;
        reason = 'تنبيه تجديد اشتراك دوري (متابعة تحصيل وتحويل لسنوي)';
        tag = 'renewal';
        expected = 5000;
      }

      // Customize pitch
      const cleanPhone = b.ownerWhatsApp || b.phone || '01010171770';
      const customPitch = `مرحباً ${b.name} 👋\nإدارة MantiqatiX رصدت إقبالاً كبيراً على نشاطك في ${b.governorate}!\nنقدم لك عرض ترقية خاص بخصم ${customDiscountPercent}% لتفعيل الدفع الإلكتروني عبر Paymob ومحفظة الـ 5,000 ج.م.\nللاستفادة من العرض قبل انتهائه اليوم تواصل معنا فوراً.`;

      return {
        business: b,
        leadScore: Math.min(100, score),
        tierRecommendation: rec,
        reason,
        expectedRevenueEgp: expected,
        badgeTag: tag,
        customPitch,
      };
    }).sort((a, b) => b.leadScore - a.leadScore);
  };

  const targetLeads = evaluateTargetLeads();

  const filteredLeads = targetLeads.filter((lead) => {
    if (activeFilter === 'all') return true;
    return lead.badgeTag === activeFilter;
  });

  const totalPipelineRevenue = targetLeads.reduce((acc, l) => acc + l.expectedRevenueEgp, 0);

  const handleSendOneClickWhatsAppOffer = (lead: TargetLeadCandidate) => {
    const cleanPhone = (lead.business.ownerWhatsApp || lead.business.phone || '01010171770').replace(/[^\d]/g, '');
    const promoCode = `PROMO${customDiscountPercent}`;
    
    let text = `🔥 *عرض خاص حصري من إدارة منصة MantiqatiX*\n`;
    text += `━━━━━━━━━━━━━━━━━━━━\n`;
    text += `إلى إدارة: *${lead.business.name}* (${lead.business.category} - ${lead.business.governorate})\n\n`;
    text += `لوحظ إقبال ورواج عالي على كتالوج نشاطك عبر دليل المنصة! 🚀\n`;
    text += `💡 *سبب الاستهداف:* ${lead.reason}\n\n`;
    text += `🎁 *العرض الترويجي المخصص لنشاطك:* الخصم الفوري بنسبة *${customDiscountPercent}%* على ترقية ${lead.tierRecommendation === 'advanced' ? 'الباقة المتقدمة VIP' : 'باقة التشغيل الذكي Pro'}.\n`;
    text += `🎟️ كود الخصم المعتمد: *${promoCode}*\n`;
    text += `💳 يشمل: تفعيل Paymob، أجهزة الـ POS، شاشة المطبخ، وتطبيق الموبايل.\n\n`;
    text += `📲 لتأكيد الترقية والاستفادة من العرض اليوم:\n`;
    text += `${window.location.origin}/?store=${encodeURIComponent(lead.business.id)}\n\n`;
    text += `مع تحيات، إدارة المبيعات والنمو MantiqatiX`;

    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');

    setOfferSentToast(`تم إرسال العرض المخصص لنشاط (${lead.business.name}) عبر الواتساب بنجاح! 🎉`);
    setTimeout(() => setOfferSentToast(''), 4000);
  };

  return (
    <div className="w-full bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden font-sans" dir="rtl">
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-rose-900 via-slate-900 to-indigo-950 p-5 sm:p-6 border-b border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 font-black flex items-center justify-center text-xl shadow-lg border border-rose-500/30 shrink-0">
            <Bell className="w-6 h-6 animate-bounce" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-white">نظام تنبيهات واستهداف الشركات الذكي (Admin Lead Targeting)</h2>
              <span className="bg-rose-500 text-white text-xs font-black px-3 py-0.5 rounded-full shadow-xs">
                مباشر • 100k Target System
              </span>
            </div>
            <p className="text-xs text-slate-400 font-bold mt-0.5">
              ترشيح تلقائي لأكثر الأنشطة جاهزية للتحويل المالي وإرسال عروض مخصصة بنقرة واحدة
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

      {offerSentToast && (
        <div className="bg-emerald-500 text-slate-950 font-black text-xs p-3 text-center animate-pulse">
          {offerSentToast}
        </div>
      )}

      {/* Pipeline KPI Cards */}
      <div className="p-4 sm:p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400 font-bold block">إجمالي الشركات المرشحة بالدليل:</span>
            <span className="text-2xl font-black text-white font-mono">{targetLeads.length} نشاط</span>
            <span className="text-[10px] text-emerald-400 block">جاهزة للاستهداف الفوري</span>
          </div>

          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400 font-bold block">القيمة المتوقعة لخط الفرص (Pipeline):</span>
            <span className="text-2xl font-black text-amber-400 font-mono">
              {totalPipelineRevenue.toLocaleString('ar-EG')} ج.م
            </span>
            <span className="text-[10px] text-amber-300 block">تغطي مستهدف الـ 100 ألف ج.م</span>
          </div>

          <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400 font-bold block">خصم العرض المخصص:</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={10}
                max={60}
                value={customDiscountPercent}
                onChange={(e) => setCustomDiscountPercent(parseInt(e.target.value) || 25)}
                className="w-16 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-center font-mono font-bold text-emerald-400"
              />
              <span className="text-xs font-bold text-slate-300">% خصم ترويجي</span>
            </div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                activeFilter === 'all' ? 'bg-rose-600 text-white shadow-md' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              الكل ({targetLeads.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('hot')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                activeFilter === 'hot' ? 'bg-amber-500 text-slate-950 shadow-md' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              🔥 الفرص الساخنة Pro ({targetLeads.filter((l) => l.badgeTag === 'hot').length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('vip')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                activeFilter === 'vip' ? 'bg-purple-600 text-white shadow-md' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              👑 قادة القطاعات VIP ({targetLeads.filter((l) => l.badgeTag === 'vip').length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('renewal')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                activeFilter === 'renewal' ? 'bg-rose-500 text-white shadow-md' : 'bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              ⚡ تجديدات مستحقة ({targetLeads.filter((l) => l.badgeTag === 'renewal').length})
            </button>
          </div>
        </div>

        {/* Target Leads List */}
        <div className="space-y-3 max-h-[500px] overflow-y-auto no-scrollbar">
          {filteredLeads.map((lead) => (
            <div
              key={lead.business.id}
              className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-rose-500/50 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
            >
              <div className="flex items-center gap-3">
                <img
                  src={resolveBusinessLogo(lead.business)}
                  alt={lead.business.name}
                  className="w-12 h-12 rounded-2xl object-cover border border-slate-700 bg-white shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-black text-sm text-white">{lead.business.name}</h4>
                    <span
                      className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                        lead.badgeTag === 'hot'
                          ? 'bg-amber-400 text-slate-950'
                          : lead.badgeTag === 'vip'
                          ? 'bg-purple-500 text-white'
                          : lead.badgeTag === 'renewal'
                          ? 'bg-rose-500 text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {lead.badgeTag === 'hot'
                        ? 'فرصة ساخنة 🔥'
                        : lead.badgeTag === 'vip'
                        ? 'مرشح VIP 👑'
                        : lead.badgeTag === 'renewal'
                        ? 'مستحق التجديد ⚡'
                        : 'فرصة واعدة'}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                      درجة الجاهزية: {lead.leadScore}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-bold mt-1">
                    📍 {lead.business.governorate} • {lead.business.category} | <span className="text-amber-300">{lead.reason}</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-left font-mono hidden sm:block">
                  <span className="text-[10px] text-slate-500 block">العائد التقديري:</span>
                  <span className="text-sm font-black text-amber-400">{lead.expectedRevenueEgp} ج.م</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleSendOneClickWhatsAppOffer(lead)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-2.5 px-4 rounded-xl flex items-center gap-2 shadow-md cursor-pointer transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>إرسال العرض الترويجي (بنقرة واحدة) 📲</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
