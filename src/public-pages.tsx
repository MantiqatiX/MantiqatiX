import React from 'react';
import { createRoot } from 'react-dom/client';
import { PublicDirectoryLanding } from './components/public/PublicDirectoryLanding';
import './index.css';
import './mantiqatix-theme.css';

class PublicEntryErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('MantiqatiX public landing render failed:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main dir="rtl" lang="ar" className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center text-slate-900">
          <section role="alert" className="max-w-lg rounded-2xl border border-amber-200 bg-white p-7 shadow-lg">
            <h1 className="text-xl font-black">تعذر عرض الدليل حاليًا</h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">حدث خطأ أثناء تشغيل الواجهة. حدّث الصفحة، وإذا تكرر الخطأ أرسل لقطة شاشة.</p>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const root = document.getElementById('root');
if (!root) {
  throw new Error('PUBLIC_PAGES_ROOT_MISSING');
}
createRoot(root).render(
  <PublicEntryErrorBoundary>
    <PublicDirectoryLanding />
  </PublicEntryErrorBoundary>,
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const appBasePath = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${appBasePath}sw.js`, { scope: appBasePath }).catch(() => {
      // Optional on browsers or environments that block service workers.
    });
  });
}
