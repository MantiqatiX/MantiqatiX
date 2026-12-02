import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initPublicAnalytics} from './lib/publicAnalytics';

// Tier-1 Google Maps Platform quota & auth listener at module root
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    origConsoleError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

createRoot(document.getElementById('root')!).render(<App />);
initPublicAnalytics();

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const appBasePath = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${appBasePath}sw.js`, {scope: appBasePath}).catch(() => {
      // Service worker registration optional in restricted iframe environments
    });
  });
}
