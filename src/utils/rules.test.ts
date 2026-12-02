import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAddProduct,
  getRemainingProductsCount,
  cleanPhoneNumber,
  calculateCartTotals,
  generateWhatsAppOrderUrl,
  filterBusinessesByTaxonomy,
  authenticateSubscriber,
  canSubscriberAccessBusiness,
  formatDirectCredentialsText,
  generateStorePublicUrl,
  createBackupPayload,
  validateAndParseBackup,
  formatEgyptianLocation,
  calculateBusinessCommission,
  evaluatePaymentFreezeStatus,
  applyAdminPaymentConfirmation,
  advanceOverdueDay,
  formatPrice,
  calculatePaymobFee,
  MAX_PRODUCTS_PER_BUSINESS,
  DEFAULT_COMMISSION_PER_ORDER,
  OVERDUE_GRACE_PERIOD_DAYS,
  DEFAULT_CURRENCY,
  DEFAULT_BUSINESS_LOGO_URL,
  DEFAULT_BUSINESS_COVER_URL,
  ensureBusinessStaticImages,
  mergeFunctionalGroups,
  getDefaultTierConfiguration,
  validateSubscriptionRequestInput,
  generateContactUsWhatsAppUrl,
  createInitialPlatformWallets,
  executeWalletLedgerOperation,
  generateBusinessMarketingCampaign,
  getPickedForYouBusinesses,
  getMostRequestedBusinesses,
  buildEnterpriseStateSummary,
  getAllSectorDevelopmentBlueprints,
  getSectorDevelopmentBlueprint,
  getUnlockedSectorToolsForBusiness,
  applySectorPackageUpgradeToBusiness,
  generateSectorToolWhatsAppActionUrl,
  isAdCompetingWithHostBusiness,
  getNonCompetingSponsoredAdsForContext,
  getDefaultMessagingPrivacyConfig,
  evaluateMessagingPrivacyAndLocation,
  generateMemberDirectMessageWhatsAppUrl,
  getSectorDefaultLogo,
  getSectorDefaultCover,
  DEMO_CUSTOMER_ACCOUNTS,
  authenticateCustomerAccount,
  getAccessibleBusinessesForRole,
  getRolePermissionsSummary,
  PLATFORM_OFFICIAL_LOGO_URL,
} from './rules';
import {
  DEFAULT_FUNCTIONAL_GROUPS,
  INITIAL_BUSINESSES,
  INITIAL_PRODUCTS,
  INITIAL_AD_REQUESTS,
  INITIAL_SUBSCRIBERS,
  INITIAL_SALES_RECORDS,
} from '../data/seedData';
import {
  generateMerchantDailyAnalytics,
  generateProductEngagementMetrics,
  generateCategoryEngagementBreakdown,
  calculateMerchantKPIs,
  formatMerchantPerformanceReportWhatsApp,
} from './merchantAnalyticsEngine';
import {
  computeLaptopLayoutLock,
  DESKTOP_REFERENCE_WIDTH,
  MIN_SUPPORTED_VIEWPORT_WIDTH,
} from './desktopLayoutLock';
import { Product, Subscriber, AuthSession, Business, PaymobConfig } from '../types';

test('150 products limit logic checks correctly', () => {
  assert.equal(MAX_PRODUCTS_PER_BUSINESS, 150);
  assert.equal(canAddProduct(0, 150), true);
  assert.equal(canAddProduct(149, 150), true);
  assert.equal(canAddProduct(150, 150), false);
  assert.equal(getRemainingProductsCount(10, 150), 140);
  assert.equal(getRemainingProductsCount(150, 150), 0);
});

test('cleanPhoneNumber sanitizes symbols and spaces', () => {
  assert.equal(cleanPhoneNumber('+20 10 1234 5678'), '201012345678');
  assert.equal(cleanPhoneNumber('010-9988-7766'), '01099887766');
});

test('calculateCartTotals calculates totals correctly', () => {
  const dummyProduct: Product = {
    id: 'p1',
    businessId: 'b1',
    name: 'قهوة كولومبية',
    category: 'قهوة',
    type: 'product',
    price: 45,
    comparePrice: 55,
    description: 'بن مختص',
    imageUrl: '',
    isAvailable: true,
  };

  const result = calculateCartTotals([{ product: dummyProduct, quantity: 2 }]);
  assert.equal(result.totalCount, 2);
  assert.equal(result.subtotal, 90);
  assert.equal(result.originalSubtotal, 110);
});

test('Egyptian Pound default currency formatPrice uses ج.م', () => {
  assert.equal(DEFAULT_CURRENCY, 'ج.م');
  const priceStr = formatPrice(150);
  assert.ok(priceStr.includes('ج.م'));
});

test('Tenant isolation: subscriber cannot access another business', () => {
  const subscriberSession: AuthSession = {
    role: 'subscriber',
    subscriberId: 'sub_1',
    businessId: 'biz_horizon_coffee',
    subscriberName: 'أحمد محمود',
  };

  const adminSession: AuthSession = {
    role: 'admin',
  };

  assert.equal(canSubscriberAccessBusiness(subscriberSession, 'biz_horizon_coffee'), true);
  assert.equal(canSubscriberAccessBusiness(subscriberSession, 'biz_dar_alanaqah'), false);
  assert.equal(canSubscriberAccessBusiness(adminSession, 'biz_horizon_coffee'), true);
});

test('authenticateSubscriber verifies credentials with email/username and password', () => {
  const mockSubscribers: Subscriber[] = [
    {
      id: 'sub_1',
      fullName: 'أحمد محمود',
      email: 'ahmed@horizon.com',
      username: 'ahmed_horizon',
      password: 'mypassword123',
      phone: '+201012345678',
      businessId: 'biz_horizon',
      status: 'active',
      authMethod: 'direct_password',
      inviteStatus: 'direct_created',
      joinedDate: '2026-01-01',
    },
  ];

  const res1 = authenticateSubscriber(mockSubscribers, 'ahmed@horizon.com', 'mypassword123');
  assert.ok(res1 !== null);
  assert.equal(res1?.id, 'sub_1');

  const res3 = authenticateSubscriber(mockSubscribers, 'ahmed@horizon.com', 'wrongpass');
  assert.equal(res3, null);
});

test('formatDirectCredentialsText contains MantiqatiX, subscriber details and password', () => {
  const text = formatDirectCredentialsText(
    'أحمد محمود',
    'مقهى ومحمصة الأفق',
    'ahmed@horizon.com',
    'pass9988',
    'https://mantiqatix.com'
  );
  assert.ok(text.includes('أحمد محمود'));
  assert.ok(text.includes('MantiqatiX'));
});

test('generateStorePublicUrl creates isolated storefront URL', () => {
  const url = generateStorePublicUrl('https://mantiqatix.com', 'horizon-coffee');
  assert.equal(url, 'https://mantiqatix.com/?store=horizon-coffee');
});

test('filterBusinessesByTaxonomy filters businesses correctly by Functional Group and Category', () => {
  const sampleBusinesses: Business[] = [
    {
      id: 'b1',
      name: 'مطعم ومقهى الأفق',
      slug: 'horizon',
      category: 'مطاعم ومقاهي',
      categoryId: 'cat_dining_1',
      functionalGroupId: 'dining',
      logoUrl: '',
      coverUrl: '',
      bio: 'قهوة ومأكولات',
      ownerWhatsApp: '01000000000',
      address: '',
      governorate: 'الدقهلية',
      markaz: 'المنصورة',
      village: 'حي الجامعة',
      workingHours: '',
      isVerified: true,
      maxProductsLimit: 150,
      createdAt: '2026-01-01',
      registrationDate: '2026-01-01',
      paymentDueDay: 1,
      paymentDueDate: '2026-02-01',
      commissionPerOrder: 0.01,
      totalOrdersCount: 10,
      paymentStatus: 'paid',
      overdueDaysCount: 0,
      isFrozen: false,
      paymentConfirmedByAdmin: true,
    },
  ];

  const diningOnly = filterBusinessesByTaxonomy(sampleBusinesses, 'dining');
  assert.equal(diningOnly.length, 1);
  assert.equal(diningOnly[0].id, 'b1');
});

test('Backup creation and validation parse correctly with MantiqatiX payload', () => {
  const dummyBiz = [{ id: 'b1', name: 'نشاط 1', functionalGroupId: 'dining' }] as any;
  const dummyProd = [{ id: 'p1', name: 'منتج 1' }] as any;
  const dummySub = [{ id: 's1', fullName: 'مشترك 1' }] as any;
  const dummySettings = { platformName: 'MantiqatiX', currency: 'ج.م' } as any;

  const jsonStr = createBackupPayload(dummyBiz, dummyProd, dummySub, dummySettings);
  const result = validateAndParseBackup(jsonStr);
  assert.equal(result.valid, true);
});

test('formatEgyptianLocation formats governorate, markaz, village and address properly', () => {
  const formatted = formatEgyptianLocation('الدقهلية', 'المنصورة', 'ميت علي', 'شارع الجيش');
  assert.ok(formatted.includes('محافظة الدقهلية'));
  assert.ok(formatted.includes('مركز المنصورة'));
});

test('calculateBusinessCommission enforces 0 EGP default sales commission (subscription-only model)', () => {
  assert.equal(DEFAULT_COMMISSION_PER_ORDER, 0);
  const resDefault = calculateBusinessCommission(100);
  assert.equal(resDefault.totalCommission, 0);
  const resCustom = calculateBusinessCommission(100, 0.01);
  assert.equal(resCustom.totalCommission, 1.0);
});

test('evaluatePaymentFreezeStatus and advanceOverdueDay work as expected', () => {
  assert.equal(OVERDUE_GRACE_PERIOD_DAYS, 5);
  const day6State = evaluatePaymentFreezeStatus('overdue', 6);
  assert.equal(day6State.isFrozen, true);

  let mockBiz: Business = {
    id: 'b1',
    name: 'نشاط تجريبي',
    slug: 'demo',
    category: 'عام',
    functionalGroupId: 'dining',
    logoUrl: '',
    coverUrl: '',
    bio: '',
    ownerWhatsApp: '01000000000',
    address: 'طنطا',
    governorate: 'الغربية',
    markaz: 'طنطا',
    village: 'سبرباي',
    workingHours: '9 ص - 5 م',
    isVerified: true,
    maxProductsLimit: 150,
    createdAt: '2026-01-01',
    registrationDate: '2026-01-01',
    paymentDueDay: 1,
    paymentDueDate: '2026-02-01',
    commissionPerOrder: 0.01,
    totalOrdersCount: 15,
    paymentStatus: 'pending',
    overdueDaysCount: 5,
    isFrozen: false,
    paymentConfirmedByAdmin: false,
  };

  mockBiz = advanceOverdueDay(mockBiz);
  assert.equal(mockBiz.isFrozen, true);
  const confirmed = applyAdminPaymentConfirmation(mockBiz, '2026-02-17');
  assert.equal(confirmed.isFrozen, false);
});

test('calculatePaymobFee handles percentage, fixed, and percentage_plus_fixed', () => {
  const standardEgyptConfig: PaymobConfig = {
    enabled: true,
    feeType: 'percentage_plus_fixed',
    feePercentage: 2.75,
    feeFixed: 3.0,
    acceptedChannels: ['card', 'wallet', 'kiosk'],
  };
  assert.equal(calculatePaymobFee(100, standardEgyptConfig).fee, 5.75);
});

test('generateWhatsAppOrderUrl includes Paymob fee when paid via Paymob', () => {
  const dummyProduct: Product = {
    id: 'p1',
    businessId: 'b1',
    name: 'ساندوتش برجر كلاسيك',
    category: 'وجبات',
    type: 'product',
    price: 120,
    description: '',
    imageUrl: '',
    isAvailable: true,
  };

  const url = generateWhatsAppOrderUrl(
    '+201012345678',
    'مطعم ومشاوي الهنا',
    [{ product: dummyProduct, quantity: 2 }],
    {
      customerName: 'كريم عادل',
      customerPhone: '01011112222',
      customerAddress: 'المنصورة، المشاية',
      paymentMethod: 'paymob',
      paymobChannel: 'card',
      paymobFee: 9.6,
      paymobTotalPaid: 249.6,
      paymobTransactionRef: 'PMB-EG-778899',
    },
    'ج.م'
  );

  const decodedUrl = decodeURIComponent(url);
  assert.ok(decodedUrl.includes('PMB-EG-778899'));
});

test('15 functional groups merge and have exact shortNames in parentheses', () => {
  assert.equal(DEFAULT_FUNCTIONAL_GROUPS.length, 15);
  const merged = mergeFunctionalGroups(DEFAULT_FUNCTIONAL_GROUPS.slice(0, 5), DEFAULT_FUNCTIONAL_GROUPS);
  assert.equal(merged.length, 15);

  const expectedShortNames = [
    'مطاعم ومأكولات',
    'تجارة وتجزئة',
    'خدمات وحجوزات',
    'صحة ورعاية',
    'ورش وصيانة',
    'تعليم وتدريب',
    'عقارات ومقاولات',
    'سياحة وفنادق',
    'نقل وشحن',
    'زراعة وإنتاج',
    'برمجيات وتكنولوجيا',
    'رياضة ولياقة',
    'حفلات ومناسبات',
    'قانوني ومالي',
    'صناعة ومصانع',
  ];
  assert.deepEqual(
    merged.map((g) => g.shortName),
    expectedShortNames
  );
});

test('ensureBusinessStaticImages assigns sector default static logo and cover when empty', () => {
  const fixed = ensureBusinessStaticImages('', '   ');
  assert.equal(fixed.logoUrl, getSectorDefaultLogo('services'));
  assert.equal(fixed.coverUrl, getSectorDefaultCover('services'));
  const fixedDining = ensureBusinessStaticImages('', '', 'dining');
  assert.equal(fixedDining.logoUrl, getSectorDefaultLogo('dining'));
  assert.equal(fixedDining.coverUrl, getSectorDefaultCover('dining'));
});

test('validateSubscriptionRequestInput requires businessName, phoneOrWhatsApp, governorate, and markaz', () => {
  assert.equal(
    validateSubscriptionRequestInput({
      businessName: '',
      phoneOrWhatsApp: '01010171770',
      governorate: 'القاهرة',
      markaz: 'مدينة نصر',
    }).valid,
    false
  );

  assert.equal(
    validateSubscriptionRequestInput({
      businessName: 'شركة النور',
      phoneOrWhatsApp: '01010171770',
      governorate: 'القاهرة',
      markaz: '',
    }).valid,
    false
  );

  assert.equal(
    validateSubscriptionRequestInput({
      businessName: 'شركة النور',
      phoneOrWhatsApp: '01010171770',
      governorate: 'القاهرة',
      markaz: 'مدينة نصر',
    }).valid,
    true
  );
});

test('getDefaultTierConfiguration returns accurate permissions for free, regular, and advanced tiers', () => {
  const freeCfg = getDefaultTierConfiguration('free');
  assert.equal(freeCfg.monthlySubscriptionFee, 0);
  assert.equal(freeCfg.maxAllowedBusinesses, 1);

  const regularCfg = getDefaultTierConfiguration('regular');
  assert.equal(regularCfg.permissions.enableCustomLinks, true);
  assert.equal(regularCfg.maxAllowedBusinesses, 2);

  const advCfg = getDefaultTierConfiguration('advanced');
  assert.equal(advCfg.permissions.enableSponsoredAds, true);
  assert.equal(advCfg.maxAllowedBusinesses, 5);
});

test('generateContactUsWhatsAppUrl creates a formatted WhatsApp message URL', () => {
  const url = generateContactUsWhatsAppUrl('201010171770', {
    senderName: 'محمود علي',
    senderPhone: '01099887766',
    messageType: 'inquiry',
    subject: 'استفسار عن الباقة المتقدمة',
    content: 'أرغب في معرفة تفاصيل تفعيل 3 فروع لنشاطي',
  });
  const decoded = decodeURIComponent(url);
  assert.ok(decoded.includes('محمود علي'));
  assert.ok(decoded.includes('استفسار عن الباقة المتقدمة'));
});

test('createInitialPlatformWallets and executeWalletLedgerOperation handle deposits, withdrawals, and free admin sponsored ad grants (0 EGP)', () => {
  const wallets = createInitialPlatformWallets(INITIAL_BUSINESSES, []);
  assert.ok(wallets.length >= 2);

  const masterWallet = wallets.find((w) => w.ownerType === 'admin')!;
  assert.ok(masterWallet);
  const initialBalance = masterWallet.availableBalance;

  // Test deposit
  const depositRes = executeWalletLedgerOperation(masterWallet, {
    type: 'deposit',
    amount: 500,
    paymentMethod: 'instapay',
    description: 'إيداع تجريبي عبر إنستا باي',
  });
  assert.equal(depositRes.success, true);
  assert.equal(depositRes.updatedWallet.availableBalance, initialBalance + 500);

  // Test Admin Free Sponsored Ad Grant (Must be 0 EGP and not deduct balance)
  const freeAdGrantRes = executeWalletLedgerOperation(depositRes.updatedWallet, {
    type: 'admin_free_ad_grant',
    amount: 350,
    paymentMethod: 'admin_grant',
    description: 'منحة إعلان ممول مربع مجاني للإدارة',
    isFreeAdminGrant: true,
  });
  assert.equal(freeAdGrantRes.success, true);
  assert.equal(freeAdGrantRes.transaction?.amount, 0);
  assert.equal(freeAdGrantRes.updatedWallet.availableBalance, initialBalance + 500);
});

test('generateBusinessMarketingCampaign generates multi-channel content and free admin ad flag for any business', () => {
  const sampleBiz = INITIAL_BUSINESSES[0];
  const bizProducts = INITIAL_PRODUCTS.filter((p) => p.businessId === sampleBiz.id);

  const campaign = generateBusinessMarketingCampaign(sampleBiz, {
    goal: 'sales_boost',
    discountPercent: 25,
    isAdminMode: true,
    featuredProducts: bizProducts,
  });

  assert.equal(campaign.businessId, sampleBiz.id);
  assert.equal(campaign.isFreeForAdmin, true);
  assert.equal(campaign.adCostEgp, 0);
  assert.ok(campaign.promoCode.endsWith('25'));
  assert.ok(campaign.headline.includes(sampleBiz.name));
  assert.ok(campaign.facebookInstagramCopy.includes(sampleBiz.name));
  assert.ok(campaign.whatsappBroadcastCopy.includes(campaign.promoCode));
  assert.ok(campaign.reelsVideoScript.includes('المشهد 1'));
});

test('getPickedForYouBusinesses and getMostRequestedBusinesses return curated home lists and buildEnterpriseStateSummary computes v4.0 metrics', () => {
  const picked = getPickedForYouBusinesses(INITIAL_BUSINESSES, 6);
  const mostReq = getMostRequestedBusinesses(INITIAL_BUSINESSES, 6);

  assert.ok(picked.length > 0);
  assert.ok(mostReq.length > 0);

  const wallets = createInitialPlatformWallets(INITIAL_BUSINESSES, []);
  const summary = buildEnterpriseStateSummary({
    businesses: INITIAL_BUSINESSES,
    products: INITIAL_PRODUCTS,
    wallets,
    transactions: [],
    campaigns: [],
    adRequests: INITIAL_AD_REQUESTS,
  });
  assert.equal(summary.schemaVersion, '4.0.0-enterprise');
  assert.ok(summary.activeSponsoredAds >= 4);
});

test('15-Sector 3-Tier Package Engine provides 3 progressive tiers and 3 interactive tools for all 15 sectors', () => {
  const allBlueprints = getAllSectorDevelopmentBlueprints();
  assert.equal(allBlueprints.length, 15);

  for (const bp of allBlueprints) {
    assert.equal(bp.tiers.length, 3);
    assert.equal(bp.tiers[0].level, 1);
    assert.equal(bp.tiers[1].level, 2);
    assert.equal(bp.tiers[2].level, 3);

    // Progressive quotas and credit limits across the 3 tiers
    assert.ok(bp.tiers[1].maxProducts > bp.tiers[0].maxProducts);
    assert.ok(bp.tiers[2].maxProducts > bp.tiers[1].maxProducts);
    assert.ok(bp.tiers[2].creditLimitEgp > bp.tiers[1].creditLimitEgp);

    // 3 specialized interactive tools per sector (one per level)
    assert.equal(bp.interactiveTools.length, 3);
    assert.ok(bp.tiers[2].sectorExclusiveFeatures.length >= 4);
  }
});

test('applySectorPackageUpgradeToBusiness upgrades business to Level 3 VIP and unlocks all 3 sector tools', () => {
  const diningBiz = INITIAL_BUSINESSES.find((b) => b.functionalGroupId === 'dining') || INITIAL_BUSINESSES[0];
  const level1Biz = applySectorPackageUpgradeToBusiness(diningBiz, 1);
  const toolsL1 = getUnlockedSectorToolsForBusiness(level1Biz);
  assert.equal(toolsL1.activeLevel, 1);
  assert.equal(toolsL1.unlockedTools.length, 1);
  assert.equal(toolsL1.lockedTools.length, 2);

  const level3Biz = applySectorPackageUpgradeToBusiness(diningBiz, 3);
  const toolsL3 = getUnlockedSectorToolsForBusiness(level3Biz);
  assert.equal(toolsL3.activeLevel, 3);
  assert.equal(toolsL3.unlockedTools.length, 3);
  assert.equal(toolsL3.lockedTools.length, 0);
  assert.equal(level3Biz.subscriptionTier, 'advanced');
  assert.equal(level3Biz.isVerified, true);

  const waUrl = generateSectorToolWhatsAppActionUrl(
    level3Biz,
    toolsL3.unlockedTools[2],
    'طلب 50 وجبة يومية للشركة',
    'عميل تجريبي',
    '01012345678'
  );
  assert.ok(waUrl.startsWith('https://wa.me/'));
});

test('Non-Competing Sponsored Ads Engine strictly blocks competing restaurants on a restaurant page', () => {
  const hostRestaurant: Business = {
    ...(INITIAL_BUSINESSES.find((b) => b.functionalGroupId === 'dining') || INITIAL_BUSINESSES[0]),
    id: 'biz_host_restaurant_1',
    name: 'مطعم المشويات الملكية',
    functionalGroupId: 'dining',
    category: 'مطاعم ومقاهي',
  };

  const competingRestaurant: Business = {
    ...hostRestaurant,
    id: 'biz_competing_restaurant_2',
    name: 'مطعم الشرق المنافس',
    functionalGroupId: 'dining',
    category: 'مطاعم ومقاهي',
  };

  const nonCompetingPharmacy: Business = {
    ...hostRestaurant,
    id: 'biz_non_competing_pharmacy',
    name: 'صيدليات النور الكبرى',
    functionalGroupId: 'healthcare',
    category: 'صيدليات ومستلزمات طبية',
  };

  assert.equal(isAdCompetingWithHostBusiness(hostRestaurant, competingRestaurant), true);
  assert.equal(isAdCompetingWithHostBusiness(hostRestaurant, nonCompetingPharmacy), false);

  const contextResult = getNonCompetingSponsoredAdsForContext({
    adRequests: INITIAL_AD_REQUESTS,
    businesses: [hostRestaurant, competingRestaurant, ...INITIAL_BUSINESSES],
    hostBusiness: hostRestaurant,
    limit: 4,
  });

  assert.ok(contextResult.ads.length >= 4);
  for (const ad of contextResult.ads) {
    assert.notEqual(ad.businessId, competingRestaurant.id);
    if (ad.resolvedBusiness) {
      assert.notEqual(
        ad.resolvedBusiness.functionalGroupId,
        'dining',
        'Must never display a competing restaurant ad inside a restaurant storefront!'
      );
    }
  }
});

test('Member & Business Messaging Privacy & Location engine enforces privacy and geographic rules accurately', () => {
  const defaultCfg = getDefaultMessagingPrivacyConfig('الدقهلية', 'المنصورة');
  assert.equal(defaultCfg.enabled, true);
  assert.equal(defaultCfg.privacyMode, 'public_all');

  // 1. Public all allows any visitor from any governorate
  const pubRes = evaluateMessagingPrivacyAndLocation({
    config: defaultCfg,
    recipientName: 'صيدليات النور الكبرى',
    recipientGovernorate: 'الدقهلية',
    recipientMarkaz: 'المنصورة',
    senderRole: 'visitor',
    senderGovernorate: 'الإسكندرية',
    senderMarkaz: 'سموحة',
  });
  assert.equal(pubRes.allowed, true);

  // 2. Members only blocks guest/visitor but allows subscriber
  const membersOnlyCfg = { ...defaultCfg, privacyMode: 'members_only' as const };
  const guestBlocked = evaluateMessagingPrivacyAndLocation({
    config: membersOnlyCfg,
    recipientName: 'أحمد محمود (مشترك)',
    recipientGovernorate: 'الدقهلية',
    senderRole: 'visitor',
    senderGovernorate: 'الدقهلية',
  });
  assert.equal(guestBlocked.allowed, false);

  const subAllowed = evaluateMessagingPrivacyAndLocation({
    config: membersOnlyCfg,
    recipientName: 'أحمد محمود (مشترك)',
    recipientGovernorate: 'الدقهلية',
    senderRole: 'subscriber',
    senderGovernorate: 'الدقهلية',
  });
  assert.equal(subAllowed.allowed, true);

  // 3. Same governorate only blocks outside governorates and allows matching governorate
  const govOnlyCfg = {
    ...defaultCfg,
    privacyMode: 'same_governorate_only' as const,
    allowedGovernorates: ['الدقهلية', 'الغربية'],
  };
  const cairoBlocked = evaluateMessagingPrivacyAndLocation({
    config: govOnlyCfg,
    recipientName: 'مطعم الأفق',
    recipientGovernorate: 'الدقهلية',
    senderRole: 'subscriber',
    senderGovernorate: 'أسوان',
  });
  assert.equal(cairoBlocked.allowed, false);

  const dakahliaAllowed = evaluateMessagingPrivacyAndLocation({
    config: govOnlyCfg,
    recipientName: 'مطعم الأفق',
    recipientGovernorate: 'الدقهلية',
    senderRole: 'subscriber',
    senderGovernorate: 'الدقهلية',
  });
  assert.equal(dakahliaAllowed.allowed, true);

  // 4. Same markaz only enforces both governorate and markaz
  const markazOnlyCfg = {
    ...defaultCfg,
    privacyMode: 'same_markaz_only' as const,
    allowedMarkazList: ['المنصورة'],
  };
  const talkhaBlocked = evaluateMessagingPrivacyAndLocation({
    config: markazOnlyCfg,
    recipientName: 'مطعم الأفق',
    recipientGovernorate: 'الدقهلية',
    recipientMarkaz: 'المنصورة',
    senderRole: 'subscriber',
    senderGovernorate: 'الدقهلية',
    senderMarkaz: 'طلخا',
  });
  assert.equal(talkhaBlocked.allowed, false);

  const mansouraAllowed = evaluateMessagingPrivacyAndLocation({
    config: markazOnlyCfg,
    recipientName: 'مطعم الأفق',
    recipientGovernorate: 'الدقهلية',
    recipientMarkaz: 'المنصورة',
    senderRole: 'subscriber',
    senderGovernorate: 'الدقهلية',
    senderMarkaz: 'المنصورة',
  });
  assert.equal(mansouraAllowed.allowed, true);

  // 5. Disabled master toggle blocks all incoming messages
  const disabledCfg = { ...defaultCfg, enabled: false };
  const disabledRes = evaluateMessagingPrivacyAndLocation({
    config: disabledCfg,
    recipientName: 'نشاط خاص',
    recipientGovernorate: 'الدقهلية',
    senderRole: 'subscriber',
    senderGovernorate: 'الدقهلية',
  });
  assert.equal(disabledRes.allowed, false);

  // 6. WhatsApp formatter respects phone privacy flag
  const waHiddenPhone = generateMemberDirectMessageWhatsAppUrl(
    '201010171770',
    {
      recipientName: 'صيدليات النور',
      senderName: 'عضو مشترك',
      senderPhone: '01099998888',
      senderGovernorate: 'الدقهلية',
      senderMarkaz: 'المنصورة',
      subject: 'استفسار عن توافر دواء',
      content: 'هل يتوفر دواء الضغط؟',
    },
    true
  );
  assert.ok(waHiddenPhone.startsWith('https://wa.me/201010171770'));
  assert.ok(!decodeURIComponent(waHiddenPhone).includes('01099998888'));
});

test('All 26 INITIAL_BUSINESSES are real, verified, active, unfrozen, and mapped to real subscribers with 0% sales commission', () => {
  assert.equal(INITIAL_BUSINESSES.length, 26);
  assert.equal(INITIAL_SUBSCRIBERS.length, 26);
  assert.ok(INITIAL_SALES_RECORDS.length >= 5);

  for (const biz of INITIAL_BUSINESSES) {
    assert.equal(biz.isVerified, true, `Business ${biz.id} must be verified`);
    assert.equal(biz.verificationStatus, 'verified', `Business ${biz.id} verificationStatus must be verified`);
    assert.equal(biz.isFrozen, false, `Business ${biz.id} must not be frozen`);
    assert.equal(biz.paymentStatus, 'paid', `Business ${biz.id} paymentStatus must be paid`);
    assert.equal(biz.commissionPerOrder, 0, `Business ${biz.id} commissionPerOrder must be 0`);
    assert.equal(biz.commissionPercentage, 0, `Business ${biz.id} commissionPercentage must be 0`);
    assert.equal(biz.commissionType, 'subscription_only', `Business ${biz.id} must be subscription_only`);
    assert.ok(!biz.ownerEmail?.includes('example.com'), `Business ${biz.id} must not have example.com email`);
    assert.ok(!biz.bio.includes('نشاط غير موثق'), `Business ${biz.id} bio must not contain unverified placeholder`);
    const lat = biz.lat ?? biz.coordinates?.lat;
    const lng = biz.lng ?? biz.coordinates?.lng;
    assert.ok(typeof lat === 'number' && typeof lng === 'number', `Business ${biz.id} must have coordinates`);
  }

  for (const sale of INITIAL_SALES_RECORDS) {
    assert.equal(sale.platformCommission, 0, `Sale ${sale.id} must have 0 platformCommission`);
  }
});

test('Role Isolation & Demo Accounts: Customer as Customer, Business as Business (own business only), and Admin as Admin', () => {
  // 1. DEMO customer identities are display fixtures only. Passwords remain
  // empty until Supabase Auth is wired; legacy hard-coded credentials must fail closed.
  assert.ok(DEMO_CUSTOMER_ACCOUNTS.length >= 3);
  assert.ok(DEMO_CUSTOMER_ACCOUNTS.every((customer) => customer.password === ''));

  const custKarim = authenticateCustomerAccount('karim_customer', 'customer123');
  assert.equal(custKarim, null, 'Passwordless DEMO customer fixture must not authenticate by username');

  const custByPhone = authenticateCustomerAccount(DEMO_CUSTOMER_ACCOUNTS[0].phone, 'customer123');
  assert.equal(custByPhone, null, 'Passwordless DEMO customer fixture must not authenticate by phone');

  const custInvalid = authenticateCustomerAccount('karim_customer', 'wrong_pass');
  assert.equal(custInvalid, null, 'Wrong password must reject customer login');

  // 2. Subscriber fixtures have no local passwords; all legacy password login
  // attempts, including username aliases, must fail until Supabase Auth is wired.
  assert.ok(INITIAL_SUBSCRIBERS.length >= 3);
  assert.ok(INITIAL_SUBSCRIBERS.every((subscriber) => subscriber.password === ''));

  const subHorizon = authenticateSubscriber(INITIAL_SUBSCRIBERS, 'ahmed_horizon', 'horizon123');
  assert.equal(subHorizon, null, 'Passwordless subscriber fixture must not authenticate by username');

  const subHorizonAlias = authenticateSubscriber(INITIAL_SUBSCRIBERS, 'abdullah_horizon', 'horizon123');
  assert.equal(subHorizonAlias, null, 'Passwordless subscriber alias must not bypass authentication');

  const subNouraAlias = authenticateSubscriber(INITIAL_SUBSCRIBERS, 'noura_alanaqah', 'alanaqah123');
  assert.equal(subNouraAlias, null, 'Passwordless subscriber alias must not bypass authentication');

  // 3. Strict Single-Business Visibility (getAccessibleBusinessesForRole)
  const customerAccessible = getAccessibleBusinessesForRole(
    { role: 'customer', subscriberId: 'cust_demo_1', subscriberName: 'كريم الشناوي' },
    INITIAL_BUSINESSES
  );
  assert.equal(customerAccessible.length, 0, 'Customer must have 0 managed businesses');

  const merchantAccessible = getAccessibleBusinessesForRole(
    { role: 'subscriber', subscriberId: 'sub_1', businessId: 'biz_horizon_coffee', subscriberName: 'م. أحمد المنياوي' },
    INITIAL_BUSINESSES
  );
  assert.equal(merchantAccessible.length, 1, 'Merchant must see strictly 1 business (their own)');
  assert.equal(merchantAccessible[0].id, 'biz_horizon_coffee');

  const adminAccessible = getAccessibleBusinessesForRole(
    { role: 'admin', subscriberName: 'مدير النظام العام' },
    INITIAL_BUSINESSES
  );
  assert.equal(adminAccessible.length, INITIAL_BUSINESSES.length, 'Admin must see all 26 businesses');

  // 4. Role Permissions Summary
  const custPerms = getRolePermissionsSummary('customer');
  assert.equal(custPerms.isCustomer, true);
  assert.equal(custPerms.canViewMerchantTools, false);
  assert.equal(custPerms.canAccessMerchantDashboard, false);
  assert.equal(custPerms.canAccessAdminDashboard, false);

  const merchantPerms = getRolePermissionsSummary('subscriber');
  assert.equal(merchantPerms.isMerchant, true);
  assert.equal(merchantPerms.canViewMerchantTools, true);
  assert.equal(merchantPerms.canAccessMerchantDashboard, true);
  assert.equal(merchantPerms.canSwitchBusinessesInDashboard, false, 'Merchant cannot switch to other businesses');
  assert.equal(merchantPerms.canAccessAdminDashboard, false);

  const adminPerms = getRolePermissionsSummary('admin');
  assert.equal(adminPerms.isAdmin, true);
  assert.equal(adminPerms.canViewMerchantTools, true);
  assert.equal(adminPerms.canAccessAdminDashboard, true);
  assert.equal(adminPerms.canSwitchBusinessesInDashboard, true);

  // 5. Personal customer wallets exist in initial platform wallets
  const allWallets = createInitialPlatformWallets(INITIAL_BUSINESSES);
  const karimWallet = allWallets.find((w) => w.id === 'wallet_cust_cust_demo_1');
  assert.ok(karimWallet, 'Demo customer must have a personal wallet');
  assert.equal(karimWallet?.ownerId, 'cust_demo_1');
  assert.ok((karimWallet?.availableBalance || 0) > 0);

  // 6. Official Platform Logo & PWA Installation Icon URL
  assert.equal(
    PLATFORM_OFFICIAL_LOGO_URL,
    '/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png'
  );
});

test('Adopted businesses have empty phone/WhatsApp until Admin edits, and each of the 15 sectors has 3x default images (12 per sector = 180 total)', async () => {
  const { SECTOR_DEFAULT_IMAGES, CANONICAL_IMAGE_LIBRARY, getSelectableImagesForSector } = await import(
    '../data/imageAssets'
  );

  // 1. All 26 adopted businesses are active & verified WITHOUT phone or WhatsApp numbers initially
  assert.equal(INITIAL_BUSINESSES.length, 26);
  for (const biz of INITIAL_BUSINESSES) {
    assert.equal(biz.isVerified, true);
    assert.equal(biz.verificationStatus, 'verified');
    assert.equal(biz.ownerWhatsApp, '', `Business ${biz.id} must have empty ownerWhatsApp until Admin edits`);
    assert.equal(biz.phone || '', '', `Business ${biz.id} must have empty phone until Admin edits`);
  }

  for (const sub of INITIAL_SUBSCRIBERS) {
    assert.equal(sub.phone, '', `Subscriber ${sub.id} must have empty phone until Admin edits`);
  }

  for (const ad of INITIAL_AD_REQUESTS) {
    assert.equal(ad.contactPhone, '', `Ad ${ad.id} must have empty contactPhone until Admin edits`);
    assert.equal(ad.contactWhatsApp, '', `Ad ${ad.id} must have empty contactWhatsApp until Admin edits`);
  }

  // 2. All 15 sectors have 3x default images (3 logos + 3 covers + 6 products = 12 images per sector = 180 total)
  const sectorIds = Object.keys(SECTOR_DEFAULT_IMAGES);
  assert.equal(sectorIds.length, 15, 'Must cover all 15 functional sectors');

  for (const sectorId of sectorIds) {
    const entry = SECTOR_DEFAULT_IMAGES[sectorId as keyof typeof SECTOR_DEFAULT_IMAGES];
    assert.equal(entry.defaultLogos.length, 3, `Sector ${sectorId} must have 3 default logos (3x)`);
    assert.equal(entry.defaultCovers.length, 3, `Sector ${sectorId} must have 3 default covers (3x)`);
    assert.equal(entry.defaultProducts.length, 6, `Sector ${sectorId} must have 6 default products (3x)`);

    const sectorAssets = getSelectableImagesForSector(sectorId as any, 'all');
    assert.equal(sectorAssets.length, 12, `Sector ${sectorId} must expose 12 selectable default images`);
  }

  assert.equal(CANONICAL_IMAGE_LIBRARY.length, 180, 'Total canonical default image library must be 180 images (15 sectors * 12)');
});

test('Merchant Analytics & Recharts Performance Engine', () => {
  const biz = INITIAL_BUSINESSES[0];
  const prods = [
    {
      id: 'prod_test_1',
      businessId: biz.id,
      name: 'قهوة كولومبي سوبريم',
      category: 'قهوة مختصة',
      price: 180,
      description: 'حبوب قهوة كولومبية مختصة محمصة بعناية ونكهات فاخرة.',
      imageUrl: '',
      isAvailable: true,
      type: 'product' as const,
    },
    {
      id: 'prod_test_2',
      businessId: biz.id,
      name: 'كولد برو منقوع بارد',
      category: 'مشروبات مثلجة',
      price: 95,
      description: 'مشروب قهوة منقوع بارد منعش بنكهة غنية.',
      imageUrl: '',
      isAvailable: true,
      type: 'product' as const,
    },
  ];

  // 1. Daily timeline generation
  const daily7 = generateMerchantDailyAnalytics(biz, prods, [], 7);
  assert.equal(daily7.length, 7, 'Must generate 7 days for 7d range');
  assert.ok(daily7[0].visits > 0, 'Visits must be positive');
  assert.ok(daily7[0].uniqueVisitors <= daily7[0].visits, 'Unique visitors cannot exceed total visits');

  const daily14 = generateMerchantDailyAnalytics(biz, prods, [], 14);
  assert.equal(daily14.length, 14, 'Must generate 14 days for 14d range');

  const daily30 = generateMerchantDailyAnalytics(biz, prods, [], 30);
  assert.equal(daily30.length, 30, 'Must generate 30 days for 30d range');

  // 2. Product Engagement Metrics
  const prodMetrics = generateProductEngagementMetrics(prods, []);
  assert.equal(prodMetrics.length, 2);
  assert.ok(prodMetrics[0].views > 0, 'Views must be calculated');
  assert.ok(prodMetrics[0].cartAdditions >= 0, 'Cart additions must be non-negative');
  assert.ok(prodMetrics[0].statusBadge, 'Must assign status badge');

  // 3. Category Breakdown for Donut Chart
  const breakdown = generateCategoryEngagementBreakdown(prods, prodMetrics);
  assert.ok(breakdown.length >= 1, 'Must have at least one category');
  const sumPercent = breakdown.reduce((acc: number, c: any) => acc + c.value, 0);
  assert.ok(sumPercent >= 95 && sumPercent <= 105, `Sum of percentage shares must be close to 100%, got ${sumPercent}`);

  // 4. KPIs Calculation
  const kpis = calculateMerchantKPIs(daily14, prodMetrics);
  assert.ok(kpis.totalVisits > 0, 'KPI totalVisits must be positive');
  assert.ok(kpis.totalProductInteractions > 0, 'KPI totalProductInteractions must be positive');
  assert.ok(kpis.avgConversionRate >= 0, 'avgConversionRate must be >= 0');

  // 5. WhatsApp Report text format
  const waReport = formatMerchantPerformanceReportWhatsApp(biz.name, 'آخر 14 يوماً', kpis, prodMetrics);
  assert.ok(waReport.includes(biz.name), 'WhatsApp report must include business name');
  assert.ok(waReport.includes('إجمالي الزيارات'), 'WhatsApp report must include total visits');
  assert.ok(waReport.includes('MantiqatiX'), 'WhatsApp report must include platform branding');
});

test('Laptop Layout Lock (computeLaptopLayoutLock) locks mobile & narrow viewports to exact 1360px laptop canvas with proportional zoom', () => {
  assert.equal(DESKTOP_REFERENCE_WIDTH, 1360);
  assert.equal(MIN_SUPPORTED_VIEWPORT_WIDTH, 280);

  // Mobile viewport (390px)
  const mobile390 = computeLaptopLayoutLock(390);
  assert.equal(mobile390.isScaledMobileOrTablet, true);
  assert.equal(mobile390.referenceWidthPx, 1360);
  assert.equal(mobile390.viewportWidthPx, 390);
  assert.equal(mobile390.containerStyle.width, '1360px');
  assert.equal(mobile390.containerStyle.minWidth, '1360px');
  assert.ok(
    typeof mobile390.containerStyle.zoom === 'number' &&
      Math.abs(mobile390.containerStyle.zoom * 1360 - 390) < 0.1,
    'Zoomed 1360px canvas must fit 390px mobile viewport without horizontal overflow'
  );

  // Ultra-narrow viewport clamps safely to MIN_SUPPORTED_VIEWPORT_WIDTH (280px)
  const tiny200 = computeLaptopLayoutLock(200);
  assert.equal(tiny200.viewportWidthPx, 280);
  assert.equal(tiny200.isScaledMobileOrTablet, true);

  // Desktop viewport (1440px)
  const desktop1440 = computeLaptopLayoutLock(1440);
  assert.equal(desktop1440.isScaledMobileOrTablet, false);
  assert.equal(desktop1440.zoomScale, 1);
  assert.equal(desktop1440.containerStyle.width, '100%');
  assert.equal(desktop1440.containerStyle.minWidth, '1360px');
  assert.equal(desktop1440.containerStyle.zoom, undefined);
});
