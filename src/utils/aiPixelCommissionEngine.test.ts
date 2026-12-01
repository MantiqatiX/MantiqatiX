import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DEFERRED_COMMISSION_CONFIG,
  calculateOrderCommissionWithDeferredState,
  DEFAULT_META_PIXEL_CONFIG,
  INITIAL_META_PIXEL_EVENTS,
  createMetaPixelEventRecord,
  evaluateAdCampaignActualResults,
  analyzeCustomerPreferences,
  analyzeMerchantPreferences,
  executeAutonomousDirectiveCycle,
} from './aiPixelCommissionEngine';
import { DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS } from './bookingPaymentEngine';
import { INITIAL_BUSINESSES } from '../data/seedData';

describe('Deferred Commission System Engine (نظام العمولات المؤجل تفعيله)', () => {
  it('defaults to deferred standby mode with 0 EGP applied commission while calculating shadow commission', () => {
    assert.equal(DEFAULT_DEFERRED_COMMISSION_CONFIG.enabled, false);
    assert.equal(DEFAULT_DEFERRED_COMMISSION_CONFIG.statusMode, 'deferred_standby');

    const evalResult = calculateOrderCommissionWithDeferredState({
      orderAmountEgp: 1000,
      sectorId: 'dining',
      config: DEFAULT_DEFERRED_COMMISSION_CONFIG,
    });

    assert.equal(evalResult.isCommissionActiveNow, false);
    assert.equal(evalResult.appliedCommissionEgp, 0);
    assert.equal(evalResult.netMerchantPayoutEgp, 1000);
    // Dining rule is 3% + 5 EGP = 35 EGP shadow commission
    assert.equal(evalResult.deferredShadowCommissionEgp, 35);
    assert.ok(evalResult.statusBadgeAr.includes('مؤجل التفعيل'));
  });

  it('applies commission only when explicitly activated in active_live mode', () => {
    const activeConfig = {
      ...DEFAULT_DEFERRED_COMMISSION_CONFIG,
      enabled: true,
      statusMode: 'active_live' as const,
    };

    const evalResult = calculateOrderCommissionWithDeferredState({
      orderAmountEgp: 1000,
      sectorId: 'dining',
      config: activeConfig,
      businessStageNumber: 3,
    });

    assert.equal(evalResult.isCommissionActiveNow, true);
    assert.equal(evalResult.appliedCommissionEgp, 35);
    assert.equal(evalResult.netMerchantPayoutEgp, 965);
  });

  it('exempts Stage 5 VIP businesses when exemptStage5VipBusinesses is true', () => {
    const activeConfig = {
      ...DEFAULT_DEFERRED_COMMISSION_CONFIG,
      enabled: true,
      statusMode: 'active_live' as const,
      exemptStage5VipBusinesses: true,
    };

    const evalResult = calculateOrderCommissionWithDeferredState({
      orderAmountEgp: 2000,
      sectorId: 'services',
      config: activeConfig,
      businessStageNumber: 5,
    });

    assert.equal(evalResult.appliedCommissionEgp, 0);
    assert.equal(evalResult.netMerchantPayoutEgp, 2000);
  });
});

describe('Meta Pixel & Ad Attribution Engine (تركيب Meta Pixel وقياس نتائج الإعلانات الفعلية)', () => {
  it('creates standardized EGP Meta Pixel event records', () => {
    const ev = createMetaPixelEventRecord({
      pixelConfig: DEFAULT_META_PIXEL_CONFIG,
      eventName: 'Purchase',
      eventLabelAr: 'إتمام حجز خدمة عبر إنستا باي',
      businessId: 'biz_1',
      businessName: 'وكالة MantiqatiX',
      sectorId: 'services',
      adOrSignageId: 'signage-default-1',
      couponCode: 'NILE25',
      valueEgp: 1500,
      sourcePlatform: 'android_pwa_app',
    });

    assert.equal(ev.pixelId, DEFAULT_META_PIXEL_CONFIG.pixelId);
    assert.equal(ev.eventName, 'Purchase');
    assert.equal(ev.currency, 'EGP');
    assert.equal(ev.valueEgp, 1500);
    assert.equal(ev.sourcePlatform, 'android_pwa_app');
  });

  it('evaluates actual ad campaign results and ranks by ROAS', () => {
    const reports = evaluateAdCampaignActualResults(
      DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS,
      INITIAL_META_PIXEL_EVENTS
    );

    assert.equal(reports.length, DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS.length);
    assert.ok(reports[0].roasMultiplier >= reports[reports.length - 1].roasMultiplier);
    for (const r of reports) {
      assert.ok(r.impressions > 0);
      assert.ok(r.clicks > 0);
      assert.ok(r.actualBookingsCount > 0);
      assert.ok(r.revenueGeneratedEgp > 0);
    }
  });
});

describe('AI Autonomous Operations & Preference Intelligence Engine', () => {
  it('analyzes customer and merchant preferences across sectors', () => {
    const custProfiles = analyzeCustomerPreferences(INITIAL_BUSINESSES, INITIAL_META_PIXEL_EVENTS);
    const merchProfiles = analyzeMerchantPreferences(INITIAL_BUSINESSES, {
      [INITIAL_BUSINESSES[0].id]: 5,
    });

    assert.ok(custProfiles.length >= 3);
    assert.ok(merchProfiles.length > 0);
    assert.equal(merchProfiles[0].activeStageNumber, 5);
  });

  it('executes an autonomous directive cycle and produces offers + Android push payload', () => {
    const result = executeAutonomousDirectiveCycle({
      directiveTextAr: 'أرسل عروض خصم 30% للعملاء المهتمين بالقطاع الطبي والعقاري وفعّل إشعارات الأندرويد',
      targetBusiness: INITIAL_BUSINESSES[0],
      allBusinesses: INITIAL_BUSINESSES,
      discountPercentOverride: 30,
    });

    assert.ok(result.executionId.startsWith('autopilot_'));
    assert.equal(result.generatedOffers.length, 3);
    assert.equal(result.generatedOffers[0].discountPercent, 30);
    assert.equal(result.androidPushPayload.couponCode, 'AI30VIP');
    assert.ok(result.automatedDecisionsAr.length >= 4);
  });
});
