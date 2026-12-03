# GitHub Pages source configuration blocker — 2026-12-04

## Observed production failure

The public URL `https://mantiqatix.github.io/mantiqatiX/` returned HTTP 200, but the page did not boot. A Playwright trace captured on 2026-12-03 22:38 UTC showed:

- deployed HTML contained `<script type="module" src="/src/main.tsx">`;
- the browser requested `https://mantiqatix.github.io/src/main.tsx`;
- GitHub Pages returned HTTP 404 for that source TSX path;
- the app displayed its boot-failure fallback instead of the public directory.

The same workflow's Vite build artifact was correct: its `index.html` referenced `/mantiqatiX/assets/index-Bva2YmHm.js` and `/mantiqatiX/assets/index-BniczRTE.css`, and those files existed inside the `github-pages` artifact.

## Root cause

Two Pages deployment pipelines are active on pushes to `main`:

1. `.github/workflows/deploy-github-pages.yml` builds the Vite `dist/` artifact and deploys it through `actions/deploy-pages`.
2. GitHub's automatic `pages build and deployment` workflow runs Jekyll against the repository branch root. Its logs show `Build with Jekyll`, not the Vite `dist/` artifact.

The public site served the branch-root `index.html` (source TSX entry) rather than the Vite artifact. The workflow's previous smoke test checked only HTTP 200 and the presence of `id="root"`, so the broken shell passed.

## Required repository setting

In GitHub repository Settings → Pages → Build and deployment:

- change **Source** from **Deploy from a branch** to **GitHub Actions**;
- retain `.github/workflows/deploy-github-pages.yml` as the sole production deployment workflow;
- do not configure a branch/folder source alongside the Actions deployment.

The available repository connector can inspect Actions and repository files but cannot change this Pages setting. A repository administrator must perform the setting change.

## Code-side prevention

This PR adds a deployed-asset smoke check that:
- rejects `/src/main.tsx` and `/src/public-pages.tsx`;
- rejects unresolved `%BASE_URL%` placeholders;
- requires built JS and CSS under `/mantiqatiX/assets/`;
- fetches every referenced JS/CSS asset and checks HTTP status and content type.

After the Pages setting is changed, run a new main deployment and the P6 browser acceptance test. Do not mark the website launch-ready until the browser shows the public directory rather than the boot fallback.

## Release boundary

This PR does not change the Pages repository setting and does not deploy Production. It makes the existing deployment workflow fail when the wrong Pages source serves the canonical URL.
