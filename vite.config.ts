import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const GITHUB_PAGES_SITE_URL = 'https://mantiqatix.github.io/mantiqatiX/';
const GITHUB_PAGES_OG_IMAGE = `${GITHUB_PAGES_SITE_URL}assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png`;
const PUBLIC_DIRECTORY_DESCRIPTION =
  'MantiqatiX دليل للأنشطة والخدمات والكتالوجات العامة في مصر. تظهر البيانات بعد التحقق من مصدرها والتأكد من السماح بنشرها.';

const githubPagesHtmlPlugin = {
  name: 'mantiqatix-github-pages-public-entry',
  enforce: 'pre' as const,
  transformIndexHtml: {
    order: 'pre' as const,
    handler(html: string) {
      const expectedEntry = 'src="/src/main.tsx"';
      const expectedOgImage =
        '<meta property="og:image" content="%BASE_URL%assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png" />';
      if (!html.includes(expectedEntry)) {
        throw new Error('PUBLIC_PAGES_ENTRY_TRANSFORM_FAILED: expected the main application entry in index.html.');
      }
      if (!html.includes(expectedOgImage)) {
        throw new Error('PUBLIC_PAGES_OG_IMAGE_SOURCE_MISSING: expected the approved MantiqatiX brand image in index.html.');
      }
      const socialMetadata = [
        `<link rel="canonical" href="${GITHUB_PAGES_SITE_URL}" />`,
        '<meta name="robots" content="index,follow,max-image-preview:large" />',
        '<meta name="googlebot" content="index,follow,max-image-preview:large" />',
        '<meta property="og:site_name" content="MantiqatiX" />',
        '<meta property="og:locale" content="ar_EG" />',
        `<meta property="og:url" content="${GITHUB_PAGES_SITE_URL}" />`,
        '<meta property="og:image:secure_url" content="' + GITHUB_PAGES_OG_IMAGE + '" />',
        '<meta property="og:image:type" content="image/png" />',
        '<meta property="og:image:alt" content="شعار MantiqatiX — الدليل العام للأنشطة والخدمات في مصر" />',
        '<meta name="twitter:title" content="MantiqatiX - الدليل العام للأنشطة والخدمات" />',
        `<meta name="twitter:description" content="${PUBLIC_DIRECTORY_DESCRIPTION}" />`,
        `<meta name="twitter:image" content="${GITHUB_PAGES_OG_IMAGE}" />`,
        '<meta name="twitter:image:alt" content="شعار MantiqatiX — الدليل العام للأنشطة والخدمات في مصر" />',
        `<script type="application/ld+json">${JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'MantiqatiX',
          url: GITHUB_PAGES_SITE_URL,
          description: PUBLIC_DIRECTORY_DESCRIPTION,
          inLanguage: 'ar-EG',
        })}</script>`,
      ].join('\n    ');

      return html
        .replace(expectedEntry, 'src="/src/public-pages.tsx"')
        .replace(expectedOgImage, `<meta property="og:image" content="${GITHUB_PAGES_OG_IMAGE}" />`)
        .replace('</head>', `${socialMetadata}\n  </head>`);
    },
  },
};

export default defineConfig(() => {
  return {
    // GitHub Pages serves this repository under /mantiqatiX/; local and Vercel builds stay at /.
    base: process.env.GITHUB_PAGES === 'true' ? '/mantiqatiX/' : '/',
    plugins: [
      ...(process.env.GITHUB_PAGES === 'true'
        ? [githubPagesHtmlPlugin]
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
