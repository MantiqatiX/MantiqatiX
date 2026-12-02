import {createRoot} from 'react-dom/client';
import './index.css';
import {initPublicAnalytics} from './lib/publicAnalytics';

const PublicPagesLaunchGate = () => (
  <main
    lang="ar"
    dir="rtl"
    className="min-h-screen flex items-center justify-center bg-slate-950 px-5 py-12 text-white"
  >
    <section className="w-full max-w-2xl rounded-3xl border border-white/10 bg-white/[0.04] p-7 text-center shadow-2xl sm:p-12">
      <p className="mb-4 text-xs font-bold tracking-[0.18em] text-emerald-300">
        MANTIQATIX · الدليل العام
      </p>
      <h1 className="mb-5 text-3xl font-black leading-tight sm:text-4xl">
        الدليل العام قيد التجهيز
      </h1>
      <p className="mx-auto max-w-xl text-sm leading-8 text-slate-300 sm:text-base">
        نعمل على ربط الموقع ببيانات الأنشطة والكتالوجات المصرح بنشرها بعد التحقق من مصدرها وموافقة أصحابها.
      </p>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-8 text-slate-400">
        لن نعرض بيانات تجريبية أو أسعاراً أو وسائل تواصل غير معتمدة على الموقع العام.
      </p>
      <div className="mt-8 border-t border-white/10 pt-5 text-xs text-slate-500">
        نسخة المعاينة والتطوير منفصلة عن الموقع العام.
      </div>
    </section>
  </main>
);

const root = document.getElementById('root');
if (!root) {
  throw new Error('PUBLIC_PAGES_ROOT_MISSING');
}
createRoot(root).render(<PublicPagesLaunchGate />);
initPublicAnalytics();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const appBasePath = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${appBasePath}sw.js`, {scope: appBasePath}).catch(() => {
      // Optional on browsers or environments that block service workers.
    });
  });
}
