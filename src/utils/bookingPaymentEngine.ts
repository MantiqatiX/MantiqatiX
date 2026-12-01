import { Business, FunctionalGroupId } from '../types';
import { cleanPhoneNumber } from './rules';

export type PromotionalSignageFormat =
  | 'square_sponsored'
  | 'billboard_banner'
  | 'mega_highway_sign'
  | 'flash_promo_strip';

export interface PromotionalSignageItem {
  id: string;
  format: PromotionalSignageFormat;
  title: string;
  subtitle: string;
  badgeText: string;
  imageUrl: string;
  businessId?: string;
  businessName: string;
  functionalGroupId: FunctionalGroupId;
  governorate: string;
  discountPercent?: number;
  couponCode?: string;
  bookingPresetLabel?: string;
  bookingPriceEgp?: number;
  stageNumber?: 1 | 2 | 3 | 4 | 5;
  isVerifiedSubscriber: boolean;
}

export type BookingCategoryType =
  | 'service_appointment'
  | 'table_event_reservation'
  | 'contract_supply_order';

export type BookingPaymentMethod =
  | 'instapay'
  | 'paymob_card'
  | 'paymob_wallet'
  | 'fawry_kiosk'
  | 'platform_wallet'
  | 'cash_on_attendance';

export type BookingPaymentSchedule =
  | 'full_100'
  | 'deposit_25'
  | 'stage_milestone_50';

export interface SectorBookingPreset {
  id: string;
  titleAr: string;
  categoryType: BookingCategoryType;
  basePriceEgp: number;
  unitLabelAr: string;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  descriptionAr: string;
}

export interface UnifiedBookingCalculation {
  baseAmountEgp: number;
  couponDiscountEgp: number;
  electronicPrepayBonusEgp: number;
  netServiceAmountEgp: number;
  payableNowRatio: number;
  payableNowBeforeFeeEgp: number;
  gatewayFeeEgp: number;
  totalPayableNowEgp: number;
  remainingBalanceEgp: number;
  platformSalesCommissionEgp: 0;
}

export interface UnifiedBookingRecord {
  id: string;
  receiptNumber: string;
  fawryReferenceCode?: string;
  instaPayIpaHandle?: string;
  createdAt: string;
  businessId: string;
  businessName: string;
  functionalGroupId: FunctionalGroupId;
  governorate: string;
  customerName: string;
  customerPhone: string;
  customerAddressOrBranch: string;
  bookingDate: string;
  bookingTimeSlot: string;
  serviceTitleAr: string;
  bookingCategory: BookingCategoryType;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  quantityOrGuests: number;
  couponCodeUsed?: string;
  paymentMethod: BookingPaymentMethod;
  paymentSchedule: BookingPaymentSchedule;
  calculation: UnifiedBookingCalculation;
  notes?: string;
  status: 'confirmed_paid' | 'pending_kiosk_or_cash';
  whatsappDispatchUrl: string;
}

export const SIGNAGE_FORMAT_METADATA: Record<
  PromotionalSignageFormat,
  {
    nameAr: string;
    aspectRatioLabel: string;
    dailyRateEgp: number;
    placementDescriptionAr: string;
  }
> = {
  square_sponsored: {
    nameAr: 'إعلان ممول مربع دوار (1:1)',
    aspectRatioLabel: '1 : 1 مربع',
    dailyRateEgp: 15,
    placementDescriptionAr: 'يتبدل كل 3 ثوانٍ في عمود الإعلانات الممولة بدون تعارض قطاعي.',
  },
  billboard_banner: {
    nameAr: 'يافطة إعلانية عريضة (غلاف 820×312)',
    aspectRatioLabel: '820 × 312 عريض',
    dailyRateEgp: 20,
    placementDescriptionAr: 'تظهر بين الإعلانات المربعة وفي واجهة المنطقة بنسبة غلاف فيسبوك.',
  },
  mega_highway_sign: {
    nameAr: 'يافطة طرق رئيسية وبانوراما القطاع (Mega Sign)',
    aspectRatioLabel: '21 : 9 بانوراما',
    dailyRateEgp: 35,
    placementDescriptionAr: 'يافطة ترويجية كبرى أعلى الشاشة الرئيسية (Screen 1 & Screen 2) مع زر حجز فوري.',
  },
  flash_promo_strip: {
    nameAr: 'يافطة عرض ترويجي خاطف + كوبون خصم',
    aspectRatioLabel: '16 : 9 ترويجي',
    dailyRateEgp: 25,
    placementDescriptionAr: 'بطاقة ترويجية تفاعلية بكود كوبون قابل للنسخ وحجز مباشر بالسعر المخفض.',
  },
};

export function calculateSignageCampaignPricing(
  format: PromotionalSignageFormat,
  durationDays: number,
  hasFlashCoupon: boolean
): {
  dailyRateEgp: number;
  subtotalEgp: number;
  bundleDiscountEgp: number;
  finalBudgetEgp: number;
} {
  const meta = SIGNAGE_FORMAT_METADATA[format] || SIGNAGE_FORMAT_METADATA.square_sponsored;
  const safeDays = Math.max(1, durationDays);
  const subtotalEgp = meta.dailyRateEgp * safeDays + (hasFlashCoupon ? 30 : 0);
  const bundleDiscountEgp =
    safeDays >= 30 ? Math.round(subtotalEgp * 0.2) : safeDays >= 15 ? Math.round(subtotalEgp * 0.1) : 0;
  const finalBudgetEgp = Math.max(0, subtotalEgp - bundleDiscountEgp);

  return {
    dailyRateEgp: meta.dailyRateEgp,
    subtotalEgp,
    bundleDiscountEgp,
    finalBudgetEgp,
  };
}

export const DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS: PromotionalSignageItem[] = [
  {
    id: 'sign_mega_1',
    format: 'mega_highway_sign',
    title: 'مشويات وحلويات قصر النيل — بوفيهات وعزومات VIP',
    subtitle: 'تجهيز كامل للعزومات والحفلات مع توصيل ساخن خلال 45 دقيقة في الدقهلية والمنصورة',
    badgeText: 'يافطة بانوراما • المرحلة 5 VIP',
    imageUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1400&auto=format&fit=crop&q=80',
    businessId: 'biz_1',
    businessName: 'مشويات وحلويات قصر النيل',
    functionalGroupId: 'dining',
    governorate: 'الدقهلية',
    discountPercent: 25,
    couponCode: 'NILE25',
    bookingPresetLabel: 'حجز طاولة عائلية / عزومة مشويات VIP',
    bookingPriceEgp: 650,
    stageNumber: 5,
    isVerifiedSubscriber: true,
  },
  {
    id: 'sign_flash_2',
    format: 'flash_promo_strip',
    title: 'مجمع عيادات وصيدليات الشفاء التخصصي — كشف منزلي وتحاليل',
    subtitle: 'حجز فوري للاستشاريين وطلب زيارة طبية منزلية أو توصيل الروشتة على مدار 24 ساعة',
    badgeText: 'عرض ترويجي طبي • كود خصم فوري',
    imageUrl: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=1400&auto=format&fit=crop&q=80',
    businessId: 'biz_4',
    businessName: 'مجمع عيادات وصيدليات الشفاء',
    functionalGroupId: 'healthcare',
    governorate: 'القاهرة',
    discountPercent: 20,
    couponCode: 'SHIFA20',
    bookingPresetLabel: 'حجز كشف استشاري / زيارة طبية منزلية',
    bookingPriceEgp: 300,
    stageNumber: 4,
    isVerifiedSubscriber: true,
  },
  {
    id: 'sign_billboard_3',
    format: 'billboard_banner',
    title: 'شركة الدلتا للمقاولات والتشطيبات الهندسية المتكاملة',
    subtitle: 'استلم شقتك أو مقرك الإداري على المفتاح بنظام الدفعات المرحلية الموثقة وضمان 5 سنوات',
    badgeText: 'يافطة إعلانية معتمدة • مقاولات وتشطيبات',
    imageUrl: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=1400&auto=format&fit=crop&q=80',
    businessId: 'biz_7',
    businessName: 'شركة الدلتا للمقاولات والتشطيبات',
    functionalGroupId: 'real_estate',
    governorate: 'الدقهلية',
    discountPercent: 15,
    couponCode: 'DELTA15',
    bookingPresetLabel: 'حجز معاينة هندسية ومقايسة تشطيب شاملة',
    bookingPriceEgp: 500,
    stageNumber: 5,
    isVerifiedSubscriber: true,
  },
  {
    id: 'sign_flash_4',
    format: 'flash_promo_strip',
    title: 'أسواق ومول البركة لتجارة الجملة والتجزئة',
    subtitle: 'عروض كرتونة التوفير وتوريد البضائع للسوبرماركت والمنازل بأسعار المصنع مباشرة',
    badgeText: 'يافطة عروض الجملة • خصم فوري',
    imageUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=1400&auto=format&fit=crop&q=80',
    businessId: 'biz_2',
    businessName: 'أسواق ومول البركة',
    functionalGroupId: 'retail',
    governorate: 'الغربية',
    discountPercent: 18,
    couponCode: 'BARAKA18',
    bookingPresetLabel: 'حجز طلبية جملة / باقة تموين شهرية',
    bookingPriceEgp: 850,
    stageNumber: 4,
    isVerifiedSubscriber: true,
  },
];

export const SECTOR_BOOKING_PRESETS_MAP: Record<FunctionalGroupId, SectorBookingPreset[]> = {
  dining: [
    {
      id: 'din_b1',
      titleAr: 'حجز طاولة عائلية VIP وتجهيز الطلب مسبقاً',
      categoryType: 'table_event_reservation',
      basePriceEgp: 350,
      unitLabelAr: 'للطاولة / الوجبة العائلية',
      stageNumber: 3,
      descriptionAr: 'تأكيد حجز الطاولة وتجهيز المأكولات الساخنة فور وصولكم بدون انتظار.',
    },
    {
      id: 'din_b2',
      titleAr: 'تعاقد بوفيه مفتوح / عزومة مناسبات وحفلات',
      categoryType: 'contract_supply_order',
      basePriceEgp: 2500,
      unitLabelAr: 'للباقة (تكفي 15-20 فرد)',
      stageNumber: 5,
      descriptionAr: 'تجهيز شامل للمشويات والمقبلات والحلويات مع طاقم الضيافة والتوصيل.',
    },
  ],
  retail: [
    {
      id: 'ret_b1',
      titleAr: 'حجز سلة التوفير الشهرية وتوصيل للمنزل',
      categoryType: 'service_appointment',
      basePriceEgp: 600,
      unitLabelAr: 'للباقة المتكاملة',
      stageNumber: 2,
      descriptionAr: 'تجهيز وتوصيل كافة مستلزمات المنزل والسلع الغذائية بخصم العرض.',
    },
    {
      id: 'ret_b2',
      titleAr: 'أمر توريد بضائع بالجملة للتجار والمحلات',
      categoryType: 'contract_supply_order',
      basePriceEgp: 3500,
      unitLabelAr: 'لطلبية الجملة',
      stageNumber: 4,
      descriptionAr: 'توريد بضائع بالسعر التجاري المخفض مع فاتورة رسمية وتوصيل للمحل.',
    },
  ],
  services: [
    {
      id: 'srv_b1',
      titleAr: 'حجز زيارة خدمة ميدانية / تنظيف وتعقيم شامل',
      categoryType: 'service_appointment',
      basePriceEgp: 450,
      unitLabelAr: 'للزيارة الميدانية',
      stageNumber: 2,
      descriptionAr: 'إرسال فريق متخصص لتنفيذ الخدمة في الموعد المحدد بدقة.',
    },
    {
      id: 'srv_b2',
      titleAr: 'تعاقد إدارة وتشغيل مرافق شهري للشركات',
      categoryType: 'contract_supply_order',
      basePriceEgp: 3000,
      unitLabelAr: 'للتعاقد الشهري',
      stageNumber: 5,
      descriptionAr: 'عقد خدمات متكامل للمقرات الإدارية والتجارية مع إشراف دوري.',
    },
  ],
  healthcare: [
    {
      id: 'hlth_b1',
      titleAr: 'حجز موعد كشف عيادة / استشارة طبية متخصصة',
      categoryType: 'service_appointment',
      basePriceEgp: 250,
      unitLabelAr: 'للكشف الطبي',
      stageNumber: 2,
      descriptionAr: 'حجز مؤكد بالموعد والساعة لمنع الانتظار في العيادة.',
    },
    {
      id: 'hlth_b2',
      titleAr: 'حجز زيارة طبية منزلية / سحب عينات تحاليل بالمنزل',
      categoryType: 'service_appointment',
      basePriceEgp: 450,
      unitLabelAr: 'للزيارة المنزلية',
      stageNumber: 3,
      descriptionAr: 'وصول الطبيب المختص أو طاقم التمريض والتحاليل إلى باب المنزل.',
    },
  ],
  crafts_maintenance: [
    {
      id: 'crf_b1',
      titleAr: 'حجز فني صيانة فورية (كهرباء / سباكة / تكييف)',
      categoryType: 'service_appointment',
      basePriceEgp: 200,
      unitLabelAr: 'للمعاينة والإصلاح الأساسي',
      stageNumber: 2,
      descriptionAr: 'وصول فني معتمد وموثق بالبطاقة مع ضمان على أعمال الصيانة.',
    },
    {
      id: 'crf_b2',
      titleAr: 'عقد صيانة دورية وتأسيس هندسي بضمان معتمد',
      categoryType: 'contract_supply_order',
      basePriceEgp: 1500,
      unitLabelAr: 'للمرحلة الفنية',
      stageNumber: 4,
      descriptionAr: 'تنفيذ أعمال التأسيس والصيانة الوقائية للمنازل والشركات.',
    },
  ],
  education_training: [
    {
      id: 'edu_b1',
      titleAr: 'حجز اشتراك كورس تدريبي / مجموعة دراسية',
      categoryType: 'service_appointment',
      basePriceEgp: 400,
      unitLabelAr: 'للدورة التدريبية',
      stageNumber: 2,
      descriptionAr: 'تأكيد مقعد الطالب أو المتدرب واستلام المادة العلمية.',
    },
    {
      id: 'edu_b2',
      titleAr: 'حجز دبلومة مسارية معتمدة / تدريب موظفي شركات',
      categoryType: 'contract_supply_order',
      basePriceEgp: 1800,
      unitLabelAr: 'للدبلومة المتكاملة',
      stageNumber: 5,
      descriptionAr: 'برنامج تدريبي تطبيقي شامل مع شهادة اجتياز موثقة.',
    },
  ],
  real_estate: [
    {
      id: 're_b1',
      titleAr: 'حجز موعد معاينة ميدانية لوحدة عقارية ومراجعة العقود',
      categoryType: 'service_appointment',
      basePriceEgp: 300,
      unitLabelAr: 'للمعاينة والاستشارة الهندسية',
      stageNumber: 2,
      descriptionAr: 'جولة معاينة ميدانية للوحدات المتاحة مع مهندس ومستشار عقاري.',
    },
    {
      id: 're_b2',
      titleAr: 'تعاقد مقايسة تشطيب وديكور مرحلة أولى',
      categoryType: 'contract_supply_order',
      basePriceEgp: 5000,
      unitLabelAr: 'لدفعة التعاقد المرحلية',
      stageNumber: 4,
      descriptionAr: 'رفع المقاسات الهندسية والتصميم ثلاثي الأبعاد والبدء في البنود.',
    },
  ],
  tourism_hotels: [
    {
      id: 'tour_b1',
      titleAr: 'حجز إقامة فندقية / رحلة ترفيهية شاملة الانتقالات',
      categoryType: 'table_event_reservation',
      basePriceEgp: 950,
      unitLabelAr: 'للفرد / الليلة الفندقية',
      stageNumber: 3,
      descriptionAr: 'تأكيد فوري لحجز الغرفة أو البرنامج السياحي الشامل.',
    },
    {
      id: 'tour_b2',
      titleAr: 'حجز باقة عمرة / فوج سياحي عائلي أو شركات VIP',
      categoryType: 'contract_supply_order',
      basePriceEgp: 4500,
      unitLabelAr: 'لدفعة تأكيد البرنامج',
      stageNumber: 5,
      descriptionAr: 'حجز متكامل شامل الطيران أو النقل السياحي والإقامة الفاخرة.',
    },
  ],
  transport_logistics: [
    {
      id: 'trn_b1',
      titleAr: 'حجز سيارة نقل بضائع / مشوار خاص بين المحافظات',
      categoryType: 'service_appointment',
      basePriceEgp: 350,
      unitLabelAr: 'للرحلة / النقلة',
      stageNumber: 2,
      descriptionAr: 'تأكيد الكابتن أو سيارة النقل في الموعد المحدد مع تتبع مباشر.',
    },
    {
      id: 'trn_b2',
      titleAr: 'تعاقد شحن وتوزيع لوجستي شهري للمتاجر والشركات',
      categoryType: 'contract_supply_order',
      basePriceEgp: 2200,
      unitLabelAr: 'لباقة الشحن الشهرية',
      stageNumber: 4,
      descriptionAr: 'توصيل طلبات المتجر وتحصيل المبالغ من العملاء بسرعة وأمان.',
    },
  ],
  agriculture_livestock: [
    {
      id: 'agr_b1',
      titleAr: 'حجز طلبية تقاوي وأسمدة وأعلاف معتمدة',
      categoryType: 'contract_supply_order',
      basePriceEgp: 800,
      unitLabelAr: 'للطلبية الزراعية',
      stageNumber: 2,
      descriptionAr: 'توريد مستلزمات الإنتاج الزراعي والحيواني المضمونة للمزرعة.',
    },
    {
      id: 'agr_b2',
      titleAr: 'معاينة مهندس زراعي وتصميم شبكة ري / صوبة زراعية',
      categoryType: 'service_appointment',
      basePriceEgp: 500,
      unitLabelAr: 'للزيارة الهندسية والمقايسة',
      stageNumber: 4,
      descriptionAr: 'زيارة ميدانية للأرض أو المزرعة وإعداد خطة التسميد أو الشبكة.',
    },
  ],
  technology_software: [
    {
      id: 'tech_b1',
      titleAr: 'حجز تركيب نظام كاشير POS / كاميرات مراقبة وشبكات',
      categoryType: 'service_appointment',
      basePriceEgp: 1200,
      unitLabelAr: 'للباقة التقنية الأساسية',
      stageNumber: 2,
      descriptionAr: 'توريد وتركيب وبرمجة النظام مع تدريب العاملين بالنشاط.',
    },
    {
      id: 'tech_b2',
      titleAr: 'تعاقد منظومة ERP ومحاسبة سحابية وتطبيق متجر',
      categoryType: 'contract_supply_order',
      basePriceEgp: 3800,
      unitLabelAr: 'للترخيص والتنفيذ',
      stageNumber: 5,
      descriptionAr: 'تحول رقمي كامل للنشاط وربط الفروع والمخازن والفوترة.',
    },
  ],
  sports_fitness: [
    {
      id: 'spt_b1',
      titleAr: 'حجز اشتراك جيم ولياقة / حجز ملعب بالساعة',
      categoryType: 'table_event_reservation',
      basePriceEgp: 350,
      unitLabelAr: 'للاشتراك الشهري / الحجز',
      stageNumber: 2,
      descriptionAr: 'تفعيل فوري لعضوية الجيم أو تأكيد موعد الملعب.',
    },
    {
      id: 'spt_b2',
      titleAr: 'باقة تدريب شخصي شاملة برنامج التغذية والمتابعة VIP',
      categoryType: 'service_appointment',
      basePriceEgp: 900,
      unitLabelAr: 'للباقة المتكاملة (3 شهور)',
      stageNumber: 4,
      descriptionAr: 'متابعة فردية مع كابتن متخصص وقياسات InBody دورية.',
    },
  ],
  events_entertainment: [
    {
      id: 'evt_b1',
      titleAr: 'حجز باكج تصوير وتجهيز ديكور مناسبة / خطوبة',
      categoryType: 'table_event_reservation',
      basePriceEgp: 1200,
      unitLabelAr: 'لباقة المناسبة',
      stageNumber: 2,
      descriptionAr: 'كوشة، إضاءة، صوتيات، وتصوير احترافي للمناسبة.',
    },
    {
      id: 'evt_b2',
      titleAr: 'حجز قاعة أفراح ومؤتمرات شاملة الضيافة والتنظيم',
      categoryType: 'contract_supply_order',
      basePriceEgp: 6000,
      unitLabelAr: 'لعربون/دفعة حجز القاعة',
      stageNumber: 5,
      descriptionAr: 'تنظيم كامل للحفل أو المؤتمر بأعلى مستوى فندقي.',
    },
  ],
  legal_financial: [
    {
      id: 'leg_b1',
      titleAr: 'حجز استشارة قانونية / محاسبية وضريبية متخصصة',
      categoryType: 'service_appointment',
      basePriceEgp: 350,
      unitLabelAr: 'لجلسة الاستشارة ودراسة الملف',
      stageNumber: 2,
      descriptionAr: 'جلسة استشارية بالمكتب أو أونلاين لمراجعة العقود أو الموقف الضريبي.',
    },
    {
      id: 'leg_b2',
      titleAr: 'تعاقد تأسيس شركة / منظومة الفاتورة الإلكترونية السنوية',
      categoryType: 'contract_supply_order',
      basePriceEgp: 2500,
      unitLabelAr: 'لإجراءات التأسيس والاعتماد',
      stageNumber: 4,
      descriptionAr: 'إنهاء السجل التجاري والبطاقة الضريبية وعقود التأسيس الرسمية.',
    },
  ],
  industrial_manufacturing: [
    {
      id: 'ind_b1',
      titleAr: 'حجز معاينة فنية وإنتاج عينة تصنيع أولية (Prototype)',
      categoryType: 'service_appointment',
      basePriceEgp: 750,
      unitLabelAr: 'للعينة والمقايسة الفنية',
      stageNumber: 2,
      descriptionAr: 'دراسة الرسومات الهندسية وتنفيذ عينة مطابقة للمواصفات.',
    },
    {
      id: 'ind_b2',
      titleAr: 'أمر تشغيل خط إنتاج / تصنيع للغير وتوريد صناعي',
      categoryType: 'contract_supply_order',
      basePriceEgp: 5500,
      unitLabelAr: 'لدفعة التشغيل الأولى',
      stageNumber: 5,
      descriptionAr: 'تشغيل دفعة إنتاجية كاملة مع فحص الجودة والتوريد للمخازن.',
    },
  ],
};

export function getSectorBookingPresets(functionalGroupId: FunctionalGroupId): SectorBookingPreset[] {
  return SECTOR_BOOKING_PRESETS_MAP[functionalGroupId] || SECTOR_BOOKING_PRESETS_MAP.dining;
}

export function calculateUnifiedBookingTotals(params: {
  unitPriceEgp: number;
  quantityOrGuests: number;
  couponCode?: string;
  discountPercentOverride?: number;
  paymentMethod: BookingPaymentMethod;
  paymentSchedule: BookingPaymentSchedule;
}): UnifiedBookingCalculation {
  const safeQty = Math.max(1, Math.round(params.quantityOrGuests));
  const baseAmountEgp = Math.max(0, Math.round(params.unitPriceEgp * safeQty));

  // Resolve coupon discount
  const cleanCode = (params.couponCode || '').trim().toUpperCase();
  let couponDiscountPercent = params.discountPercentOverride || 0;
  if (!couponDiscountPercent && cleanCode) {
    if (cleanCode.includes('30')) couponDiscountPercent = 30;
    else if (cleanCode.includes('25')) couponDiscountPercent = 25;
    else if (cleanCode.includes('20')) couponDiscountPercent = 20;
    else if (cleanCode.includes('18')) couponDiscountPercent = 18;
    else if (cleanCode.includes('15')) couponDiscountPercent = 15;
    else if (cleanCode.includes('10') || cleanCode.startsWith('STAGE') || cleanCode.startsWith('MANTY')) {
      couponDiscountPercent = 10;
    }
  }
  const couponDiscountEgp = Math.round((baseAmountEgp * couponDiscountPercent) / 100);
  const afterCouponEgp = Math.max(0, baseAmountEgp - couponDiscountEgp);

  // 5% extra prepay bonus when paying 100% electronically (InstaPay, Paymob, or Platform Wallet)
  const isElectronicMethod =
    params.paymentMethod === 'instapay' ||
    params.paymentMethod === 'paymob_card' ||
    params.paymentMethod === 'paymob_wallet' ||
    params.paymentMethod === 'platform_wallet';

  const electronicPrepayBonusEgp =
    params.paymentSchedule === 'full_100' && isElectronicMethod
      ? Math.round(afterCouponEgp * 0.05)
      : 0;

  const netServiceAmountEgp = Math.max(0, afterCouponEgp - electronicPrepayBonusEgp);

  const payableNowRatio =
    params.paymentSchedule === 'deposit_25'
      ? 0.25
      : params.paymentSchedule === 'stage_milestone_50'
      ? 0.5
      : 1;

  const payableNowBeforeFeeEgp = Math.round(netServiceAmountEgp * payableNowRatio);
  const remainingBalanceEgp = Math.max(0, netServiceAmountEgp - payableNowBeforeFeeEgp);

  // Gateway processing fee:
  // InstaPay, Platform Wallet, Cash on Attendance = 0 EGP fee
  // Paymob Card/Wallet = 2% + 3 EGP
  // Fawry Kiosk = 5 EGP fixed service fee
  let gatewayFeeEgp = 0;
  if (params.paymentMethod === 'paymob_card' || params.paymentMethod === 'paymob_wallet') {
    gatewayFeeEgp = Math.round(payableNowBeforeFeeEgp * 0.02 + 3);
  } else if (params.paymentMethod === 'fawry_kiosk') {
    gatewayFeeEgp = 5;
  }

  const totalPayableNowEgp = payableNowBeforeFeeEgp + gatewayFeeEgp;

  return {
    baseAmountEgp,
    couponDiscountEgp,
    electronicPrepayBonusEgp,
    netServiceAmountEgp,
    payableNowRatio,
    payableNowBeforeFeeEgp,
    gatewayFeeEgp,
    totalPayableNowEgp,
    remainingBalanceEgp,
    platformSalesCommissionEgp: 0,
  };
}

export const PAYMENT_METHOD_LABELS_AR: Record<BookingPaymentMethod, string> = {
  instapay: 'إنستا باي (InstaPay Egypt) — تحويل لحظي مجاني',
  paymob_card: 'بطاقة بنكية (ميزة / فيزا / ماستركارد) عبر Paymob',
  paymob_wallet: 'محفظة كاش (فودافون / أورنج / اتصالات / WE) عبر Paymob',
  fawry_kiosk: 'كود دفع فوري / أمان / مصاري (Fawry Kiosk)',
  platform_wallet: 'محفظة المنصة والائتمان التجاري (MantiqatiX Wallet)',
  cash_on_attendance: 'الدفع النقدي عند الحضور أو الاستلام (كاش)',
};

export const PAYMENT_SCHEDULE_LABELS_AR: Record<BookingPaymentSchedule, string> = {
  full_100: 'سداد كامل القيمة (100%) + خصم 5% للسداد الإلكتروني',
  deposit_25: 'دفع عربون جدية حجز (25%) والباقي عند التنفيذ',
  stage_milestone_50: 'دفعة تعاقد مرحلية (50%) للمشروعات والتوريدات',
};

export function createUnifiedBookingReceipt(params: {
  business: Business;
  customerName: string;
  customerPhone: string;
  customerAddressOrBranch: string;
  bookingDate: string;
  bookingTimeSlot: string;
  serviceTitleAr: string;
  bookingCategory: BookingCategoryType;
  stageNumber: 1 | 2 | 3 | 4 | 5;
  unitPriceEgp: number;
  quantityOrGuests: number;
  couponCode?: string;
  discountPercentOverride?: number;
  paymentMethod: BookingPaymentMethod;
  paymentSchedule: BookingPaymentSchedule;
  notes?: string;
}): UnifiedBookingRecord {
  const calculation = calculateUnifiedBookingTotals({
    unitPriceEgp: params.unitPriceEgp,
    quantityOrGuests: params.quantityOrGuests,
    couponCode: params.couponCode,
    discountPercentOverride: params.discountPercentOverride,
    paymentMethod: params.paymentMethod,
    paymentSchedule: params.paymentSchedule,
  });

  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  const receiptNumber = `BK-${params.stageNumber}-${randomDigits}`;
  const fawryReferenceCode =
    params.paymentMethod === 'fawry_kiosk' ? `988${randomDigits}` : undefined;
  const cleanOwnerPhone = cleanPhoneNumber(params.business.ownerWhatsApp || '201010171770');
  const instaPayIpaHandle =
    params.paymentMethod === 'instapay'
      ? `${params.business.id.replace(/[^a-z0-9]/gi, '')}@instapay`
      : undefined;

  const status: 'confirmed_paid' | 'pending_kiosk_or_cash' =
    params.paymentMethod === 'fawry_kiosk' || params.paymentMethod === 'cash_on_attendance'
      ? 'pending_kiosk_or_cash'
      : 'confirmed_paid';

  const lines = [
    `✅ *إيصال حجز وسداد رقمي معتمد — منصة MantiqatiX*`,
    `رقم الإيصال المرجعي: *${receiptNumber}*`,
    `النشاط: *${params.business.name}* (${params.business.governorate})`,
    `الخدمة / المرحلة المحجوزة: *${params.serviceTitleAr}* (المرحلة ${params.stageNumber})`,
    `────────────────────`,
    `👤 العميل: ${params.customerName}`,
    `📱 الجوال: ${params.customerPhone}`,
    `📍 العنوان / الفرع: ${params.customerAddressOrBranch || params.business.governorate}`,
    `📅 الموعد المحجوز: ${params.bookingDate} • ${params.bookingTimeSlot}`,
    `🔢 العدد / الكمية: ${params.quantityOrGuests}`,
    `────────────────────`,
    `💳 وسيلة الدفع: ${PAYMENT_METHOD_LABELS_AR[params.paymentMethod]}`,
    `📊 نظام السداد: ${PAYMENT_SCHEDULE_LABELS_AR[params.paymentSchedule]}`,
    `💰 صافي قيمة الخدمة: ${calculation.netServiceAmountEgp} ج.م`,
    `✔️ المبلغ المسدد/المطلوب الآن: *${calculation.totalPayableNowEgp} ج.م*`,
    `⏳ المتبقي عند التنفيذ/الاستلام: ${calculation.remainingBalanceEgp} ج.م`,
    fawryReferenceCode ? `🔢 كود ماكينة فوري/أمان: *${fawryReferenceCode}*` : '',
    instaPayIpaHandle ? `⚡ عنوان الدفع اللحظي InstaPay: *${instaPayIpaHandle}*` : '',
    params.notes ? `📝 ملاحظات: ${params.notes}` : '',
    `🛡️ عمولة المنصة على المبيعات: 0% (نظام اشتراك صافي)`,
  ].filter(Boolean);

  const whatsappDispatchUrl = `https://wa.me/${cleanOwnerPhone}?text=${encodeURIComponent(
    lines.join('\n')
  )}`;

  return {
    id: `booking_${Date.now()}_${randomDigits}`,
    receiptNumber,
    fawryReferenceCode,
    instaPayIpaHandle,
    createdAt: new Date().toISOString(),
    businessId: params.business.id,
    businessName: params.business.name,
    functionalGroupId: params.business.functionalGroupId,
    governorate: params.business.governorate,
    customerName: params.customerName.trim(),
    customerPhone: params.customerPhone.trim(),
    customerAddressOrBranch: params.customerAddressOrBranch.trim() || params.business.governorate,
    bookingDate: params.bookingDate,
    bookingTimeSlot: params.bookingTimeSlot,
    serviceTitleAr: params.serviceTitleAr,
    bookingCategory: params.bookingCategory,
    stageNumber: params.stageNumber,
    quantityOrGuests: Math.max(1, params.quantityOrGuests),
    couponCodeUsed: params.couponCode?.trim() || undefined,
    paymentMethod: params.paymentMethod,
    paymentSchedule: params.paymentSchedule,
    calculation,
    notes: params.notes?.trim() || undefined,
    status,
    whatsappDispatchUrl,
  };
}
