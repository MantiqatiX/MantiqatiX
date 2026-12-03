import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const report = {
  baseUrl: process.env.P6_BASE_URL || "",
  startedAt: new Date().toISOString(),
  desktop: null,
  mobile: null,
  accessibility: null,
  checks: [],
};

function record(name, detail = {}) {
  report.checks.push({ name, ...detail });
}

async function bindCanonicalOriginToLocalPages(context) {
  if (process.env.P6_LOCAL_PREVIEW !== "true") return;
  await context.route("https://mantiqatix.github.io/mantiqatiX/**", async (route) => {
    const request = route.request();
    const requestUrl = new URL(request.url());
    const previewPort = process.env.P6_PREVIEW_PORT || "4173";
    const localUrl = new URL(requestUrl.pathname + requestUrl.search, `http://127.0.0.1:${previewPort}`);
    try {
      const response = await fetch(localUrl, {
        method: request.method() === "HEAD" ? "HEAD" : "GET",
      });
      const body = request.method() === "HEAD"
        ? undefined
        : Buffer.from(await response.arrayBuffer());
      await route.fulfill({
        status: response.status,
        headers: {
          "content-type": response.headers.get("content-type") || "application/octet-stream",
          "cache-control": "no-store",
          "x-content-type-options": "nosniff",
        },
        body,
      });
    } catch {
      await route.abort("failed");
    }
  });
}

async function capturePerformance(page) {
  return page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0];
    const metrics = window.__p6Perf || {};
    return {
      domContentLoadedMs: navigation ? Math.round(navigation.domContentLoadedEventEnd) : null,
      loadEventMs: navigation ? Math.round(navigation.loadEventEnd) : null,
      largestContentfulPaintMs: metrics.lcp ? Math.round(metrics.lcp) : null,
      cumulativeLayoutShift: Number((metrics.cls || 0).toFixed(4)),
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    };
  });
}

test("production public directory desktop, mobile, accessibility and performance", async ({ browser }) => {
  test.setTimeout(120_000);
  const baseUrl = process.env.P6_BASE_URL;
  expect(baseUrl, "P6_BASE_URL must be set to the deployed canonical Pages URL").toBeTruthy();

  const desktopContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  await bindCanonicalOriginToLocalPages(desktopContext);
  const desktop = await desktopContext.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const failedRequests = [];
  const scriptResponses = [];
  const directoryResponses = [];
  desktop.on("pageerror", (error) => pageErrors.push(error.message));
  desktop.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  desktop.on("requestfailed", (request) => {
    failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText || "UNKNOWN",
    });
  });
  desktop.on("response", (response) => {
    if (response.url().includes("/functions/v1/public-catalog-directory")) {
      directoryResponses.push({ status: response.status(), url: response.url() });
    }
    if (response.request().resourceType() === "script") {
      scriptResponses.push({ status: response.status(), url: response.url() });
    }
  });
  await desktop.addInitScript(() => {
    window.__p6Perf = { lcp: 0, cls: 0 };
    try {
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          window.__p6Perf.lcp = entry.startTime;
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          if (!entry.hadRecentInput) window.__p6Perf.cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      // The browser may not expose one of the optional performance observers.
    }
  });

  const response = await desktop.goto(baseUrl, { waitUntil: "load" });
  expect(response?.status(), "The canonical directory page must return HTTP 200").toBe(200);
  const initialPageSnapshot = await desktop.evaluate(() => ({
    href: window.location.href,
    origin: window.location.origin,
    pathname: window.location.pathname,
    baseURI: document.baseURI,
    title: document.title,
    bodyText: (document.body?.innerText || "").slice(0, 5000),
    rootText: (document.getElementById("root")?.innerText || "").slice(0, 5000),
    rootHtml: (document.getElementById("root")?.innerHTML || "").slice(0, 2500),
    scripts: Array.from(document.scripts).map((script) => script.src || "inline"),
    readyState: document.readyState,
  }));
  if (process.env.P6_LOCAL_PREVIEW === "true") {
    expect(initialPageSnapshot.origin).toBe("https://mantiqatix.github.io");
    expect(initialPageSnapshot.pathname).toBe("/mantiqatiX/");
  }
  console.log("P6_INITIAL_PAGE_SNAPSHOT=" + JSON.stringify(initialPageSnapshot));
  console.log("P6_INITIAL_BROWSER_DIAGNOSTICS=" + JSON.stringify({ pageErrors, consoleErrors, failedRequests, scriptResponses }));
  const entryScriptPath = initialPageSnapshot.scripts.find((value) => value !== "inline") || "";
  const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
  const expectedAssetPrefix = new URL("assets/", normalizedBaseUrl).toString();
  expect(entryScriptPath.startsWith(expectedAssetPrefix), "The app must load its built JavaScript bundle under the configured base path").toBe(true);
  expect(/\.js(?:\?.*)?$/.test(entryScriptPath), "The app entry must be a compiled JavaScript asset, not a TypeScript source path").toBe(true);
  const bootFailure = desktop.getByRole("heading", { name: "تعذر تشغيل واجهة منطقتي X" });
  if (await bootFailure.count()) {
    throw new Error(`PUBLIC_PAGES_BOOT_FAILURE: entry=${entryScriptPath}; failedRequests=${JSON.stringify(failedRequests)}; scriptResponses=${JSON.stringify(scriptResponses)}`);
  }
  await expect(desktop.getByRole("heading", { name: "الأنشطة والخدمات المتاحة" })).toBeVisible();

  const cards = desktop.locator('article[id^="activity-"]');
  await expect(cards.first(), "The read-only live directory should expose approved records").toBeVisible({ timeout: 30_000 });
  const initialCount = await cards.count();
  expect(initialCount).toBeGreaterThan(0);
  expect(initialCount).toBeLessThanOrEqual(20);

  const apiResponse = directoryResponses.find((entry) => entry.status === 200);
  expect(apiResponse, "The page must successfully load its public Supabase directory API").toBeTruthy();

  const firstCard = cards.first();
  const firstName = (await firstCard.locator("h3").innerText()).trim();
  expect(firstName.length).toBeGreaterThan(0);

  const search = desktop.getByRole("textbox", { name: "بحث الأنشطة" });
  await search.fill(firstName);
  const matchingCard = desktop.locator('article[id^="activity-"]').filter({ hasText: firstName });
  await expect(matchingCard.first()).toBeVisible();
  record("search", { matchedActivity: firstName });

  await search.fill("");
  await expect(cards).toHaveCount(initialCount);

  const moreButton = desktop.getByRole("button", { name: /عرض المزيد من الأنشطة/ });
  if (await moreButton.count()) {
    const before = await cards.count();
    await moreButton.click();
    await expect(cards).not.toHaveCount(before);
    record("pagination", { before, after: await cards.count() });
  } else {
    record("pagination", { visibleCount: initialCount, totalBelowTwenty: true });
  }

  const expandable = cards.first().locator("button").first();
  await expandable.click();
  await expect(expandable).toHaveAttribute("aria-expanded", "true");
  record("activity_expansion", { firstActivity: firstName });

  const desktopMetrics = await capturePerformance(desktop);
  report.desktop = { ...desktopMetrics, initialActivityCards: initialCount, apiStatus: apiResponse.status };
  expect(desktopMetrics.documentWidth).toBeLessThanOrEqual(desktopMetrics.viewportWidth + 1);
  expect(desktopMetrics.domContentLoadedMs).toBeLessThan(12_000);
  expect(desktopMetrics.loadEventMs).toBeLessThan(15_000);
  expect(desktopMetrics.largestContentfulPaintMs, "Desktop LCP must be measured").not.toBeNull();
  expect(desktopMetrics.largestContentfulPaintMs).toBeLessThan(5_000);
  expect(desktopMetrics.cumulativeLayoutShift).toBeLessThan(0.1);
  expect(pageErrors, "The desktop page must not emit uncaught JavaScript errors").toEqual([]);

  await desktop.addScriptTag({ path: path.resolve("node_modules/axe-core/axe.min.js") });
  const axeResult = await desktop.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return {
      violations: result.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        help: violation.help,
        helpUrl: violation.helpUrl,
        nodes: violation.nodes.map((node) => ({
          target: node.target,
          html: node.html,
          failureSummary: node.failureSummary,
          checks: [...node.any, ...node.all, ...node.none].map((check) => ({
            id: check.id,
            message: check.message,
            data: check.data,
          })),
        })),
      })),
      passes: result.passes.length,
      incomplete: result.incomplete.length,
    };
  });
  const critical = axeResult.violations.filter((violation) => violation.impact === "critical");
  const serious = axeResult.violations.filter((violation) => violation.impact === "serious");
  report.accessibility = { ...axeResult, criticalCount: critical.length, seriousCount: serious.length };
  record("axe_wcag_scan", {
    passes: axeResult.passes,
    criticalCount: critical.length,
    seriousCount: serious.length,
    violations: axeResult.violations,
  });
  expect(critical, "No critical WCAG accessibility violations are allowed").toEqual([]);
  expect(serious, "No serious WCAG accessibility violations are allowed").toEqual([]);

  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await bindCanonicalOriginToLocalPages(mobileContext);
  const mobile = await mobileContext.newPage();
  await mobile.addInitScript(() => {
    window.__p6Perf = { lcp: 0, cls: 0 };
    try {
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) window.__p6Perf.lcp = entry.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) if (!entry.hadRecentInput) window.__p6Perf.cls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}
  });
  const mobileResponse = await mobile.goto(baseUrl, { waitUntil: "load" });
  expect(mobileResponse?.status()).toBe(200);
  await expect(mobile.locator('#public-activities').getByRole('heading', { name: 'الأنشطة والخدمات المتاحة' })).toBeVisible();
  await expect(mobile.getByRole("textbox", { name: "بحث الأنشطة" })).toBeVisible();
  const mobileMetrics = await capturePerformance(mobile);
  report.mobile = mobileMetrics;
  expect(mobileMetrics.documentWidth).toBeLessThanOrEqual(mobileMetrics.viewportWidth + 1);
  expect(mobileMetrics.domContentLoadedMs).toBeLessThan(15_000);
  expect(mobileMetrics.largestContentfulPaintMs, "Mobile LCP must be measured").not.toBeNull();
  expect(mobileMetrics.largestContentfulPaintMs).toBeLessThan(6_000);
  expect(mobileMetrics.cumulativeLayoutShift).toBeLessThan(0.1);
  record("mobile_layout", mobileMetrics);

  // Confirm the primary form controls are keyboard reachable on mobile/desktop.
  await mobile.keyboard.press("Tab");
  const activeTag = await mobile.evaluate(() => document.activeElement?.tagName || "");
  expect(activeTag).not.toBe("BODY");
  record("keyboard_navigation", { firstFocusedElement: activeTag });

  await desktopContext.close();
  await mobileContext.close();
});

test.afterAll(() => {
  report.finishedAt = new Date().toISOString();
  fs.mkdirSync(path.resolve("artifacts"), { recursive: true });
  fs.writeFileSync(
    path.resolve("artifacts/p6-browser-acceptance.json"),
    JSON.stringify(report, null, 2) + "\n",
    "utf8",
  );
});
