import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSignageCampaignPricing,
  calculateUnifiedBookingTotals,
  createUnifiedBookingReceipt,
  getSectorBookingPresets,
  DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS,
} from './bookingPaymentEngine';
import {
  buildStageExecutionBlueprint,
  stageNumberToPackageLevel,
  stageNumberToMonthlyFeeEgp,
} from './sector5StagesEngine';
import { INITIAL_BUSINESSES } from '../data/seedData';
import { FunctionalGroupId } from '../types';

const ALL_15_SECTORS: FunctionalGroupId[] = [
  'dining',
  'retail',
  'services',
  'healthcare',
  'crafts_maintenance',
  'education_training',
  'real_estate',
  'tourism_hotels',
  'transport_logistics',
  'agriculture_livestock',
  'technology_software',
  'sports_fitness',
  'events_entertainment',
  'legal_financial',
  'industrial_manufacturing',
];

describe('Promotional Signage, Booking & Multi-Channel Payment Engine', () => {
  it('calculates promotional signage campaign pricing with duration discounts accurately', () => {
    const shortCampaign = calculateSignageCampaignPricing('square_sponsored', 7, false);
    assert.equal(shortCampaign.dailyRateEgp, 15);
    assert.equal(shortCampaign.subtotalEgp, 105);
    assert.equal(shortCampaign.bundleDiscountEgp, 0);
    assert.equal(shortCampaign.finalBudgetEgp, 105);

    const monthMegaCampaign = calculateSignageCampaignPricing('mega_highway_sign', 30, true);
    assert.equal(monthMegaCampaign.dailyRateEgp, 35);
    // 35 * 30 + 30 = 1080; 20% discount = 216; final = 864
    assert.equal(monthMegaCampaign.subtotalEgp, 1080);
    assert.equal(monthMegaCampaign.bundleDiscountEgp, 216);
    assert.equal(monthMegaCampaign.finalBudgetEgp, 864);
  });

  it('provides booking presets for all 15 sectors and stage execution blueprints for stages 1..5', () => {
    for (const sectorId of ALL_15_SECTORS) {
      const presets = getSectorBookingPresets(sectorId);
      assert.ok(presets.length >= 2, `Sector ${sectorId} should have at least 2 booking presets`);

      for (const stageNum of [1, 2, 3, 4, 5] as const) {
        const execBlueprint = buildStageExecutionBlueprint(sectorId, stageNum, 'نشاط تجريبي');
        assert.equal(execBlueprint.stage.stageNumber, stageNum);
        assert.equal(execBlueprint.packageLevelRequired, stageNumberToPackageLevel(stageNum));
        assert.equal(execBlueprint.monthlyFeeEgp, stageNumberToMonthlyFeeEgp(stageNum));
        assert.ok(execBlueprint.promoSignageTitleAr.includes('نشاط تجريبي'));
        assert.ok(execBlueprint.defaultBookingPriceEgp > 0);
      }
    }
  });

  it('calculates unified booking totals with coupons, 5% electronic prepay bonus, deposits, and 0% platform commission', () => {
    // Full 100% InstaPay with NILE25 (25% coupon)
    const calcInstaPay = calculateUnifiedBookingTotals({
      unitPriceEgp: 1000,
      quantityOrGuests: 1,
      couponCode: 'NILE25',
      paymentMethod: 'instapay',
      paymentSchedule: 'full_100',
    });
    assert.equal(calcInstaPay.baseAmountEgp, 1000);
    assert.equal(calcInstaPay.couponDiscountEgp, 250); // 750 remaining
    assert.equal(calcInstaPay.electronicPrepayBonusEgp, 38); // 5% of 750 = 37.5 -> 38
    assert.equal(calcInstaPay.netServiceAmountEgp, 712);
    assert.equal(calcInstaPay.gatewayFeeEgp, 0);
    assert.equal(calcInstaPay.totalPayableNowEgp, 712);
    assert.equal(calcInstaPay.remainingBalanceEgp, 0);
    assert.equal(calcInstaPay.platformSalesCommissionEgp, 0);

    // 25% Deposit via Paymob Card without coupon
    const calcDepositPaymob = calculateUnifiedBookingTotals({
      unitPriceEgp: 1000,
      quantityOrGuests: 2,
      paymentMethod: 'paymob_card',
      paymentSchedule: 'deposit_25',
    });
    assert.equal(calcDepositPaymob.baseAmountEgp, 2000);
    assert.equal(calcDepositPaymob.payableNowBeforeFeeEgp, 500);
    assert.equal(calcDepositPaymob.remainingBalanceEgp, 1500);
    assert.equal(calcDepositPaymob.gatewayFeeEgp, 13); // 2% of 500 + 3 = 13
    assert.equal(calcDepositPaymob.totalPayableNowEgp, 513);
  });

  it('creates a verifiable digital booking receipt with WhatsApp URL and Fawry/InstaPay references', () => {
    const sampleBiz = INITIAL_BUSINESSES[0];
    const receipt = createUnifiedBookingReceipt({
      business: sampleBiz,
      customerName: 'أحمد محمود',
      customerPhone: '01012345678',
      customerAddressOrBranch: 'المنصورة - حي الجامعة',
      bookingDate: '2026-11-15',
      bookingTimeSlot: '06:00 مساءً',
      serviceTitleAr: 'حجز طاولة عائلية VIP',
      bookingCategory: 'table_event_reservation',
      stageNumber: 3,
      unitPriceEgp: 400,
      quantityOrGuests: 2,
      couponCode: 'STAGE3VIP',
      paymentMethod: 'fawry_kiosk',
      paymentSchedule: 'deposit_25',
    });

    assert.ok(receipt.receiptNumber.startsWith('BK-3-'));
    assert.ok(receipt.fawryReferenceCode && receipt.fawryReferenceCode.length === 9);
    assert.equal(receipt.status, 'pending_kiosk_or_cash');
    assert.ok(receipt.whatsappDispatchUrl.includes('https://wa.me/'));
    assert.ok(DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS.length >= 4);
  });
});
