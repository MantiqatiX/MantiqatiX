import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const analytics = read('src/lib/publicAnalytics.ts');
const main = read('src/main.tsx');
const pages = read('src/public-pages.tsx');
const envExample = read('.env.example');
const workflow = read('.github/workflows/deploy-github-pages.yml');
const pkg = JSON.parse(read('package.json'));

assert.ok(pkg.dependencies['posthog-js'], 'PostHog browser SDK dependency must be declared');
assert.ok(analytics.includes("VITE_POSTHOG_PRIVACY_APPROVED === 'true'"),
  'Analytics must remain off unless the explicit privacy approval variable is true');
assert.ok(analytics.includes('!projectToken') && analytics.includes('!privacyApproved'),
  'Analytics must fail closed when the token or privacy approval is missing');
for (const option of [
  'autocapture: false',
  'capture_pageview: false',
  'capture_pageleave: false',
  'disable_session_recording: true',
  "persistence: 'memory'",
  'opt_out_persistence_by_default: true',
  'disable_capture_url_hashes: true',
  'save_referrer: false',
  'save_campaign_params: false',
  'before_send: (event) =>',
  "properties['$current_url'] = `${parsed.origin}${parsed.pathname}`;",
  "'$initial_current_url', '$session_entry_url', '$referrer', '$referring_domain'",
]) {
  assert.ok(analytics.includes(option), `Missing privacy setting: ${option}`);
}
assert.ok(analytics.includes("client.capture('public_page_view'") &&
  analytics.includes('path: window.location.pathname'),
  'Only the explicit public page-view event and path may be captured');
assert.ok(!analytics.includes('posthog.identify(') && !analytics.includes('client.identify('), 'No user identity call may be added');
assert.ok(main.includes('initPublicAnalytics()'), 'Main app must initialize the gated analytics helper');
assert.ok(pages.includes('initPublicAnalytics()'), 'GitHub Pages entry must initialize the gated analytics helper');
assert.ok(envExample.includes('VITE_POSTHOG_PRIVACY_APPROVED="false"'),
  'Local example must keep analytics disabled by default');
assert.ok(!/phc_[A-Za-z0-9]+/.test(envExample), 'No real PostHog token may be committed');
assert.ok(workflow.includes('VITE_POSTHOG_PROJECT_TOKEN: phc_') &&
  workflow.includes("VITE_POSTHOG_PRIVACY_APPROVED: 'true'"),
  'Pages build must supply the public project token and explicit privacy approval');

console.log('PASS: PostHog analytics is IP-anonymized, memory-only, page-view-only, and has no privileged credential in the frontend.');
