import { createRoot } from 'react-dom/client';
import { PublicDirectoryLanding } from './components/public/PublicDirectoryLanding';
import './index.css';
import './mantiqatix-theme.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('PUBLIC_PAGES_ROOT_MISSING');
}
createRoot(root).render(<PublicDirectoryLanding />);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const appBasePath = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${appBasePath}sw.js`, { scope: appBasePath }).catch(() => {
      // Optional on browsers or environments that block service workers.
    });
  });
}
