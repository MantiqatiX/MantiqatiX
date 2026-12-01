import React, { useState } from 'react';
import { MantyGoServiceRequest } from '../../utils/mantygoBiddingEngine';
import {
  Zap,
  Send,
  ArrowLeftRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  MessageCircle,
  Star,
  Users,
  Building2,
  Lock,
  ChevronRight,
  Play,
} from 'lucide-react';

export interface MantyGoWorkflowStep {
  stepNumber: number;
  titleAr: string;
  subtitleAr: string;
  actorLabel: string;
  badgeColor: string;
  icon: React.ReactNode;
  descriptionAr: string;
  technicalRuleAr: string;
  deliverablesAr: string[];
}

export interface MantyGoProgressionWorkflowProps {
  activeRequest?: MantyGoServiceRequest | null;
  onRequestSelect?: (reqId: string) => void;
  onSimulateCounterOffer?: () => void;
  onSimulateAccept?: () => void;
}

export const MantyGoProgressionWorkflow: React.FC<MantyGoProgressionWorkflowProps> = ({
  activeRequest,
  onSimulateCounterOffer,
  onSimulateAccept,
}) => {
  const [selectedStepIndex, setSelectedStepIndex] = useState<number>(0);

  const workflowSteps: MantyGoWorkflowStep[] = [
    {
      stepNumber: 1,
      titleAr: 'صياغة الطلب وتحديد السعر المقترح',
      subtitleAr: 'Customer Proposed Offer Launch',
      actorLabel: 'العميل / المشتري',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      icon: <Send className="w-5 h-5 text-emerald-400" />,
      descriptionAr:
        'يقوم العميل باختيار إحدى القنوات الـ 16 (مشاوير، صيانة، أطباء، أغذية، تجارة، مقاولات...)، وتحديد التفاصيل والموقع والسعر الافتراضي بالجنيه المصري.',
      technicalRuleAr:
        'يتم حساب السعر العادل التقديري تلقائياً بالذكاء الاصطناعي (Fair Market Price) وتوجيه الطلب بنظام الحد الأدنى والأقصى المرن.',
      deliverablesAr: [
        'إنشاء كائن طلب ممرر عبر API `/api/mantygo`',
        'تحديد درجة الاستعجال (فوري / اليوم / موعد مجدول)',
        'حفظ العنوان ونقطة الانطلاق/الوصول بنظام الجغرافيا المزدوجة',
      ],
    },
    {
      stepNumber: 2,
      titleAr: 'التوجيه الذكي للأنشطة الموثقة بالباقات',
      subtitleAr: 'Verified Provider Smart Dispatch',
      actorLabel: 'محرك المنصة + الأنشطة الموثقة',
      badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
      icon: <Users className="w-5 h-5 text-indigo-400" />,
      descriptionAr:
        'يتم توجيه الطلب فورياً للأنشطة التجارية والمهنية الموثقة التي تمتلك باقة مفعلة (مستوى 2 أو VIP مستوى 3) وفي نفس القطاع والمحافظة.',
      technicalRuleAr:
        'إعطاء أولوية ظهور للعروض المقدمة من باقة المستوى 3 (VIP الذهبية) وحجب الأنشطة المجمدة أو غير الموثقة تلقائياً.',
      deliverablesAr: [
        'ترشيح الأنشطة المؤهلة بناءً على `evaluateProviderBiddingEligibility`',
        'إرسال إشعارات فورية لمزودي الخدمة في النطاق الجغرافي',
        'إمكانية تقديم عرض سعر مطابق أو تعديلي فورياً',
      ],
    },
    {
      stepNumber: 3,
      titleAr: 'غرفة التفاوض والتقارب السعري اللحظي',
      subtitleAr: 'Real-time Counter Bidding Room',
      actorLabel: 'العميل ↔ مقدم الخدمة الموثق',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      icon: <ArrowLeftRight className="w-5 h-5 text-amber-400" />,
      descriptionAr:
        'تنعقد جلسة تفاوض حية ومباشرة في غرفة المزايدة؛ يقدم النشاط عرض أتعابه مع المميزات وتوقيت الوصول، ويمكن للعميل تقديم سعر مضاد.',
      technicalRuleAr:
        'خوارزمية التقارب السعري الذكي: إذا كان العرض المضاد للعميل في حدود 15% من عرض المورد، يوافق النظام أو يلتقي في المنتصف تلقائياً.',
      deliverablesAr: [
        'تسجيل التاريخ التفاوضي المكتمل في `negotiationHistory`',
        'تحديث حالة العرض إلى `countered_by_user` أو `offered`',
        'عرض المميزات الإضافية (ضمان الصيانة، قطع غيار أصلية، كابتن 5 نجوم)',
      ],
    },
    {
      stepNumber: 4,
      titleAr: 'الترسية وتأكيد الاتفاق وإرسال الواتساب',
      subtitleAr: 'Agreement Locking & Dispatch',
      actorLabel: 'نظام MantyGo المعتمد',
      badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
      icon: <ShieldCheck className="w-5 h-5 text-teal-400" />,
      descriptionAr:
        'عند قبول العرض المناسب، يقوم النظام بقفل الاتفاق فورياً وتوليد رابط اتصالات واتساب موثق رسمي برقم الهاتف والسعر المعتمد.',
      technicalRuleAr:
        'قفل الطلب وحجب العروض المنافسة الأخرى مع تحويل حالة بقية الموردين إلى `declined` لضمان عدم التعارض.',
      deliverablesAr: [
        'توليد رابط واتساب معتمد تلقائياً عبر `generateMantyGoAcceptedDealWhatsAppUrl`',
        'تأكيد السعر النهائي بالجنيه المصري واسم النشاط الفائز',
        'تحديث حالة الطلب إلى `accepted` مع خيار المتابعة والتنفيذ',
      ],
    },
    {
      stepNumber: 5,
      titleAr: 'إكمال التنفيذ والتقييم السري للإدارة',
      subtitleAr: 'Execution & Management Quality Audit',
      actorLabel: 'العميل + الإدارة العليا',
      badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
      icon: <Star className="w-5 h-5 text-purple-400" />,
      descriptionAr:
        'بعد تنفيذ الخدمة، يسجل العميل تقييمه وملاحظات الجودة التي تظهر حصرياً لإدارة المنصة لضمان جودة الأنشطة ومراقبة الأداء.',
      technicalRuleAr:
        'ربط تقييم العملاء بالسجل التراكمي للنشاط في محرك البحث وتحديث رصيد المحفظة والعمليات المنجزة.',
      deliverablesAr: [
        'تسجيل التقييم من 1 إلى 5 نجوم مع النص المراجع في `reviewText`',
        'إتاحة شاشة مراجعات الجودة للرقابة الإدارية المباشرة',
        'إكتمال دورة حياة الطلب رسمياً بحالة `completed`',
      ],
    },
  ];

  const currentStep = workflowSteps[selectedStepIndex] || workflowSteps[0];

  // Determine current active step in the provided activeRequest
  const activeReqStepNumber = !activeRequest
    ? 1
    : activeRequest.status === 'completed'
    ? 5
    : activeRequest.status === 'accepted' || activeRequest.status === 'in_progress'
    ? 4
    : activeRequest.bids.length > 0
    ? 3
    : 2;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 text-white space-y-6 shadow-2xl" dir="rtl">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 px-3 py-1 rounded-full text-xs font-black">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>MANTYGO FLEXIBLE PROGRESSION WORKFLOW</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            سلسلة التطوير والتواصل المرنة لخدمات وتفاوض MantyGo
          </h2>
          <p className="text-slate-400 text-xs leading-relaxed">
            مسار متكامل ومحدد من 5 مراحل يضمن المرونة الكاملة بين العميل ومقدم الخدمة الموثق وإدارة المنصة.
          </p>
        </div>

        {activeRequest && (
          <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800 shrink-0 text-xs">
            <span className="text-slate-400 font-bold block mb-1">الطلب النشط حالياً:</span>
            <div className="font-black text-emerald-400 truncate max-w-xs">{activeRequest.subService}</div>
            <div className="flex items-center gap-2 text-[11px] text-slate-300 mt-1">
              <span>المرحلة المطبقة:</span>
              <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-black">
                المرحلة {activeReqStepNumber} من 5
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 5-Step Stepper Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        {workflowSteps.map((step, idx) => {
          const isSelected = selectedStepIndex === idx;
          const isCurrentActiveReqStep = activeReqStepNumber === step.stepNumber;

          return (
            <button
              key={step.stepNumber}
              type="button"
              onClick={() => setSelectedStepIndex(idx)}
              className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between space-y-2 relative ${
                isSelected
                  ? 'bg-slate-800 border-emerald-400 text-white shadow-lg ring-2 ring-emerald-500/30'
                  : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`w-7 h-7 rounded-xl font-black text-xs flex items-center justify-center ${
                    isSelected
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {step.stepNumber}
                </span>

                {isCurrentActiveReqStep && (
                  <span className="text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-400/30 px-1.5 py-0.2 rounded-md animate-pulse">
                    الطلب النشط
                  </span>
                )}
              </div>

              <div>
                <div
                  className={`font-black text-xs leading-snug truncate ${
                    isSelected ? 'text-emerald-300' : 'text-slate-200'
                  }`}
                >
                  {step.titleAr}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">{step.subtitleAr}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Step Detailed View */}
      <div className="bg-slate-950 p-6 rounded-3xl border border-slate-800 space-y-5 animate-in fade-in duration-300">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
              {currentStep.icon}
            </div>
            <div>
              <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${currentStep.badgeColor}`}>
                المرحلة رقم {currentStep.stepNumber} · {currentStep.actorLabel}
              </span>
              <h3 className="text-lg font-black text-white mt-1">{currentStep.titleAr}</h3>
            </div>
          </div>

          <div className="text-xs text-slate-400 font-mono">
            Step {currentStep.stepNumber} of 5
          </div>
        </div>

        {/* Step Description & Technical Rule */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800/80 space-y-2">
            <span className="text-xs font-black text-emerald-400 block">وصف مرحلة التواصل والتنفيذ:</span>
            <p className="text-xs text-slate-300 leading-relaxed">{currentStep.descriptionAr}</p>
          </div>

          <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800/80 space-y-2">
            <span className="text-xs font-black text-amber-400 block">الخوارزمية والقاعدة الفنية:</span>
            <p className="text-xs text-slate-300 leading-relaxed">{currentStep.technicalRuleAr}</p>
          </div>
        </div>

        {/* Deliverables & Real Output */}
        <div className="space-y-2">
          <span className="text-xs font-black text-slate-300 block">المخرجات التشغيلية والبرمجية لهذه المرحلة:</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {currentStep.deliverablesAr.map((item, i) => (
              <div
                key={i}
                className="bg-slate-900/90 p-3 rounded-xl border border-slate-800 text-xs text-slate-200 flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Simulated Action Controls */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-400 font-bold">
            💡 جميع المراحل الخمس معتمدة ومتصلة ببيانات المنصة الحقيقية وجاهزة للتنفيذ والتسليم الفوري.
          </div>

          <div className="flex items-center gap-2">
            {onSimulateCounterOffer && selectedStepIndex === 2 && (
              <button
                type="button"
                onClick={onSimulateCounterOffer}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>تقديم عرض سعر مضاد</span>
              </button>
            )}

            {onSimulateAccept && selectedStepIndex === 3 && (
              <button
                type="button"
                onClick={onSimulateAccept}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>اعتماد الترسية وقفل الاتفاق</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
