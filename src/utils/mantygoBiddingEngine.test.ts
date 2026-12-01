import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MANTYGO_CHANNELS,
  evaluateProviderBiddingEligibility,
  getEligibleVerifiedProvidersForChannel,
  createCustomMantyGoChannel,
  generateAutomatedVerifiedBidsForRequest,
  applyCustomerCounterOfferToBid,
  submitVerifiedProviderBidOnRequest,
  acceptProviderBidForRequest,
  generateMantyGoAcceptedDealWhatsAppUrl,
  createInitialSeedMantyGoRequests,
} from './mantygoBiddingEngine';
import { INITIAL_BUSINESSES } from '../data/seedData';
import { Business } from '../types';

test('DEFAULT_MANTYGO_CHANNELS contains 16 channels covering all 15 business sectors', () => {
  assert.equal(DEFAULT_MANTYGO_CHANNELS.length, 16);
  const ids = DEFAULT_MANTYGO_CHANNELS.map((c) => c.id);
  assert.equal(ids[0], 'mantygo_rides');
  assert.equal(ids[1], 'home_maintenance');
  assert.equal(ids[2], 'legal_consultation');
  assert.equal(ids[3], 'accounting_consultation');
  assert.ok(ids.includes('dining_catering'));
  assert.ok(ids.includes('retail_wholesale'));
  assert.ok(ids.includes('healthcare_homevisits'));
  assert.ok(ids.includes('education_tuition'));
  assert.ok(ids.includes('real_estate_contracting'));
  assert.ok(ids.includes('technology_dev'));
});

test('evaluateProviderBiddingEligibility strictly requires verified non-frozen businesses in matching sector', () => {
  const ridesChannel = DEFAULT_MANTYGO_CHANNELS[0];
  const sampleBiz: Business = {
    ...INITIAL_BUSINESSES[0],
    id: 'biz_test_verified',
    name: 'كابتن مصر للنقل السريع',
    functionalGroupId: 'transport_logistics',
    isVerified: true,
    verificationStatus: 'verified',
    isFrozen: false,
    sectorPackageLevel: 3,
    subscriptionTier: 'advanced',
  };

  const eligibleRes = evaluateProviderBiddingEligibility(sampleBiz, ridesChannel);
  assert.equal(eligibleRes.isEligible, true);
  assert.equal(eligibleRes.packageLevel, 3);

  // Unverified business should be blocked from bidding
  const unverifiedBiz: Business = {
    ...sampleBiz,
    id: 'biz_test_unverified',
    isVerified: false,
    verificationStatus: 'unverified',
  };
  const unverifiedRes = evaluateProviderBiddingEligibility(unverifiedBiz, ridesChannel);
  assert.equal(unverifiedRes.isEligible, false);
  assert.ok(unverifiedRes.reasonAr.includes('للأنشطة الموثقة'));

  // Frozen business should be blocked
  const frozenBiz: Business = {
    ...sampleBiz,
    id: 'biz_test_frozen',
    isFrozen: true,
  };
  const frozenRes = evaluateProviderBiddingEligibility(frozenBiz, ridesChannel);
  assert.equal(frozenRes.isEligible, false);
});

test('createCustomMantyGoChannel validates input and creates a dynamic bidding hub', () => {
  const invalid = createCustomMantyGoChannel({
    name: 'أ',
    description: '',
    functionalGroupId: 'healthcare',
    subServicesText: '',
    suggestedMinPriceEgp: 100,
    suggestedMaxPriceEgp: 500,
  });
  assert.equal(invalid.valid, false);

  const valid = createCustomMantyGoChannel({
    name: 'خدمات التمريض والرعاية المنزلية',
    badgeTitle: 'تمريض منزلي فوري',
    description: 'طلب طاقم تمريض منزلي موثق بنظام التفاوض المباشر',
    functionalGroupId: 'healthcare',
    subServicesText: 'تركيب محاليل وحقن, رعاية مسنين بالمنزل, جلسات علاج طبيعي',
    suggestedMinPriceEgp: 150,
    suggestedMaxPriceEgp: 2500,
    unitLabel: 'للزيارة / الشفت',
    requiresPickupDropoff: false,
  });

  assert.equal(valid.valid, true);
  assert.ok(valid.channel);
  assert.equal(valid.channel?.name, 'خدمات التمريض والرعاية المنزلية');
  assert.equal(valid.channel?.subServices.length, 3);
  assert.equal(valid.channel?.isCustomChannel, true);
});

test('full negotiation flow: create request -> automated verified bids -> customer counter-offer -> provider manual bid -> accept bid', () => {
  const maintChannel = DEFAULT_MANTYGO_CHANNELS[1];
  const seedRequests = createInitialSeedMantyGoRequests(INITIAL_BUSINESSES);
  assert.equal(seedRequests.length, 4);

  const maintReq = seedRequests[1];
  assert.equal(maintReq.channelId, 'home_maintenance');
  assert.ok(maintReq.bids.length >= 2);

  const firstBid = maintReq.bids[0];
  // Customer submits a counter-offer
  const counteredReq = applyCustomerCounterOfferToBid(
    maintReq,
    firstBid.id,
    420,
    'مستعد للتنفيذ فوراً بسعر 420 ج.م'
  );
  assert.equal(counteredReq.status, 'negotiating');
  assert.equal(counteredReq.customerProposedPriceEgp, 420);
  const updatedBid = counteredReq.bids.find((b) => b.id === firstBid.id)!;
  assert.equal(updatedBid.status, 'countered_by_user');
  assert.equal(updatedBid.customerCounterPriceEgp, 420);
  assert.ok(updatedBid.negotiationHistory.length >= 4);

  // Verified provider submits a custom bid
  const verifiedMaintBiz: Business = {
    ...INITIAL_BUSINESSES[0],
    id: 'biz_custom_maint_verified',
    name: 'المركز الهندسي الموثق للصيانة',
    functionalGroupId: 'crafts_maintenance',
    isVerified: true,
    verificationStatus: 'verified',
    isFrozen: false,
    sectorPackageLevel: 3,
  };
  const manualBidRes = submitVerifiedProviderBidOnRequest({
    request: counteredReq,
    business: verifiedMaintBiz,
    channel: maintChannel,
    offeredPriceEgp: 410,
    estimatedArrivalOrDelivery: 'خلال 25 دقيقة',
    providerMessage: 'عرض خاص شاملة قطع الغيار والضمان',
  });
  assert.equal(manualBidRes.success, true);
  assert.ok(manualBidRes.updatedRequest);
  assert.equal(manualBidRes.updatedRequest?.bids[0].offeredPriceEgp, 410);

  // Accept the bid
  const winningBidId = manualBidRes.updatedRequest!.bids[0].id;
  const acceptedReq = acceptProviderBidForRequest(manualBidRes.updatedRequest!, winningBidId);
  assert.equal(acceptedReq.status, 'accepted');
  assert.equal(acceptedReq.acceptedBidId, winningBidId);
  assert.equal(acceptedReq.acceptedFinalPriceEgp, 410);

  const waUrl = generateMantyGoAcceptedDealWhatsAppUrl(acceptedReq, acceptedReq.bids[0]);
  assert.ok(waUrl.startsWith('https://wa.me/'));
});

test('live two-way negotiation: customer counter waits for real provider response, provider counters/accepts, chat & status transitions, and linked LiveOrder', async () => {
  const {
    validateMantyGoRequestInput,
    applyCustomerCounterOfferLive,
    applyProviderResponseToCounterOffer,
    appendNegotiationRoomMessage,
    transitionMantyGoRequestStatus,
    buildLiveOrderFromAcceptedMantyGoDeal,
  } = await import('./mantygoBiddingEngine');

  const ridesChannel = DEFAULT_MANTYGO_CHANNELS[0];

  // 1. Input validation sanitizes HTML and rejects missing dropoff for rides
  const invalidRide = validateMantyGoRequestInput(
    {
      customerName: 'أحمد',
      customerPhone: '01099887766',
      pickupAddress: 'شارع الجمهورية',
      dropoffAddress: '',
      customerProposedPriceEgp: 70,
    },
    ridesChannel
  );
  assert.equal(invalidRide.valid, false);

  const validRide = validateMantyGoRequestInput(
    {
      customerName: '<b>أحمد سليم</b>',
      customerPhone: '01099887766',
      pickupAddress: 'شارع الجمهورية',
      dropoffAddress: 'حي توريل',
      customerProposedPriceEgp: 75,
    },
    ridesChannel
  );
  assert.equal(validRide.valid, true);
  assert.equal(validRide.sanitized?.customerName, 'أحمد سليم');

  // 2. Live counter-offer without fake auto-reply leaves bid in countered_by_user awaiting real provider
  const seed = createInitialSeedMantyGoRequests(INITIAL_BUSINESSES)[0];
  const targetBid = seed.bids[1];
  const originalOffer = targetBid.offeredPriceEgp;
  const countered = applyCustomerCounterOfferLive(seed, targetBid.id, 60, 'جاهز الآن بـ 60 ج.م', false);
  const counteredBid = countered.bids.find((b) => b.id === targetBid.id)!;
  assert.equal(counteredBid.status, 'countered_by_user');
  assert.equal(counteredBid.customerCounterPriceEgp, 60);
  assert.equal(counteredBid.offeredPriceEgp, originalOffer); // unchanged until provider responds!

  // 3. Cross-tenant protection: another business cannot respond to this bid
  const crossTenantRes = applyProviderResponseToCounterOffer({
    request: countered,
    bidId: targetBid.id,
    businessId: 'unrelated_biz_999',
    action: 'accept_counter',
  });
  assert.equal(crossTenantRes.success, false);

  // 4. Real provider responds by accepting customer's counter price
  const provAcceptRes = applyProviderResponseToCounterOffer({
    request: countered,
    bidId: targetBid.id,
    businessId: targetBid.businessId,
    action: 'accept_counter',
    note: 'موافق على 60 ج.م وفي الطريق إليك',
  });
  assert.equal(provAcceptRes.success, true);
  const updatedAfterProv = provAcceptRes.updatedRequest!;
  const updatedBidAfterProv = updatedAfterProv.bids.find((b) => b.id === targetBid.id)!;
  assert.equal(updatedBidAfterProv.offeredPriceEgp, 60);
  assert.equal(updatedBidAfterProv.status, 'offered');

  // 5. Live negotiation room chat message
  const msgRes = appendNegotiationRoomMessage(updatedAfterProv, {
    senderRole: 'customer',
    senderName: 'أحمد سليم',
    text: '<script>x</script>أنا أمام البوابة الرئيسية',
  });
  assert.equal(msgRes.success, true);
  assert.equal(msgRes.message?.text, 'xأنا أمام البوابة الرئيسية');

  // 6. Accept deal -> build linked LivePlatformOrder -> transition accepted -> in_progress -> completed
  const accepted = acceptProviderBidForRequest(msgRes.updatedRequest!, targetBid.id);
  const winningBid = accepted.bids.find((b) => b.id === targetBid.id)!;
  const liveOrder = buildLiveOrderFromAcceptedMantyGoDeal(accepted, winningBid);
  assert.equal(liveOrder.businessId, winningBid.businessId);
  assert.equal(liveOrder.totalPaidEgp, 60);
  assert.ok(liveOrder.orderNumber.startsWith('MGO-2026-'));

  const inProgRes = transitionMantyGoRequestStatus(accepted, 'in_progress');
  assert.equal(inProgRes.success, true);
  assert.equal(inProgRes.updatedRequest?.status, 'in_progress');

  const compRes = transitionMantyGoRequestStatus(inProgRes.updatedRequest!, 'completed');
  assert.equal(compRes.success, true);
  assert.equal(compRes.updatedRequest?.status, 'completed');

  // Cannot reopen a completed request
  const illegalRes = transitionMantyGoRequestStatus(compRes.updatedRequest!, 'negotiating');
  assert.equal(illegalRes.success, false);
});

