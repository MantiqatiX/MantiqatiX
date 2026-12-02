import posthog from 'posthog-js';

let initialized = false;

/**
 * Privacy-gated, anonymous page-view measurement.
 *
 * Enable only after PostHog IP anonymization has been reviewed and enabled,
 * and the GitHub Actions repository variables have been deliberately set:
 * POSTHOG_PROJECT_TOKEN and POSTHOG_PRIVACY_APPROVED=true.
 *
 * No autocapture, session replay, page-leave events, identity calls, cookies,
 * or persistent browser storage are enabled here.
 */
export function initPublicAnalytics(): void {
  const projectToken = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  const apiHost = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';
  const privacyApproved = import.meta.env.VITE_POSTHOG_PRIVACY_APPROVED === 'true';

  if (
    typeof window === 'undefined' ||
    !projectToken ||
    !privacyApproved ||
    initialized
  ) {
    return;
  }

  initialized = true;
  posthog.init(projectToken, {
    api_host: apiHost,
    defaults: '2026-08-30',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    disable_capture_url_hashes: true,
    save_referrer: false,
    save_campaign_params: false,
    persistence: 'memory',
    opt_out_persistence_by_default: true,
    before_send: (event) => {
      if (!event) return null;

      const properties = event.properties ?? {};
      const currentUrl = properties['$current_url'];
      if (typeof currentUrl === 'string') {
        try {
          const parsed = new URL(currentUrl);
          properties['$current_url'] = `${parsed.origin}${parsed.pathname}`;
        } catch {
          properties['$current_url'] = null;
        }
      }

      for (const key of ['$initial_current_url', '$session_entry_url', '$referrer', '$referring_domain']) {
        if (key in properties) properties[key] = null;
      }

      event.properties = properties;
      return event;
    },
    loaded: (client) => {
      client.capture('public_page_view', {
        path: window.location.pathname,
      });
    },
  });
}
