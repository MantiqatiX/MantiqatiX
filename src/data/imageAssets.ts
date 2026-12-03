import { FunctionalGroupId } from '../types';
import { publicAssetUrl } from '../utils/publicAssetUrl';

export interface CanonicalImageAsset {
  id: string;
  title: string;
  category:
    | FunctionalGroupId
    | 'crafts'
    | 'covers'
    | 'logos'
    | 'products';
  sectorId: FunctionalGroupId;
  assetType: 'logo' | 'cover' | 'product';
  isSectorDefault?: boolean;
  url: string;
}

export interface SectorDefaultImagePack {
  sectorId: FunctionalGroupId;
  sectorName: string;
  emoji: string;
  logoUrl: string;
  coverUrl: string;
  productUrl: string;
  defaultLogos: Array<{ title: string; url: string }>;
  defaultCovers: Array<{ title: string; url: string }>;
  defaultProducts: Array<{ title: string; url: string }>;
}

/**
 * Legacy generic fallback or broken URLs that should be automatically upgraded to AI-generated or sector-specific default images
 */
export const BROKEN_IMAGE_REPLACEMENTS_MAP: Record<string, string> = {
  'https://images.unsplash.com/photo-1550572017-ed240d046903?w=600&auto=format&fit=crop&q=80':
    'publicAssetUrl('/assets/ai-generated/vitamins_zinc_supplement_1794273527497.jpg')',
  'https://images.unsplash.com/photo-1581092335397-9583fe92d232?w=600&auto=format&fit=crop&q=80':
    'publicAssetUrl('/assets/ai-generated/appliance_refrigerator_repair_1794273527726.jpg')',
  'https://images.unsplash.com/photo-1556742049-0a67e557224e?w=600&auto=format&fit=crop&q=80':
    'publicAssetUrl('/assets/ai-generated/cloud_pos_cashier_system_1794273529009.jpg')',
  'https://images.unsplash.com/photo-1504917599217-d4dc5ebe6122?w=600&auto=format&fit=crop&q=80':
    'publicAssetUrl('/assets/ai-generated/laser_cut_stainless_sheets_1794273531208.jpg')',
  'https://images.unsplash.com/photo-1544197150-199123fa6d70?w=600&auto=format&fit=crop&q=80':
    'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=600&auto=format&fit=crop&q=80',
};

const LEGACY_GENERIC_URLS = new Set([
  '',
  'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=240&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1560179707-f14e90ef3623?w=400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1400&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?w=1600&auto=format&fit=crop&q=80',
]);

/**
 * 3x+ Expanded Sector-Specific Default Image Packs for all 15 Functional Sectors
 * Every sector now includes:
 * - 3 specialized default Logos (3x previous 1 logo)
 * - 3 specialized default Covers (3x previous 1 cover)
 * - 6 specialized default Product/Service images (6x previous 1 product)
 * Total = 12 specialized default images per sector × 15 sectors = 180 curated default images.
 */
export const SECTOR_DEFAULT_IMAGES: Record<FunctionalGroupId, SectorDefaultImagePack> = {
  dining: {
    sectorId: 'dining',
    sectorName: 'مطاعم وكافيهات وأغذية',
    emoji: '🍽️',
    logoUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار مطعم ومشويات شرقية فاخرة', url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار كافيه ومحمصة قهوة مختصة', url: 'https://images.unsplash.com/photo-1509785307050-d4066910ec1e?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مطعم مأكولات بحرية وأسماك', url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف صالة مطعم عصري فاخر', url: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مقهى ومحمصة قهوة مختصة', url: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف وليمة مشويات ومأكولات بحرية', url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'طبق رئيسي مشكل وسلطات طازجة', url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80' },
      { title: 'قهوة إسبريسو ولاتيه آرت مختص', url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80' },
      { title: 'وجبة برجر لحم مشوي وبطاطس مقرمشة', url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80' },
      { title: 'بيتزا إيطالية نابولي بالجبن الموتزاريلا', url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80' },
      { title: 'حلويات شرقية وغربية وكيك شوكولاتة', url: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?w=600&auto=format&fit=crop&q=80' },
      { title: 'صينية مشويات كباب وكفتة وشيش طاووق', url: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  retail: {
    sectorId: 'retail',
    sectorName: 'تجزئة وملابس وإلكترونيات',
    emoji: '🛍️',
    logoUrl: 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار متجر تجزئة وتسوق شامل', url: 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار بوتيك أزياء وملابس راقية', url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار هايبر ماركت وسلع غذائية', url: 'https://images.unsplash.com/photo-1534723452862-4c874018d66d?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف معرض أزياء وبوتيك ملابس', url: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف متجر ملابس وأناقة عصرية', url: 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف سوبر ماركت وهايبر تسوق', url: 'https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'ساعة ذكية وإكسسوارات أصلية', url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80' },
      { title: 'هاتف ذكي وأجهزة إلكترونية حديثة', url: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=600&auto=format&fit=crop&q=80' },
      { title: 'حذاء رياضي وكاجوال أصلي', url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80' },
      { title: 'سلة خضروات وفواكه وبقالة يومية', url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&auto=format&fit=crop&q=80' },
      { title: 'عطور فاخرة ومستحضرات عناية', url: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?w=600&auto=format&fit=crop&q=80' },
      { title: 'حقيبة جلد طبيعي وأزياء نسائية', url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  services: {
    sectorId: 'services',
    sectorName: 'خدمات عامة وحجز مواعيد',
    emoji: '📅',
    logoUrl: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار مركز خدمات واستشارات الأعمال', url: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار وكالة تسويق ودعاية وإعلان', url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مركز عناية وتجميل وحجز مواعيد', url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف مكتب استشارات وخدمات إدارية', url: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف صالون ومركز تجميل وعناية', url: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف وكالة تسويق رقمي وإدارة أعمال', url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'باقة استشارات إدارية وتطوير أعمال', url: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600&auto=format&fit=crop&q=80' },
      { title: 'جلسة تعاقد وحجز موعد خدمة فورية', url: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?w=600&auto=format&fit=crop&q=80' },
      { title: 'تصميم هوية بصرية ومطبوعات تجارية', url: 'https://images.unsplash.com/photo-1626785774573-4b799315345d?w=600&auto=format&fit=crop&q=80' },
      { title: 'إدارة حملات إعلانية وتسويق إلكتروني', url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&auto=format&fit=crop&q=80' },
      { title: 'خدمة عناية شخصية وتصفيف احترافي', url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=600&auto=format&fit=crop&q=80' },
      { title: 'خدمة تنظيف وتعقيم منازل ومكاتب', url: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  healthcare: {
    sectorId: 'healthcare',
    sectorName: 'رعاية طبية وصيدليات',
    emoji: '🩺',
    logoUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار مركز طبي ومستشفى تخصصي', url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار صيدلية وعناية دوائية 24 ساعة', url: 'https://images.unsplash.com/photo-1586015555751-63bb77f4322a?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار عيادة طبيب استشاري ومعمل تحاليل', url: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف عيادة ومركز رعاية طبية حديث', url: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف صيدلية كبرى ومركز دوائي', url: 'https://images.unsplash.com/photo-1576602976047-174e57a47881?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف معمل تحاليل طبية وأشعة تشخيصية', url: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'أدوية وعلاجات طبية وصرف روشتات', url: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=600&auto=format&fit=crop&q=80' },
      { title: 'فيتامينات ومكملات غذائية وعناية', url: 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600&auto=format&fit=crop&q=80' },
      { title: 'كشف طبي تخصصي وفحص سريري شامل', url: 'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=600&auto=format&fit=crop&q=80' },
      { title: 'باقة تحاليل طبية شاملة وفحص دم', url: 'https://images.unsplash.com/photo-1579154204601-01588f351e67?w=600&auto=format&fit=crop&q=80' },
      { title: 'عيادة طب وتجميل وزراعة الأسنان', url: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=600&auto=format&fit=crop&q=80' },
      { title: 'نظارات طبية وعدسات وفحص نظر بالكمبيوتر', url: 'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  crafts_maintenance: {
    sectorId: 'crafts_maintenance',
    sectorName: 'حرف وصيانة وتشطيبات',
    emoji: '🔧',
    logoUrl: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار مركز صيانة هندسية وتكييفات', url: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار ورشة ميكانيكا وكهرباء سيارات', url: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مقاولات تشطيبات وسباكة ونجارة', url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف ورشة صيانة وتشطيبات هندسية', url: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مركز صيانة أجهزة دقيقة وكهرباء', url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مركز خدمة وصيانة سيارات حديثة', url: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'طقم عدد وأدوات صيانة احترافية', url: 'https://images.unsplash.com/photo-1530124566582-a618bc2615dc?w=600&auto=format&fit=crop&q=80' },
      { title: 'صيانة وتأسيس كهرباء وتكييف مركزي', url: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?w=600&auto=format&fit=crop&q=80' },
      { title: 'فحص وصيانة محركات السيارات بالكمبيوتر', url: 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?w=600&auto=format&fit=crop&q=80' },
      { title: 'أعمال نجارة وتفصيل مطابخ وأثاث', url: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?w=600&auto=format&fit=crop&q=80' },
      { title: 'أعمال دهانات وديكورات وتشطيب شقق', url: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?w=600&auto=format&fit=crop&q=80' },
      { title: 'صيانة غسالات وثلاجات وأجهزة منزلية (توليد ذكاء اصطناعي)', url: 'publicAssetUrl('/assets/ai-generated/appliance_refrigerator_repair_1794273527726.jpg')' },
    ],
  },
  education_training: {
    sectorId: 'education_training',
    sectorName: 'تعليم وأكاديميات وتدريب',
    emoji: '🎓',
    logoUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار أكاديمية تعليمية ومركز تدريب', url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار سنتر دروس ومراجعات تعليمية', url: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار حضانة أطفال ومركز تنمية مهارات', url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف قاعة محاضرات وأكاديمية تدريب', url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مكتبة ومركز تعليم لغات وبرمجة', url: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مدرسة وحضانة تعليمية حديثة', url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'دورة تدريبية شاملة في اللغات والمحادثة', url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=600&auto=format&fit=crop&q=80' },
      { title: 'كورس برمجة وذكاء اصطناعي للشباب والأطفال', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80' },
      { title: 'مجموعات تقوية ومراجعة نهائية للمراحل الدراسية', url: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=600&auto=format&fit=crop&q=80' },
      { title: 'دبلومة إدارة الأعمال والمحاسبة المعتمدة', url: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=600&auto=format&fit=crop&q=80' },
      { title: 'برنامج رعاية وتأسيس الأطفال بالحضانة', url: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=600&auto=format&fit=crop&q=80' },
      { title: 'كتب ومذكرات تعليمية وأدوات مكتبية', url: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  real_estate: {
    sectorId: 'real_estate',
    sectorName: 'عقارات ومقاولات واستثمار',
    emoji: '🏢',
    logoUrl: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار شركة تطوير واستثمار عقاري', url: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مكتب هندسي ومقاولات عامة', url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار استوديو تصميم داخلي وديكور', url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف أبراج ومشروعات إدارية وتجارية', url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف كمبوند سكني وفيلات حديثة', url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف تشطيبات معمارية وديكور فاخر', url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'فيلا مستقلة بحديقة في كمبوند متكامل', url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600&auto=format&fit=crop&q=80' },
      { title: 'شقة سكنية فاخرة كاملة التشطيب (ألترا سوبر لوكس)', url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=600&auto=format&fit=crop&q=80' },
      { title: 'مقر إداري ومحل تجاري بواجهة زجاجية', url: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=600&auto=format&fit=crop&q=80' },
      { title: 'باقة تشطيب وديكور هندسي متكامل على المفتاح', url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=600&auto=format&fit=crop&q=80' },
      { title: 'تصميم معماري ثلاثي الأبعاد 3D واستشارات', url: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=600&auto=format&fit=crop&q=80' },
      { title: 'وحدة مصيفية وشاليه بإطلالة مباشرة', url: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  tourism_hotels: {
    sectorId: 'tourism_hotels',
    sectorName: 'سياحة وفنادق وضيافة',
    emoji: '🧭',
    logoUrl: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار فندق ومنتجع سياحي فاخر', url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار شركة سياحة وحجز طيران ورحلات', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار شقق فندقية وضيافة متميزة', url: 'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف فندق ومنتجع سياحي 5 نجوم', url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف منتجع شاطئي وحمام سباحة بانورامي', url: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف رحلات سياحية وشاطئ البحر الأحمر', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'إقامة فندقية فاخرة شاملة الإفطار والعشاء', url: 'https://images.unsplash.com/photo-1582719508461-905c673771fd?w=600&auto=format&fit=crop&q=80' },
      { title: 'جناح فندقي ملكي مطل على البحر', url: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?w=600&auto=format&fit=crop&q=80' },
      { title: 'برنامج رحلة شرم الشيخ والغردقة 4 أيام', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&auto=format&fit=crop&q=80' },
      { title: 'رحلة سفاري صحراوية ومخيم بدوي', url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=600&auto=format&fit=crop&q=80' },
      { title: 'حجز تذاكر طيران وتوصيل ليموزين المطار', url: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?w=600&auto=format&fit=crop&q=80' },
      { title: 'رحلة يخت بحري وغطس بالأعماق', url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  transport_logistics: {
    sectorId: 'transport_logistics',
    sectorName: 'نقل وشحن ولوجستيات',
    emoji: '🚚',
    logoUrl: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1566576721346-d4a3b4eaeb55?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار شركة شحن ولوجستيات وتوزيع', url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار أسطول نقل بري ونقل عفش', url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار توصيل سريع ودليفري للمتاجر', url: 'https://images.unsplash.com/photo-1566576721346-d4a3b4eaeb55?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف أسطول شاحنات ونقل ثقيل بين المحافظات', url: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف شركة شحن سريع ونقل أثاث مغلق', url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مستودعات تخزين وخدمات لوجستية', url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'شحن وتوصيل طرود المتاجر الإلكترونية للمحافظات', url: 'https://images.unsplash.com/photo-1566576721346-d4a3b4eaeb55?w=600&auto=format&fit=crop&q=80' },
      { title: 'سيارة نقل أثاث مغلقة مع الفك والتغليف والونش', url: 'https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=600&auto=format&fit=crop&q=80' },
      { title: 'نقل بضائع مبردة ومجمدة بسيارات مجهزة', url: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=600&auto=format&fit=crop&q=80' },
      { title: 'تخزين بضائع وإدارة مخزون للمتاجر والشركات', url: 'https://images.unsplash.com/photo-1553413077-190dd305871c?w=600&auto=format&fit=crop&q=80' },
      { title: 'مندوب توصيل فوري داخل المدينة والمركز', url: 'https://images.unsplash.com/photo-1526367790999-0150786686a2?w=600&auto=format&fit=crop&q=80' },
      { title: 'تأجير سيارات وليموزين رجال الأعمال', url: 'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  agriculture_livestock: {
    sectorId: 'agriculture_livestock',
    sectorName: 'زراعة ومشاتل وإنتاج حيواني',
    emoji: '🌱',
    logoUrl: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار مؤسسة زراعية وتوريد تقاوي وأسمدة', url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مزارع إنتاج حيواني وأعلاف وبيطرة', url: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مشتل زهور وتنسيق حدائق ولاندسكيب', url: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف أراضٍ ومزارع حديثة وشبكات ري', url: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف حقول زراعية ومحاصيل خضراء', url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف صوب زراعية ومشتل نباتات مثمرة', url: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'محاصيل زراعية وخضروات وفواكه مزارع طازجة', url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&auto=format&fit=crop&q=80' },
      { title: 'بذور وتقاوي هجين وأسمدة عضوية ومعدنية', url: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=600&auto=format&fit=crop&q=80' },
      { title: 'تصميم وتركيب شبكات الري بالتنقيط والرش', url: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=600&auto=format&fit=crop&q=80' },
      { title: 'أعلاف تسمين عالية البروتين وإضافات بيطرية', url: 'https://images.unsplash.com/photo-1516467508483-a7212febe31a?w=600&auto=format&fit=crop&q=80' },
      { title: 'شتلات أشجار فاكهة ونباتات زينة ولاندسكيب', url: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?w=600&auto=format&fit=crop&q=80' },
      { title: 'معدات وجرارات زراعية وطلمبات طاقة شمسية', url: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  technology_software: {
    sectorId: 'technology_software',
    sectorName: 'تكنولوجيا وبرمجيات وحلول رقمية',
    emoji: '💻',
    logoUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار شركة برمجيات وأنظمة ذكية', url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار استوديو تطوير تطبيقات ومواقع', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار شبكات وسيرفرات وأمن سيبراني', url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف مركز تطوير برمجيات وتقنية معلومات', url: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف فريق هندسة برمجيات وحلول رقمية', url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف أنظمة سحابية وشبكات عالمية', url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'برمجة وتطوير موقع إلكتروني ومتجر متكامل', url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80' },
      { title: 'تطوير تطبيق موبايل (Android & iOS) للشركات', url: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=600&auto=format&fit=crop&q=80' },
      { title: 'منظومة كاشير ونقاط بيع POS ومحاسبة سحابية', url: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=600&auto=format&fit=crop&q=80' },
      { title: 'تركيب شبكات كاميرات مراقبة وأنظمة بصمة', url: 'https://images.unsplash.com/photo-1557597774-9d273605dfa9?w=600&auto=format&fit=crop&q=80' },
      { title: 'استضافة سيرفرات سحابية وحماية أمن سيبراني', url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=600&auto=format&fit=crop&q=80' },
      { title: 'صيانة أجهزة لابتوب وكمبيوتر وتوريد شبكات', url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  sports_fitness: {
    sectorId: 'sports_fitness',
    sectorName: 'رياضة وجيم ولياقة بدنية',
    emoji: '🏋️',
    logoUrl: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار جيم وصالة كمال أجسام ولياقة', url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار أكاديمية رياضية وملاعب كرة قدم', url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار نادي صحي وساونا ومكملات رياضية', url: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف صالة جيم وأجهزة رياضية متطورة', url: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف تدريب شخصي ولياقة بدنية احترافية', url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف نادي رياضي وملاعب نجيل صناعي', url: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'اشتراك شهري شامل بالجيم والكارديو والساونا', url: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=600&auto=format&fit=crop&q=80' },
      { title: 'باقة تدريب شخصي (Personal Training) ونظام غذائي', url: 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?w=600&auto=format&fit=crop&q=80' },
      { title: 'مكملات غذائية وبروتين أصلي للرياضيين', url: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=600&auto=format&fit=crop&q=80' },
      { title: 'كلاسات فيتنس وأيروبكس وزومبا للسيدات', url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&auto=format&fit=crop&q=80' },
      { title: 'حجز ساعة ملعب كرة قدم خماسي نجيل صناعي', url: 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=600&auto=format&fit=crop&q=80' },
      { title: 'معدات وأوزان ودمبلز للتدريب المنزلي', url: 'https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  events_entertainment: {
    sectorId: 'events_entertainment',
    sectorName: 'مناسبات وقاعات وترفيه',
    emoji: '🎉',
    logoUrl: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار قاعة أفراح وتنظيم حفلات ملكية', url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار استوديو تصوير فوتوغرافي وسينمائي', url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار تنظيم مؤتمرات وإضاءة وصوتيات', url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف قاعة أفراح ملكية ومناسبات كبرى', url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف تجهيز حفلات الزفاف والكوشة والزهور', url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مهرجانات وعروض ترفيهية ومؤتمرات', url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'حجز قاعة زفاف شاملة البوفيه والضيافة', url: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=600&auto=format&fit=crop&q=80' },
      { title: 'باقة تصوير زفاف ومناسبات فيديو 4K وفوتوسيشن', url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&auto=format&fit=crop&q=80' },
      { title: 'تجهيز كوشة وديكور ورود وإضاءة ليزر للحفلات', url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=600&auto=format&fit=crop&q=80' },
      { title: 'تنظيم مؤتمرات رسمية وشاشات عرض وصوتيات', url: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=600&auto=format&fit=crop&q=80' },
      { title: 'بوفيه مفتوح وحلويات ومشروبات للمناسبات', url: 'https://images.unsplash.com/photo-1555244162-803834f70033?w=600&auto=format&fit=crop&q=80' },
      { title: 'تنظيم حفلات أعياد ميلاد وتخرج وترفيه أطفال', url: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  legal_financial: {
    sectorId: 'legal_financial',
    sectorName: 'استشارات قانونية ومحاسبة',
    emoji: '⚖️',
    logoUrl: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار مكتب محاماة واستشارات قانونية', url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مكتب محاسب قانوني ومراجعة مالية', url: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار تأسيس شركات واستشارات ضريبية', url: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف مكتب استشارات قانونية وتوثيق عقود', url: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف مؤسسة محاسبية وضريبية معتمدة', url: 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف قاعة اجتماعات وتحكيم تجاري ومالي', url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'تأسيس شركات واستخراج السجل التجاري والبطاقة الضريبية', url: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=600&auto=format&fit=crop&q=80' },
      { title: 'صياغة ومراجعة العقود التجارية والمدنية والعقارية', url: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=600&auto=format&fit=crop&q=80' },
      { title: 'إعداد الإقرارات الضريبية ومنظومة الفاتورة الإلكترونية', url: 'https://images.unsplash.com/photo-1554224154-26032ffc0d07?w=600&auto=format&fit=crop&q=80' },
      { title: 'استشارة قانونية متخصصة وتمثيل أمام المحاكم', url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=600&auto=format&fit=crop&q=80' },
      { title: 'دراسات جدوى اقتصادية ومراجعة الميزانيات السنوية', url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&auto=format&fit=crop&q=80' },
      { title: 'تسجيل العلامات التجارية وحماية الملكية الفكرية', url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=600&auto=format&fit=crop&q=80' },
    ],
  },
  industrial_manufacturing: {
    sectorId: 'industrial_manufacturing',
    sectorName: 'صناعة ومصانع وتوريدات',
    emoji: '🏭',
    logoUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=300&auto=format&fit=crop&q=80',
    coverUrl: 'https://images.unsplash.com/photo-1565514020179-026b92b84bb6?w=1600&auto=format&fit=crop&q=80',
    productUrl: 'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?w=600&auto=format&fit=crop&q=80',
    defaultLogos: [
      { title: 'شعار مصنع وخطوط إنتاج وتصنيع', url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار شركة توريدات صناعية ومعدات ثقيلة', url: 'https://images.unsplash.com/photo-1565514020179-026b92b84bb6?w=300&auto=format&fit=crop&q=80' },
      { title: 'شعار مصنع تعبئة وتغليف وبلاستيك ومعادن', url: 'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?w=300&auto=format&fit=crop&q=80' },
    ],
    defaultCovers: [
      { title: 'غلاف مصنع حديث وخطوط إنتاج أوتوماتيكية', url: 'https://images.unsplash.com/photo-1565514020179-026b92b84bb6?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف هندسة صناعية وتشكيل معادن بالليزر CNC', url: 'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?w=1600&auto=format&fit=crop&q=80' },
      { title: 'غلاف منطقة صناعية ومعدات ثقيلة وتوريدات', url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=1600&auto=format&fit=crop&q=80' },
    ],
    defaultProducts: [
      { title: 'خط إنتاج وتعبئة وتغليف أوتوماتيكي استانلس', url: 'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?w=600&auto=format&fit=crop&q=80' },
      { title: 'تصنيع اسطمبات حقن بلاستيك وتشغيل معادن CNC', url: 'https://images.unsplash.com/photo-1565514020179-026b92b84bb6?w=600&auto=format&fit=crop&q=80' },
      { title: 'توريد كراتين شحن مضلعة ومواد تعبئة للمصانع', url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?w=600&auto=format&fit=crop&q=80' },
      { title: 'لوحات تحكم كهربائية صناعية PLC ومولدات طاقة', url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600&auto=format&fit=crop&q=80' },
      { title: 'خامات بلاستيك وبوليمرات ومعادن للتصنيع بالجملة', url: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=600&auto=format&fit=crop&q=80' },
      { title: 'معدات مناولة وأوناش شوكية وتجهيز مخازن المصانع', url: 'https://images.unsplash.com/photo-1553413077-190dd305871c?w=600&auto=format&fit=crop&q=80' },
    ],
  },
};

/**
 * Automatically build the complete canonical library from all 15 sector default packs (3x expanded: 12 images per sector = 180 total assets)
 */
export const CANONICAL_IMAGE_LIBRARY: CanonicalImageAsset[] = Object.values(
  SECTOR_DEFAULT_IMAGES
).flatMap((pack): CanonicalImageAsset[] => {
  const logos: CanonicalImageAsset[] = pack.defaultLogos.map((logo, idx) => ({
    id: idx === 0 ? `default_logo_${pack.sectorId}` : `sector_${pack.sectorId}_logo_${idx + 1}`,
    title: `${logo.title} — ${pack.sectorName}`,
    category: 'logos',
    sectorId: pack.sectorId,
    assetType: 'logo',
    isSectorDefault: true,
    url: logo.url,
  }));

  const covers: CanonicalImageAsset[] = pack.defaultCovers.map((cover, idx) => ({
    id: idx === 0 ? `default_cover_${pack.sectorId}` : `sector_${pack.sectorId}_cover_${idx + 1}`,
    title: `${cover.title} — ${pack.sectorName}`,
    category: 'covers',
    sectorId: pack.sectorId,
    assetType: 'cover',
    isSectorDefault: true,
    url: cover.url,
  }));

  const products: CanonicalImageAsset[] = pack.defaultProducts.map((prod, idx) => ({
    id: idx === 0 ? `default_product_${pack.sectorId}` : `sector_${pack.sectorId}_product_${idx + 1}`,
    title: `${prod.title} — ${pack.sectorName}`,
    category: pack.sectorId,
    sectorId: pack.sectorId,
    assetType: 'product',
    isSectorDefault: true,
    url: prod.url,
  }));

  return [...logos, ...covers, ...products];
});

/**
 * Returns the fixed default Logo URL for any sector (defaults to 'services' if unknown)
 */
export function getSectorDefaultLogo(sectorId?: FunctionalGroupId | string | null, variantIndex: number = 0): string {
  const pack =
    sectorId && sectorId in SECTOR_DEFAULT_IMAGES
      ? SECTOR_DEFAULT_IMAGES[sectorId as FunctionalGroupId]
      : SECTOR_DEFAULT_IMAGES.services;
  if (pack.defaultLogos && pack.defaultLogos.length > 0) {
    return pack.defaultLogos[Math.abs(variantIndex) % pack.defaultLogos.length].url;
  }
  return pack.logoUrl;
}

/**
 * Returns the fixed default Cover URL for any sector (defaults to 'services' if unknown)
 */
export function getSectorDefaultCover(sectorId?: FunctionalGroupId | string | null, variantIndex: number = 0): string {
  const pack =
    sectorId && sectorId in SECTOR_DEFAULT_IMAGES
      ? SECTOR_DEFAULT_IMAGES[sectorId as FunctionalGroupId]
      : SECTOR_DEFAULT_IMAGES.services;
  if (pack.defaultCovers && pack.defaultCovers.length > 0) {
    return pack.defaultCovers[Math.abs(variantIndex) % pack.defaultCovers.length].url;
  }
  return pack.coverUrl;
}

/**
 * Returns the fixed default Product/Service Image URL for any sector (defaults to 'services' if unknown)
 */
export function getSectorDefaultProductImage(sectorId?: FunctionalGroupId | string | null, variantIndex: number = 0): string {
  const pack =
    sectorId && sectorId in SECTOR_DEFAULT_IMAGES
      ? SECTOR_DEFAULT_IMAGES[sectorId as FunctionalGroupId]
      : SECTOR_DEFAULT_IMAGES.services;
  if (pack.defaultProducts && pack.defaultProducts.length > 0) {
    return pack.defaultProducts[Math.abs(variantIndex) % pack.defaultProducts.length].url;
  }
  return pack.productUrl;
}

/**
 * Resolves a business logo URL, guaranteeing the sector's fixed default logo if empty or legacy generic
 */
export function resolveBusinessLogo(
  business?: { logoUrl?: string | null; functionalGroupId?: FunctionalGroupId | string | null } | null
): string {
  const raw = business?.logoUrl?.trim() || '';
  if (raw && BROKEN_IMAGE_REPLACEMENTS_MAP[raw]) {
    return BROKEN_IMAGE_REPLACEMENTS_MAP[raw];
  }
  if (raw && !LEGACY_GENERIC_URLS.has(raw)) {
    return raw;
  }
  return getSectorDefaultLogo(business?.functionalGroupId);
}

/**
 * Resolves a business cover URL, guaranteeing the sector's fixed default cover if empty or legacy generic
 */
export function resolveBusinessCover(
  business?: { coverUrl?: string | null; functionalGroupId?: FunctionalGroupId | string | null } | null
): string {
  const raw = business?.coverUrl?.trim() || '';
  if (raw && BROKEN_IMAGE_REPLACEMENTS_MAP[raw]) {
    return BROKEN_IMAGE_REPLACEMENTS_MAP[raw];
  }
  if (raw && !LEGACY_GENERIC_URLS.has(raw)) {
    return raw;
  }
  return getSectorDefaultCover(business?.functionalGroupId);
}

/**
 * Resolves a product/service image URL, guaranteeing AI-completed or sector default product image if empty or broken
 */
export function resolveProductImage(
  product?: { id?: string; name?: string; imageUrl?: string | null } | null,
  sectorId?: FunctionalGroupId | string | null
): string {
  const raw = product?.imageUrl?.trim() || '';
  if (product?.id === 'prod_ind_2') {
    return 'publicAssetUrl('/assets/ai-generated/cnc_steel_mold_manufacturing_1794273530742.jpg')';
  }
  if (raw && BROKEN_IMAGE_REPLACEMENTS_MAP[raw]) {
    return BROKEN_IMAGE_REPLACEMENTS_MAP[raw];
  }
  if (raw && !LEGACY_GENERIC_URLS.has(raw)) {
    return raw;
  }
  const hash = (product?.id || product?.name || '')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return getSectorDefaultProductImage(sectorId, hash);
}

/**
 * Returns selectable preset images filtered by sector and/or assetType ('logo' | 'cover' | 'product')
 */
export function getSelectableImagesForSector(
  sectorId: FunctionalGroupId | 'all' = 'all',
  assetType: 'logo' | 'cover' | 'product' | 'all' = 'all'
): CanonicalImageAsset[] {
  return CANONICAL_IMAGE_LIBRARY.filter((item) => {
    const matchesSector = sectorId === 'all' || item.sectorId === sectorId;
    const matchesType = assetType === 'all' || item.assetType === assetType;
    return matchesSector && matchesType;
  });
}
