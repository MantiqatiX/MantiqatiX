const DEMO_STABLE_HOSTS = new Set([
  "mnti-demo.vercel.app",
  "mnti-demo-islamnagy2022-6503.vercel.app",
]);
const DEMO_PREVIEW_HOST_PATTERN = /^mnti-demo-[a-z0-9-]+-islamnagy2022-6503\.vercel\.app$/;

export const isAllowedMantiqatiXDemoVercelOrigin = (origin) => {
  if (typeof origin !== "string" || !origin || origin.length > 300) return false;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:" || url.origin !== origin || url.username || url.password || url.port) return false;
    const hostname = url.hostname.toLowerCase();
    return DEMO_STABLE_HOSTS.has(hostname) || DEMO_PREVIEW_HOST_PATTERN.test(hostname);
  } catch {
    return false;
  }
};
