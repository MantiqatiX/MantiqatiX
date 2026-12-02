import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    // GitHub Pages serves this repository under /mantiqatiX/; local and Vercel builds stay at /.
    base: process.env.GITHUB_PAGES === 'true' ? '/mantiqatiX/' : '/',
    plugins: [
      ...(process.env.GITHUB_PAGES === 'true'
        ? [{
            name: 'mantiqatix-github-pages-public-entry',
            transformIndexHtml(html: string) {
              return html.replace(
                'src="/src/main.tsx"',
                'src="/src/public-pages.tsx"',
              );
            },
          }]
        : []),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'recharts'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
