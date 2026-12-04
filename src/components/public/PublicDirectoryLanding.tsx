import React, { useEffect, useMemo, useState } from 'react';
import { publicAssetUrl } from '../../utils/publicAssetUrl';
import { supabase } from '../../lib/supabaseClient';
import { isRegisteredPlatformAdminResult } from '../../lib/platformAdminAuth';
import { PlatformAdminConsole } from '../admin/PlatformAdminConsole';
import {
  ArrowLeft,
  ArrowUpLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Compass,
  Filter,
  HeartPulse,
  MapPin,
  LocateFixed,
  Megaphone,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Utensils,
  Wrench,
  GraduationCap,
  Building2,
  Plane,
  Truck,
  Sprout,
  Cpu,
  Dumbbell,
  PartyPopper,
  Scale,
  Factory,
  type LucideIcon,
} from 'lucide-react';
import {
  buildPublicActivityShareUrl,
  buildPublicBranchShareUrl,
  buildPublicDirectorySearchText,
  fetchPublicDirectory,
  getPublicActivityDistanceKm,
  sortPublicDirectoryByDistance,
  isPublicDirectoryLaunchEnabled,
  type PublicDirectoryActivity,
} from '../../lib/publicPagesDirectory';

const LazyPublicOwnerPortal = React.lazy(() =>
  import('./PublicOwnerPortal').then(({ PublicOwnerPortal }) => ({ default: PublicOwnerPortal })),
);

const BRAND_LOGO = publicAssetUrl('/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png');

type Sector = {
  id: string;
  name: string;
  description: string;
  keywords: string[];
  Icon: LucideIcon;
  tone: string;
};

const SECTORS: Sector[] = [
  { id: 'dining', name: 'مطاعم ومأكولات', description: 'مطاعم ومقاهي ومخابز', keywords: ['مطعم', 'مطاعم', 'مأكولات', 'مقهى', 'كافيه', 'أغذية'], Icon: Utensils, tone: 'amber' },
  { id: 'retail', name: 'تجارة وتجزئة', description: 'متاجر ومنتجات وسلع', keywords: ['تجارة', 'متجر', 'تجزئة', 'منتجات', 'ملابس'], Icon: ShoppingBag, tone: 'blue' },
  { id: 'services', name: 'خدمات وحجوزات', description: 'خدمات مهنية وحجوزات', keywords: ['خدمات', 'حجوزات', 'استشارات'], Icon: Store, tone: 'violet' },
  { id: 'healthcare', name: 'صحة ورعاية', description: 'عيادات وصيدليات ومعامل', keywords: ['صحة', 'طبي', 'طبية', 'صيدلية', 'صيدليات', 'عيادة'], Icon: HeartPulse, tone: 'emerald' },
  { id: 'crafts_maintenance', name: 'ورش وصيانة', description: 'صيانة وحرف وخدمات منزلية', keywords: ['صيانة', 'ورشة', 'ورش', 'حرف'], Icon: Wrench, tone: 'orange' },
  { id: 'education_training', name: 'تعليم وتدريب', description: 'مدارس ومراكز ودورات', keywords: ['تعليم', 'تدريب', 'مدرسة', 'سنتر'], Icon: GraduationCap, tone: 'indigo' },
  { id: 'real_estate', name: 'عقارات ومقاولات', description: 'عقارات وتشطيبات وديكور', keywords: ['عقارات', 'مقاولات', 'تشطيبات', 'ديكور'], Icon: Building2, tone: 'teal' },
  { id: 'tourism_hotels', name: 'سياحة وفنادق', description: 'فنادق ورحلات وإقامة', keywords: ['سياحة', 'فنادق', 'رحلات', 'سفر'], Icon: Plane, tone: 'cyan' },
  { id: 'transport_logistics', name: 'نقل وشحن', description: 'شحن ونقل وخدمات لوجستية', keywords: ['نقل', 'شحن', 'لوجستية'], Icon: Truck, tone: 'rose' },
  { id: 'agriculture_livestock', name: 'زراعة وإنتاج', description: 'زراعة وإنتاج حيواني', keywords: ['زراعة', 'زراعي', 'إنتاج حيواني'], Icon: Sprout, tone: 'lime' },
  { id: 'technology_software', name: 'برمجيات وتكنولوجيا', description: 'تقنية واتصالات وحلول رقمية', keywords: ['برمجيات', 'تكنولوجيا', 'تقنية', 'اتصالات'], Icon: Cpu, tone: 'sky' },
  { id: 'sports_fitness', name: 'رياضة ولياقة', description: 'أندية وجيم ومستلزمات رياضية', keywords: ['رياضة', 'رياضي', 'جيم', 'لياقة'], Icon: Dumbbell, tone: 'yellow' },
  { id: 'events_entertainment', name: 'حفلات ومناسبات', description: 'تنظيم مناسبات وترفيه', keywords: ['حفلات', 'مناسبات', 'ترفيه'], Icon: PartyPopper, tone: 'pink' },
  { id: 'legal_financial', name: 'قانوني ومالي', description: 'محاسبة وقانون واستشارات مالية', keywords: ['قانوني', 'محاسبة', 'مالي', 'محامي'], Icon: Scale, tone: 'stone' },
  { id: 'industrial_manufacturing', name: 'صناعة ومصانع', description: 'مصانع وإنتاج وخطوط تشغيل', keywords: ['صناعة', 'مصانع', 'مصنع', 'إنتاج'], Icon: Factory, tone: 'slate' },
];

const toneClasses: Record<string, { icon: string; card: string; label: string }> = {
  amber: { icon: 'bg-amber-100 text-amber-700', card: 'hover:border-amber-300 hover:bg-amber-50/70', label: 'text-amber-700' },
  blue: { icon: 'bg-blue-100 text-blue-700', card: 'hover:border-blue-300 hover:bg-blue-50/70', label: 'text-blue-700' },
  violet: { icon: 'bg-violet-100 text-violet-700', card: 'hover:border-violet-300 hover:bg-violet-50/70', label: 'text-violet-700' },
  emerald: { icon: 'bg-emerald-100 text-emerald-700', card: 'hover:border-emerald-300 hover:bg-emerald-50/70', label: 'text-emerald-700' },
  orange: { icon: 'bg-orange-100 text-orange-700', card: 'hover:border-orange-300 hover:bg-orange-50/70', label: 'text-orange-700' },
  indigo: { icon: 'bg-indigo-100 text-indigo-700', card: 'hover:border-indigo-300 hover:bg-indigo-50/70', label: 'text-indigo-700' },
  teal: { icon: 'bg-teal-100 text-teal-700', card: 'hover:border-teal-300 hover:bg-teal-50/70', label: 'text-teal-700' },
  cyan: { icon: 'bg-cyan-100 text-cyan-700', card: 'hover:border-cyan-300 hover:bg-cyan-50/70', label: 'text-cyan-700' },
  rose: { icon: 'bg-rose-100 text-rose-700', card: 'hover:border-rose-300 hover:bg-rose-50/70', label: 'text-rose-700' },
  lime: { icon: 'bg-lime-100 text-lime-700', card: 'hover:border-lime-300 hover:bg-lime-50/70', label: 'text-lime-700' },
  sky: { icon: 'bg-sky-100 text-sky-700', card: 'hover:border-sky-300 hover:bg-sky-50/70', label: 'text-sky-700' },
  yellow: { icon: 'bg-yellow-100 text-yellow-700', card: 'hover:border-yellow-300 hover:bg-yellow-50/70', label: 'text-yellow-700' },
  pink: { icon: 'bg-pink-100 text-pink-700', card: 'hover:border-pink-300 hover:bg-pink-50/70', label: 'text-pink-700' },
  stone: { icon: 'bg-stone-100 text-stone-700', card: 'hover:border-stone-300 hover:bg-stone-50/70', label: 'text-stone-700' },
  slate: { icon: 'bg-slate-200 text-slate-700', card: 'hover:border-slate-400 hover:bg-slate-100', label: 'text-slate-700' },
};

const ErrorState = () => (
  <div role="alert" className="rounded-2xl border border-amber-200 bg-amber-50 px-6 py-8 text-center text-amber-950">
    <h3 className="font-black">الدليل غير متاح حاليًا</h3>
    <p className="mt-2 text-sm leading-7">تعذر الاتصال بخدمة الدليل العام. لم نستخدم بيانات محلية أو تجريبية بدلًا منها.</p>
  </div>
);

const ActivityCard: React.FC<{
  activity: PublicDirectoryActivity;
  expanded: boolean;
  onToggle: () => void;
  distanceKm?: number | null;
}> = ({ activity, expanded, onToggle, distanceKm = null }) => {
  const place = [activity.governorate, activity.markaz, activity.village].filter(Boolean).join(' · ');
  const [shareStatus, setShareStatus] = useState('');
  const handleShare = async () => {
    const url = buildPublicActivityShareUrl(window.location.href, activity);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: activity.name, text: activity.description || activity.name, url });
        setShareStatus('تم فتح خيارات مشاركة النشاط');
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setShareStatus('تم نسخ رابط النشاط');
      } else {
        setShareStatus('تعذر النسخ تلقائيًا على هذا المتصفح');
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setShareStatus('تعذرت مشاركة الرابط. حاول مرة أخرى.');
    }
  };

  return (
    <article id={`activity-${activity.id}`} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg">
      <button type="button" onClick={onToggle} aria-expanded={expanded} className="block w-full text-right">
        <div className="relative h-40 overflow-hidden bg-gradient-to-br from-slate-800 via-emerald-950 to-slate-900">
          {activity.coverUrl ? <img src={activity.coverUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-transparent" />
          <div className="absolute bottom-4 right-4 left-4 flex items-end gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white text-xl font-black text-slate-700 shadow-lg">
              {activity.logoUrl ? <img src={activity.logoUrl} alt="" loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : activity.name.slice(0, 1)}
            </div>
            <div className="min-w-0 flex-1 text-white">
              <h3 className="truncate text-base font-black">{activity.name}</h3>
              <p className="mt-1 truncate text-xs text-white/80">{activity.category}</p>
            </div>
            {activity.isVerified ? <span className="mb-1 flex shrink-0 items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-1 text-[10px] font-black text-emerald-950"><CheckCircle2 className="h-3 w-3" /> موثق</span> : null}
          </div>
        </div>
        <div className="space-y-2 p-4">
          {place ? <p className="flex items-center gap-1.5 text-xs font-bold text-slate-500"><MapPin className="h-3.5 w-3.5 text-emerald-600" />{place}</p> : null}
          {distanceKm !== null ? <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-700"><LocateFixed className="h-3.5 w-3.5" />يبعد حوالي {distanceKm.toLocaleString('ar-EG', { maximumFractionDigits: 1 })} كم</p> : null}
          {activity.description ? <p className="line-clamp-2 text-sm leading-6 text-slate-600">{activity.description}</p> : null}
          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-xs font-black text-emerald-700">{activity.isOfficialShowcase ? 'دليل المنصة' : activity.isFeatured ? 'نشاط مميز' : 'عرض التفاصيل'}</span>
            <span className="flex items-center gap-1 text-xs font-bold text-slate-400 transition-colors group-hover:text-emerald-700">الكتالوج والتفاصيل <ChevronLeft className="h-4 w-4" /></span>
          </div>
        </div>
      </button>
      {expanded ? (
        <div className="space-y-4 border-t border-slate-100 bg-slate-50/80 p-4">
          {activity.items.length ? (
            <div>
              <h4 className="mb-3 text-sm font-black text-slate-900">المنتجات والخدمات المنشورة</h4>
              <div className="space-y-2">
                {activity.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" className="h-12 w-12 rounded-lg object-cover" /> : <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><ShoppingBag className="h-5 w-5" /></div>}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-800">{item.name}</p>
                        {item.description ? <p className="line-clamp-2 text-[11px] leading-5 text-slate-500">{item.description}</p> : null}
                      </div>
                    </div>
                    <div className="shrink-0 text-left text-xs font-black text-slate-800">
                      {item.price === null ? 'السعر غير معلن' : `${item.price.toLocaleString('ar-EG')} ${item.currency}`}
                      {item.unit ? <p className="mt-1 text-[10px] font-medium text-slate-500">/ {item.unit}</p> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : <p className="rounded-xl bg-white p-4 text-xs leading-6 text-slate-500">لا يوجد كتالوج منشور لهذا النشاط حاليًا.</p>}
          {activity.address ? <p className="text-xs leading-6 text-slate-600">{activity.address}</p> : null}
          {activity.additionalContactPhones.length ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-500">أرقام إضافية:</span>
              {activity.additionalContactPhones.map((phone) => (
                <a key={phone} href={`tel:${phone.replace(/[^0-9+]/g, '')}`} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-700" dir="ltr">{phone}</a>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {activity.publicPhone ? <a href={`tel:${activity.publicPhone.replace(/[^0-9+]/g, '')}`} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700">اتصال</a> : null}
            {activity.whatsappUrl ? <a href={activity.whatsappUrl} target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">واتساب</a> : null}
            {activity.mapsUrl ? <a href={activity.mapsUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700">الموقع على الخريطة</a> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => void handleShare()} className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-black text-emerald-800 hover:bg-emerald-50">
              <Share2 className="h-4 w-4" /> مشاركة رابط النشاط
            </button>
            <span role="status" aria-live="polite" className="text-[11px] font-bold text-emerald-700">{shareStatus}</span>
          </div>
        </div>
      ) : null}
    </article>
  );
};

export const PublicDirectoryLanding: React.FC = () => {
  const [activities, setActivities] = useState<PublicDirectoryActivity[]>([]);
  const [loading, setLoading] = useState(isPublicDirectoryLaunchEnabled);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [specialty, setSpecialty] = useState('all');
  const [governorate, setGovernorate] = useState('all');
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);
  const [expandedId, setExpandedId] = useState('');
  const [activeSector, setActiveSector] = useState<string | null>(null);
  const [isOwnerPortalOpen, setIsOwnerPortalOpen] = useState(false);
  const [hasLoadedOwnerPortal, setHasLoadedOwnerPortal] = useState(false);
  const [isPlatformAdminVerified, setIsPlatformAdminVerified] = useState(false);
  const [isPlatformAdminConsoleOpen, setIsPlatformAdminConsoleOpen] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    let currentUserId = '';

    const verifyPlatformRoot = async (session: { user: { id: string; is_anonymous?: boolean } } | null) => {
      const userId = session?.user?.id || '';
      currentUserId = userId;
      if (!userId || session?.user?.is_anonymous) {
        setIsPlatformAdminVerified(false);
        setIsPlatformAdminConsoleOpen(false);
        return;
      }
      const { data, error } = await client.rpc('mnty_platform_admin_list_custom_roles');
      if (!active || currentUserId !== userId) return;
      const verified = isRegisteredPlatformAdminResult(data, error);
      setIsPlatformAdminVerified(verified);
      if (!verified) setIsPlatformAdminConsoleOpen(false);
    };

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        currentUserId = '';
        setIsPlatformAdminVerified(false);
        setIsPlatformAdminConsoleOpen(false);
        return;
      }
      if (currentUserId && currentUserId !== session.user.id) {
        setIsPlatformAdminVerified(false);
        setIsPlatformAdminConsoleOpen(false);
      }
      currentUserId = session.user.id;
      window.setTimeout(() => { void verifyPlatformRoot(session); }, 0);
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (active && !error && !currentUserId) void verifyPlatformRoot(data.session);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const sharedActivitySlug = useMemo(
    () => new URLSearchParams(window.location.search).get('activity') || '',
    [],
  );
  const requestedBranchId = useMemo(
    () => new URLSearchParams(window.location.search).get('branch_id') || '',
    [],
  );
  const sharedActivity = useMemo(
    () => sharedActivitySlug
      ? activities.find((activity) => activity.id === sharedActivitySlug || activity.slug === sharedActivitySlug) || null
      : null,
    [activities, sharedActivitySlug],
  );

  useEffect(() => {
    if (sharedActivity) setExpandedId(sharedActivity.id);
  }, [sharedActivity]);

  useEffect(() => {
    let active = true;
    if (!isPublicDirectoryLaunchEnabled) {
      setLoading(false);
      return () => { active = false; };
    }
    void fetchPublicDirectory(sharedActivitySlug ? { slug: sharedActivitySlug, branchId: requestedBranchId || undefined } : {}).then((rows) => {
      if (active) setActivities(rows);
    }).catch((error) => {
      console.warn('Public directory request failed:', error instanceof Error ? error.message : 'UNKNOWN');
      if (active) setFailed(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [sharedActivitySlug, requestedBranchId]);

  const selectedBranch = useMemo(
    () => sharedActivity?.branches.find((branch) => branch.id === sharedActivity.selectedBranchId) || null,
    [sharedActivity],
  );

  const categories = useMemo(
    () => Array.from(new Set(activities.map((activity) => activity.category).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar')),
    [activities],
  );
  const governorates = useMemo(
    () => Array.from(new Set(activities.map((activity) => activity.governorate).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar')),
    [activities],
  );
  const specialties = useMemo(
    () => Array.from(new Set(activities
      .filter((activity) => category === 'all' || activity.category === category)
      .map((activity) => activity.activitySpecialty)
      .filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar')),
    [activities, category],
  );
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ar');
    const sector = SECTORS.find((entry) => entry.id === activeSector);
    const matches = activities.filter((activity) => {
      if (category !== 'all' && activity.category !== category) return false;
      if (specialty !== 'all' && activity.activitySpecialty !== specialty) return false;
      if (governorate !== 'all' && activity.governorate !== governorate) return false;
      const haystack = buildPublicDirectorySearchText(activity);
      if (query && !haystack.includes(query)) return false;
      if (sector && !sector.keywords.some((word) => haystack.includes(word))) return false;
      return true;
    });
    return userLocation ? sortPublicDirectoryByDistance(matches, userLocation) : matches;
  }, [activities, category, specialty, governorate, search, activeSector, userLocation]);

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setSpecialty('all');
    setGovernorate('all');
    setActiveSector(null);
    setUserLocation(null);
    setLocationError('');
    setVisibleCount(20);
  };

  const requestNearby = () => {
    if (userLocation) {
      setUserLocation(null);
      setLocationError('');
      setVisibleCount(20);
      return;
    }
    if (!navigator.geolocation) {
      setLocationError('المتصفح لا يدعم تحديد الموقع الجغرافي.');
      return;
    }
    setIsLocating(true);
    setLocationError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setVisibleCount(20);
        setIsLocating(false);
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? 'لم تسمح بالوصول إلى موقعك. يمكنك متابعة تصفح جميع محافظات مصر.'
          : error.code === error.TIMEOUT
            ? 'استغرق تحديد الموقع وقتًا أطول من اللازم. حاول مرة أخرى.'
            : 'تعذر تحديد موقعك حاليًا. يمكنك متابعة تصفح جميع محافظات مصر.';
        setLocationError(message);
        setIsLocating(false);
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    );
  };

  const chooseSector = (id: string) => {
    setActiveSector((current) => current === id ? null : id);
    setVisibleCount(20);
    document.getElementById('public-activities')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (isPlatformAdminConsoleOpen && isPlatformAdminVerified) {
    return (
      <div lang="ar" dir="rtl" className="min-h-screen bg-slate-50">
        <div className="border-b border-slate-200 bg-white px-4 py-2">
          <div className="mx-auto max-w-7xl">
            <button type="button" onClick={() => setIsPlatformAdminConsoleOpen(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700">العودة إلى الدليل</button>
          </div>
        </div>
        <PlatformAdminConsole />
      </div>
    );
  }

  if (sharedActivitySlug) {
    if (loading) {
      return (
        <main lang="ar" dir="rtl" className="min-h-screen bg-slate-50 px-4 py-16 text-slate-800">
          <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 text-center text-sm font-bold text-slate-600 shadow-sm">جارٍ تحميل صفحة النشاط...</div>
        </main>
      );
    }
    if (failed || !sharedActivity) {
      return (
        <main lang="ar" dir="rtl" className="min-h-screen bg-slate-50 px-4 py-16 text-slate-800">
          <div className="mx-auto max-w-4xl rounded-2xl bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-black">النشاط غير متاح</h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">قد يكون النشاط غير منشور أو تم تغيير رابطه.</p>
            <a href={window.location.pathname} className="mt-6 inline-flex rounded-xl bg-emerald-700 px-5 py-3 text-sm font-black text-white">العودة إلى دليل الأنشطة</a>
          </div>
        </main>
      );
    }
    return (
      <main lang="ar" dir="rtl" className="min-h-screen bg-slate-50 px-4 py-8 text-slate-800">
        <div className="mx-auto max-w-5xl">
          <a href={window.location.pathname} className="inline-flex rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 shadow-sm hover:border-emerald-500 hover:text-emerald-700">العودة إلى دليل الأنشطة</a>
          <header className="mt-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
            <p className="text-xs font-black text-emerald-700">دليل الأنشطة {sharedActivity.category ? ` · ${sharedActivity.category}` : ''}{sharedActivity.activitySpecialty ? ` · ${sharedActivity.activitySpecialty}` : ''}</p>
            <h1 className="mt-3 text-2xl font-black text-slate-950 sm:text-3xl">{sharedActivity.name}</h1>
            {sharedActivity.description ? <p className="mt-3 max-w-3xl text-sm leading-8 text-slate-600">{sharedActivity.description}</p> : null}
            {selectedBranch ? <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700">الفرع المحدد: {selectedBranch.name}{selectedBranch.code ? ` · ${selectedBranch.code}` : ''}</p> : null}
          </header>
          {sharedActivity.branches.length > 1 ? (
            <nav aria-label="فروع النشاط" className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="mb-3 text-sm font-black text-slate-900">فروع النشاط</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {sharedActivity.branches.map((branch) => {
                  const active = branch.id === sharedActivity.selectedBranchId;
                  const href = buildPublicBranchShareUrl(window.location.href, sharedActivity, branch);
                  return (
                    <a key={branch.id} href={href} aria-current={active ? 'page' : undefined} className={`rounded-xl border p-4 transition ${active ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-slate-50 hover:border-emerald-400'}`}>
                      <span className="block text-sm font-black text-slate-900">{branch.name || 'فرع'}</span>
                      {branch.address ? <span className="mt-1 block text-xs leading-6 text-slate-600">{branch.address}</span> : null}
                      {branch.phoneDisplay ? <span className="mt-1 block text-xs font-bold text-slate-600">{branch.phoneDisplay}</span> : null}
                      {branch.googleMapsUrl ? <span className="mt-2 block text-xs font-black text-emerald-700">عرض الموقع على الخريطة</span> : null}
                    </a>
                  );
                })}
              </div>
            </nav>
          ) : null}
          <section className="mt-6" aria-label={`تفاصيل نشاط ${sharedActivity.name}`}>
            <ActivityCard activity={sharedActivity} expanded onToggle={() => setExpandedId(sharedActivity.id)} />
          </section>
        </div>
      </main>
    );
  }

  return (
    <div lang="ar" dir="rtl" className="min-h-screen bg-slate-50 text-slate-800">
      <div className="bg-slate-950 px-4 py-2 text-slate-300">
        <div className="mx-auto flex max-w-[1720px] flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-bold text-emerald-300"><Sparkles className="h-3 w-3" /> MantiqatiX · الدليل التجاري والخدمي في مصر</span>
            <span className="hidden md:inline text-slate-400">اكتشف الأنشطة والمنتجات والخدمات المنشورة للجمهور</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-slate-400"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> نشر البيانات بعد التحقق وموافقة أصحابها</span>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex max-w-[1720px] items-center justify-between gap-4 px-4 py-3 sm:px-7">
          <a href="#home" className="flex shrink-0 items-center gap-3">
            <img src={BRAND_LOGO} alt="شعار MantiqatiX" className="h-12 w-12 object-contain" />
            <span>
              <span className="block text-lg font-black tracking-tight text-slate-900">منطقتي <b className="rounded-md border border-amber-300 bg-amber-50 px-1.5 text-sm text-red-700">X</b></span>
              <span className="block text-[10px] font-bold text-slate-500">MantiqatiX Business & Catalogs</span>
            </span>
          </a>
          <nav className="hidden items-center gap-7 text-xs font-black text-slate-600 lg:flex">
            <a href="#home" className="transition hover:text-emerald-700">الرئيسية</a>
            <a href="#sectors" className="transition hover:text-emerald-700">القطاعات</a>
            <a href="#public-activities" className="transition hover:text-emerald-700">الأنشطة والكتالوجات</a>
            <a href="#publishing-policy" className="transition hover:text-emerald-700">ضوابط النشر</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => { setHasLoadedOwnerPortal(true); setIsOwnerPortalOpen(true); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-black text-slate-700 shadow-sm transition hover:border-emerald-300 hover:text-emerald-800 sm:px-4">
              <Store className="h-4 w-4" /> إدارة نشاطك
            </button>
            {isPlatformAdminVerified && <button type="button" onClick={() => setIsPlatformAdminConsoleOpen(true)} className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-black text-amber-900 shadow-sm transition hover:bg-amber-100 sm:px-4"><ShieldCheck className="h-4 w-4" /> إدارة المنصة</button>}
            <a href="#public-activities" className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-black text-white shadow-sm transition hover:bg-emerald-800 sm:px-4">
              <Search className="h-4 w-4" /> استكشف الدليل
            </a>
          </div>
        </div>
      </header>

      <main id="home">
        <section className="relative isolate overflow-hidden bg-gradient-to-bl from-slate-950 via-emerald-950 to-slate-900 text-white">
          <div className="pointer-events-none absolute -left-24 -top-32 h-96 w-96 rounded-full border border-emerald-300/10" />
          <div className="pointer-events-none absolute -left-10 -top-16 h-72 w-72 rounded-full border border-emerald-300/10" />
          <div className="pointer-events-none absolute -bottom-40 right-[38%] h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl" />
          <div className="mx-auto grid max-w-[1720px] items-center gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
            <div className="relative z-10">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-4 py-2 text-[11px] font-black text-emerald-200">
                <Sparkles className="h-4 w-4" /> دليلك لاكتشاف الأنشطة والخدمات في مصر
              </div>
              <h1 className="max-w-3xl text-3xl font-black leading-[1.35] tracking-tight sm:text-4xl lg:text-5xl">
                كل ما تبحث عنه من <span className="text-emerald-300">أنشطة ومنتجات وخدمات</span> في مكان واحد
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-8 text-slate-300 sm:text-base">
                اكتشف الأنشطة والكتالوجات التي أتاح أصحابها نشرها، وابحث حسب التخصص أو المحافظة أو اسم النشاط.
              </p>
              <div className="mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-white/15 bg-white p-2 shadow-2xl sm:flex-row">
                <label className="flex min-w-0 flex-1 items-center gap-3 px-3">
                  <Search className="h-5 w-5 shrink-0 text-emerald-700" />
                  <input value={search} onChange={(event) => { setSearch(event.target.value); setVisibleCount(20); }} placeholder="ابحث عن نشاط أو منتج أو خدمة..." aria-label="البحث في الدليل" className="h-12 w-full min-w-0 bg-transparent text-sm font-bold text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-400" />
                </label>
                <button type="button" onClick={() => document.getElementById('public-activities')?.scrollIntoView({ behavior: 'smooth' })} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-7 text-sm font-black text-white transition hover:bg-emerald-800">
                  ابحث الآن <ArrowLeft className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-bold text-slate-300">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-300" /> بيانات مصرح بنشرها</span>
                <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-emerald-300" /> تصفح حسب المحافظة</span>
                <span className="inline-flex items-center gap-1.5"><Store className="h-4 w-4 text-emerald-300" /> منتجات وخدمات الأنشطة</span>
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-xl">
              <div className="absolute -inset-4 rounded-[2rem] border border-emerald-300/15" />
              <div className="relative overflow-hidden rounded-[1.75rem] border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur-sm sm:p-7">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs font-bold text-emerald-200">MANTIQATIX DIRECTORY</p>
                    <h2 className="mt-1 text-xl font-black">دليل الأعمال والخدمات</h2>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-400 text-slate-950"><Compass className="h-6 w-6" /></div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    { value: '15', label: 'قطاع اقتصادي وخدمي' },
                    { value: 'مصر', label: 'نطاق الدليل' },
                    { value: 'بحث', label: 'حسب التخصص والموقع' },
                    { value: 'كتالوج', label: 'منتجات وخدمات منشورة' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl border border-white/10 bg-slate-950/35 p-4">
                      <p className="text-xl font-black text-white">{item.value}</p>
                      <p className="mt-1 text-[11px] leading-5 text-slate-300">{item.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-4">
                  <div className="flex items-center gap-2 text-sm font-black text-emerald-100"><ShieldCheck className="h-4 w-4" /> النشر بضوابط واضحة</div>
                  <p className="mt-2 text-xs leading-6 text-slate-300">لا تظهر بيانات الأنشطة أو الأسعار أو وسائل التواصل إلا وفق حالة النشر والموافقة المصرح بها.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-[1720px] gap-4 px-5 py-5 sm:grid-cols-3 sm:px-8">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-5 w-5" /></span><div><p className="text-sm font-black text-slate-900">بيانات معتمدة</p><p className="mt-0.5 text-[11px] text-slate-500">لا نعرض السجلات التجريبية</p></div></div>
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><ShoppingBag className="h-5 w-5" /></span><div><p className="text-sm font-black text-slate-900">كتالوجات الأنشطة</p><p className="mt-0.5 text-[11px] text-slate-500">المنتجات والخدمات المصرح بها</p></div></div>
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Megaphone className="h-5 w-5" /></span><div><p className="text-sm font-black text-slate-900">ظهور وإعلان</p><p className="mt-0.5 text-[11px] text-slate-500">مساحات مخصصة للأنشطة المعلنة رسميًا</p></div></div>
          </div>
        </section>

        <section id="sectors" className="mx-auto max-w-[1720px] scroll-mt-28 px-5 py-12 sm:px-8 lg:py-16">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-black text-emerald-700"><span className="h-1 w-7 rounded-full bg-emerald-600" /> استكشف حسب المجال</div>
              <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">دليل المجالات والقطاعات الاقتصادية</h2>
              <p className="mt-2 text-sm text-slate-500">اختر المجال لتصفية الأنشطة المنشورة ضمن البيانات المتاحة للجمهور.</p>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-800">15 قطاعًا</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {SECTORS.map(({ id, name, description, Icon, tone }) => {
              const toneClass = toneClasses[tone];
              const selected = activeSector === id;
              return (
                <button key={id} type="button" onClick={() => chooseSector(id)} aria-pressed={selected} className={`group flex min-h-32 flex-col items-start rounded-2xl border p-4 text-right transition-all duration-200 ${selected ? 'border-emerald-600 bg-emerald-50 shadow-md ring-2 ring-emerald-600/10' : `border-slate-200 bg-white ${toneClass.card}`}`}>
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${toneClass.icon}`}><Icon className="h-5 w-5" /></span>
                  <span className="mt-3 text-sm font-black text-slate-900">{name}</span>
                  <span className="mt-1 text-[11px] leading-5 text-slate-500">{description}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section id="public-activities" className="scroll-mt-28 border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-[1720px] px-5 py-12 sm:px-8 lg:py-16">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-black text-emerald-700"><span className="h-1 w-7 rounded-full bg-emerald-600" /> اكتشف بالقرب منك أو في أي محافظة</div>
                <h2 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">الأنشطة والخدمات المتاحة</h2>
                <p className="mt-2 text-sm text-slate-500">النتائج المعروضة تقتصر على الأنشطة التي سمح أصحابها بالنشر العام.</p>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500"><Store className="h-4 w-4 text-emerald-700" />{loading ? 'جارٍ تحميل الدليل' : failed ? 'تعذر تحميل النتائج' : `${filtered.length} نتيجة`}</div>
            </div>

            {!isPublicDirectoryLaunchEnabled ? (
              <div role="status" className="mb-7 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-right text-amber-950">
                <h3 className="flex items-center gap-2 text-sm font-black"><ShieldCheck className="h-4 w-4" /> واجهة الدليل العام جاهزة</h3>
                <p className="mt-2 text-sm leading-7">تم تجهيز واجهة الموقع. يجري استكمال التحقق من اتصال خدمة الدليل قبل عرض الأنشطة والكتالوجات الحقيقية. لن تظهر بيانات تجريبية أو أسعار أو وسائل تواصل غير معتمدة.</p>
              </div>
            ) : null}

            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 lg:flex-row lg:items-center">
              <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
                <Search className="h-4 w-4 shrink-0 text-emerald-700" />
                <input value={search} onChange={(event) => { setSearch(event.target.value); setVisibleCount(20); }} placeholder="بحث عن اسم نشاط أو تخصص أو محافظة..." aria-label="بحث الأنشطة" className="h-11 min-w-0 flex-1 bg-transparent text-xs font-bold text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-400" />
              </label>
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
                <Filter className="h-4 w-4 text-slate-400" />
                <select value={category} onChange={(event) => { setCategory(event.target.value); setSpecialty('all'); setVisibleCount(20); }} aria-label="اختيار النشاط" className="h-11 min-w-40 bg-transparent text-xs font-bold text-slate-700 outline-none">
                  <option value="all">كل الأنشطة</option>
                  {categories.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              {category !== 'all' && specialties.length > 0 ? (
                <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
                  <Filter className="h-4 w-4 text-slate-400" />
                  <select value={specialty} onChange={(event) => { setSpecialty(event.target.value); setVisibleCount(20); }} aria-label="اختيار التخصص" className="h-11 min-w-40 bg-transparent text-xs font-bold text-slate-700 outline-none">
                    <option value="all">كل تخصصات النشاط</option>
                    {specialties.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
              ) : null}
              <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3">
                <MapPin className="h-4 w-4 text-slate-400" />
                <select value={governorate} onChange={(event) => { setGovernorate(event.target.value); setVisibleCount(20); }} aria-label="تصفية المحافظة" className="h-11 min-w-40 bg-transparent text-xs font-bold text-slate-700 outline-none">
                  <option value="all">كافة المحافظات</option>
                  {governorates.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <button type="button" onClick={requestNearby} disabled={isLocating} aria-pressed={Boolean(userLocation)} className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-black transition disabled:cursor-wait disabled:opacity-60 ${userLocation ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'}`}>
                <LocateFixed className="h-4 w-4" />
                {isLocating ? 'جارٍ تحديد موقعك...' : userLocation ? 'إلغاء القرب مني' : 'قريب مني'}
              </button>
              {(search || category !== 'all' || specialty !== 'all' || governorate !== 'all' || activeSector || userLocation) ? <button type="button" onClick={resetFilters} className="h-11 rounded-xl px-4 text-xs font-black text-rose-700 transition hover:bg-rose-50">مسح الفلاتر</button> : null}
            </div>
            {locationError ? <p role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-900">{locationError}</p> : null}
            {userLocation ? <p role="status" className="mb-5 text-xs font-bold text-emerald-800">يتم ترتيب الأنشطة التي نشرت مواقع فروعها المصرح بها من الأقرب إلى الأبعد دون تحديد نطاق مسافة ثابت.</p> : null}

            {activeSector ? (
              <div className="mb-5 flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3 text-xs">
                <span className="font-black text-emerald-900">التصفية حسب: {SECTORS.find((sector) => sector.id === activeSector)?.name}</span>
                <button type="button" onClick={() => setActiveSector(null)} className="font-black text-emerald-800 hover:underline">إلغاء التصفية</button>
              </div>
            ) : null}

            {loading ? <div role="status" className="rounded-2xl border border-slate-200 bg-slate-50 py-16 text-center text-sm font-bold text-slate-500">جارٍ تحميل الأنشطة المنشورة...</div> : null}
            {failed && !loading ? <ErrorState /> : null}
            {!loading && !failed && isPublicDirectoryLaunchEnabled && filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm"><Store className="h-7 w-7" /></div>
                <h3 className="mt-4 text-base font-black text-slate-800">{userLocation ? 'لا توجد أنشطة لديها مواقع فروع منشورة بموافقة موثقة' : 'لا توجد أنشطة منشورة مطابقة حاليًا'}</h3>
                <p className="mt-2 text-sm text-slate-500">{userLocation ? 'يمكنك إلغاء وضع قريب مني لمتابعة تصفح جميع الأنشطة المنشورة في مصر.' : 'جرّب تغيير كلمات البحث أو اختيار محافظة أو تخصص آخر.'}</p>
                <button type="button" onClick={resetFilters} className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-black text-white hover:bg-slate-700">عرض كل النتائج</button>
              </div>
            ) : null}
            {!loading && !failed && filtered.length > 0 ? (
              <>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {filtered.slice(0, visibleCount).map((activity) => (
                    <ActivityCard key={activity.id} activity={activity} expanded={expandedId === activity.id} distanceKm={userLocation ? getPublicActivityDistanceKm(activity, userLocation) : null} onToggle={() => setExpandedId((current) => current === activity.id ? '' : activity.id)} />
                  ))}
                </div>
                {visibleCount < filtered.length ? <div className="mt-8 text-center"><button type="button" onClick={() => setVisibleCount((count) => count + 20)} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-7 py-3 text-xs font-black text-slate-800 shadow-sm transition hover:border-emerald-500 hover:text-emerald-700">عرض المزيد من الأنشطة <ChevronDown className="h-4 w-4" /></button></div> : null}
              </>
            ) : null}
          </div>
        </section>

        <section id="publishing-policy" className="mx-auto max-w-[1720px] px-5 py-12 sm:px-8 lg:py-16">
          <div className="grid gap-6 overflow-hidden rounded-3xl bg-gradient-to-l from-slate-950 via-slate-900 to-emerald-950 p-6 text-white sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-black text-emerald-300"><ShieldCheck className="h-4 w-4" /> سياسة الدليل العام</div>
              <h2 className="text-xl font-black sm:text-2xl">ثقة أصحاب الأنشطة وخصوصية بياناتهم أولاً</h2>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">لا نعرض بيانات تجريبية. تُعرض بيانات النشاط والكتالوج فقط بعد التحقق من مصدرها وموافقة صاحب النشاط، وتظهر الأسعار ووسائل التواصل وفق صلاحيات النشر والموافقة الموثقة.</p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-xs font-bold text-emerald-100"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" /> دليل عام آمن للزوار وأصحاب الأنشطة</div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1720px] flex-col items-center justify-between gap-4 px-5 py-7 text-center sm:flex-row sm:px-8 sm:text-right">
          <div className="flex items-center gap-3">
            <img src={BRAND_LOGO} alt="" className="h-10 w-10 object-contain" />
            <div><p className="text-sm font-black text-slate-900">MantiqatiX · منطقتي X</p><p className="mt-1 text-[10px] font-bold text-slate-500">الدليل التجاري والخدمي والكتالوجات العامة</p></div>
          </div>
          <p className="text-[11px] text-slate-400">جميع الحقوق محفوظة © {new Date().getFullYear()} MantiqatiX</p>
        </div>
      </footer>
      {hasLoadedOwnerPortal ? (
        <React.Suspense
          fallback={isOwnerPortalOpen ? (
            <div role="status" className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4">
              <div className="rounded-2xl bg-white px-5 py-4 text-sm font-bold text-slate-700 shadow-xl">
                جارٍ تحميل لوحة إدارة النشاط...
              </div>
            </div>
          ) : null}
        >
          <LazyPublicOwnerPortal isOpen={isOwnerPortalOpen} onClose={() => setIsOwnerPortalOpen(false)} />
        </React.Suspense>
      ) : null}
    </div>
  );
};
