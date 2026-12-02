import React, { useEffect, useMemo, useState } from 'react';
import {
  fetchPublicDirectory,
  isPublicDirectoryLaunchEnabled,
  type PublicDirectoryActivity,
} from '../../lib/publicPagesDirectory';

const Gate = () => (
  <main lang="ar" dir="rtl" className="min-h-screen flex items-center justify-center bg-slate-950 px-5 py-12 text-white">
    <section className="w-full max-w-2xl rounded-3xl border border-white/10 bg-white/[0.04] p-7 text-center shadow-2xl sm:p-12">
      <p className="mb-4 text-xs font-bold tracking-[0.18em] text-emerald-300">MANTIQATIX · الدليل العام</p>
      <h1 className="mb-5 text-3xl font-black leading-tight sm:text-4xl">الدليل العام قيد التجهيز</h1>
      <p className="mx-auto max-w-xl text-sm leading-8 text-slate-300 sm:text-base">
        نجهز عرض الأنشطة والكتالوجات التي تم اعتماد نشرها من أصحابها والتحقق من مصدر بياناتها.
      </p>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-8 text-slate-400">
        لن نعرض بيانات تجريبية أو أسعاراً أو وسائل تواصل غير مصرح بها.
      </p>
      <div className="mt-8 border-t border-white/10 pt-5 text-xs text-slate-500">نسخة المعاينة والتطوير منفصلة عن الموقع العام.</div>
    </section>
  </main>
);

const ErrorState = () => (
  <section role="alert" className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-amber-950">
    <h2 className="text-lg font-black">الدليل غير متاح حاليًا</h2>
    <p className="mt-2 text-sm leading-7">تعذر الاتصال بخدمة الدليل العام. لم نستخدم بيانات محلية أو تجريبية بدلًا منها.</p>
  </section>
);

const ActivityCard: React.FC<{
  activity: PublicDirectoryActivity;
  expanded: boolean;
  onToggle: () => void;
}> = ({ activity, expanded, onToggle }) => {
  const place = [activity.governorate, activity.markaz, activity.village].filter(Boolean).join(' · ');
  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="relative h-36 bg-slate-100">
        {activity.coverUrl ? (
          <img src={activity.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
        <div className="absolute bottom-3 right-4 left-4 flex items-end justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white bg-white text-xl font-black text-slate-700 shadow">
              {activity.logoUrl ? <img src={activity.logoUrl} alt="" loading="lazy" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : activity.name.slice(0, 1)}
            </div>
            <div className="min-w-0 text-white">
              <h2 className="truncate text-base font-black drop-shadow">{activity.name}</h2>
              <p className="truncate text-xs text-white/85">{activity.category}</p>
            </div>
          </div>
          {activity.isVerified ? <span className="shrink-0 rounded-full bg-emerald-400 px-2.5 py-1 text-[10px] font-black text-slate-950">موثق</span> : null}
        </div>
      </div>

      <div className="space-y-3 p-4">
        {place ? <p className="text-xs font-bold text-slate-500">{place}</p> : null}
        {activity.description ? <p className="text-sm leading-7 text-slate-700">{activity.description}</p> : null}
        <div className="flex flex-wrap gap-2">
          {activity.isOfficialShowcase ? <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold text-indigo-700">دليل المنصة</span> : null}
          {activity.isFeatured ? <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700">نشاط مميز</span> : null}
        </div>
        <button type="button" aria-expanded={expanded} onClick={onToggle} className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-white transition hover:bg-slate-700">
          {expanded ? 'إخفاء التفاصيل' : 'عرض النشاط والكتالوج'}
        </button>
        {expanded ? (
          <div className="space-y-4 border-t border-slate-100 pt-4">
            {activity.items.length ? (
              <div>
                <h3 className="mb-3 text-sm font-black text-slate-900">المنتجات والخدمات المنشورة</h3>
                <div className="space-y-2">
                  {activity.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" className="h-12 w-12 rounded-lg object-cover" /> : null}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">{item.name}</p>
                          {item.description ? <p className="line-clamp-2 text-[11px] leading-5 text-slate-500">{item.description}</p> : null}
                        </div>
                      </div>
                      <div className="shrink-0 text-left text-xs font-black text-slate-800">
                        {item.price === null ? 'السعر عند الطلب' : `${item.price.toLocaleString('ar-EG')} ${item.currency}`}
                        {item.unit ? <p className="mt-1 text-[10px] font-medium text-slate-500">/ {item.unit}</p> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-500">لا يوجد كتالوج منشور لهذا النشاط حاليًا.</p>
            )}
            {activity.address ? <p className="text-xs leading-6 text-slate-600">{activity.address}</p> : null}
            <div className="flex flex-wrap gap-2">
              {activity.publicPhone ? <a href={`tel:${activity.publicPhone.replace(/[^0-9+]/g, '')}`} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">اتصال</a> : null}
              {activity.whatsappUrl ? <a href={activity.whatsappUrl} target="_blank" rel="noreferrer" className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white">واتساب</a> : null}
              {activity.mapsUrl ? <a href={activity.mapsUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">الموقع على الخريطة</a> : null}
            </div>
          </div>
        ) : null}
      </div>
    </article>
  );
};

export const PublicDirectoryLanding: React.FC = () => {
  const [activities, setActivities] = useState<PublicDirectoryActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [visibleCount, setVisibleCount] = useState(20);
  const [expandedId, setExpandedId] = useState('');

  useEffect(() => {
    let active = true;
    if (!isPublicDirectoryLaunchEnabled) {
      setLoading(false);
      return () => { active = false; };
    }
    void fetchPublicDirectory().then((rows) => {
      if (active) setActivities(rows);
    }).catch((error) => {
      console.warn('Public directory request failed:', error instanceof Error ? error.message : 'UNKNOWN');
      if (active) setFailed(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(activities.map((activity) => activity.category).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar')),
    [activities],
  );
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('ar');
    return activities.filter((activity) => {
      if (category !== 'all' && activity.category !== category) return false;
      if (!query) return true;
      return [activity.name, activity.category, activity.description, activity.governorate, activity.markaz, activity.village]
        .join(' ').toLocaleLowerCase('ar').includes(query);
    });
  }, [activities, category, search]);

  if (!isPublicDirectoryLaunchEnabled) return <Gate />;

  return (
    <main lang="ar" dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-950 px-5 py-12 text-white sm:py-16">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-black tracking-[0.2em] text-emerald-300">MANTIQATIX</p>
          <h1 className="mt-3 text-3xl font-black sm:text-5xl">دليل الأنشطة والخدمات في مصر</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">اعثر على الأنشطة والمنتجات والخدمات التي اختار أصحابها إتاحتها للجمهور.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-[1fr_240px]">
            <input aria-label="ابحث عن نشاط أو خدمة" value={search} onChange={(event) => { setSearch(event.target.value); setVisibleCount(20); }} placeholder="ابحث بالاسم أو التخصص أو المحافظة..." className="w-full rounded-2xl border border-white/20 bg-white px-4 py-3 text-sm text-slate-900 outline-none ring-emerald-400 placeholder:text-slate-400 focus:ring-2" />
            <select aria-label="تصفية حسب التخصص" value={category} onChange={(event) => { setCategory(event.target.value); setVisibleCount(20); }} className="rounded-2xl border border-white/20 bg-white px-4 py-3 text-sm text-slate-900 outline-none">
              <option value="all">كل التخصصات</option>
              {categories.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
          {!loading && !failed ? <p className="mt-4 text-xs text-slate-400">عدد الأنشطة المتاحة للجمهور: {activities.length}</p> : null}
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
        {loading ? <div role="status" className="py-16 text-center text-sm font-bold text-slate-500">جارٍ تحميل الدليل العام...</div> : null}
        {failed && !loading ? <ErrorState /> : null}
        {!loading && !failed && filtered.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm leading-7 text-slate-500">
            لا توجد أنشطة مطابقة حاليًا ضمن البيانات المصرح بنشرها.
          </div>
        ) : null}
        {!loading && !failed && filtered.length > 0 ? (
          <>
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-black">الأنشطة المنشورة</h2>
              <span className="text-xs font-bold text-slate-500">{filtered.length} نتيجة</span>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.slice(0, visibleCount).map((activity) => (
                <ActivityCard key={activity.id} activity={activity} expanded={expandedId === activity.id} onToggle={() => setExpandedId((current) => current === activity.id ? '' : activity.id)} />
              ))}
            </div>
            {visibleCount < filtered.length ? (
              <div className="mt-8 text-center">
                <button type="button" onClick={() => setVisibleCount((count) => count + 20)} className="rounded-2xl border border-slate-300 bg-white px-7 py-3 text-sm font-black text-slate-800 shadow-sm hover:bg-slate-100">عرض المزيد</button>
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      <footer className="border-t border-slate-200 bg-white px-5 py-7 text-center text-xs text-slate-500">MantiqatiX · دليل الأنشطة والخدمات</footer>
    </main>
  );
};
