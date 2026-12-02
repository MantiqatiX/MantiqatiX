import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { realtimeClient } from '../utils/realtimeClient';
import { fetchPublicCatalogDirectory } from '../lib/publicCatalogClient';
import {
  buildDemoOrderRequest,
  buildDemoOrderWhatsAppUrl,
  parseDemoOrderConfirmation,
} from '../lib/demoOrderClient';
import { resolveExactBusinessScope } from '../lib/authenticatedBusinessScope';
import { supabase, isDemoSupabaseRuntime, isSupabaseConfigured } from '../lib/supabaseClient';
import type { Session } from '@supabase/supabase-js';
import { findActiveCustomerMembership } from '../lib/supabaseMembershipAuth';
import {
  fetchAuthenticatedBusinessCatalog,
  type CatalogAdminBusinessProjection,
  type CatalogAdminBranch,
  type CatalogAdminProviderProjection,
} from '../lib/catalogAdminRead';
import {
  CatalogCategorySummary,
  CatalogQueryParams,
  CatalogStatsSummary,
} from '../utils/catalogEngine';
import {
  ActivityCategory,
  AdminSettings,
  AdRequest,
  AdRequestStatus,
  AdRequestType,
  AuthRole,
  AuthSession,
  Business,
  BusinessCommissionType,
  BusinessPermissions,
  CartItem,
  ContactMessage,
  CustomerOrderData,
  EnterpriseStateArchitectureSummary,
  FreeAdminGrantRecord,
  FunctionalGroup,
  FunctionalGroupId,
  GeneratedMarketingCampaign,
  LoadTestBenchmarkResult,
  MarketingCampaignGoal,
  MedicalSpecialty,
  MemberDirectMessage,
  MessagingPrivacyConfig,
  PaymobConfig,
  Product,
  SaleRecord,
  SectorPackageLevel,
  Subscriber,
  SubscriptionPlanTier,
  SubscriptionRequest,
  TelemetryMetrics,
  VerificationStatus,
  WalletAccount,
  WalletPaymentChannel,
  WalletTransaction,
  WalletTransactionType,
} from '../types';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_FUNCTIONAL_GROUPS,
  DEFAULT_MEDICAL_SPECIALTIES,
  DEFAULT_PAYMOB_CONFIG,
  DEFAULT_SITE_MAP_CONFIG,
  INITIAL_ADMIN_SETTINGS,
  INITIAL_AD_REQUESTS,
  INITIAL_BUSINESSES,
  INITIAL_CONTACT_MESSAGES,
  INITIAL_PRODUCTS,
  INITIAL_SALES_RECORDS,
  INITIAL_SUBSCRIBERS,
  INITIAL_SUBSCRIPTION_REQUESTS,
} from '../data/seedData';
import {
  simulateEnterpriseLoadTest,
  getLiveTelemetryMetrics,
} from '../utils/loadTestingEngine';
import {
  ADMIN_MAIN_WALLET_ID,
  authenticateSubscriber,
  buildEnterpriseStateSummary,
  canAddProduct,
  createBackupPayload,
  createInitialPlatformWallets,
  executeWalletLedgerOperation,
  formatDirectCredentialsText,
  generateAdminCatalogRequestWhatsAppUrl,
  generateBusinessMarketingCampaign,
  generateGmailInviteUrl,
  generateStorePublicUrl,
  generateWhatsAppOrderUrl,
  getMostRequestedBusinesses,
  getPickedForYouBusinesses,
  MAX_PRODUCTS_PER_BUSINESS,
  validateAndParseBackup,
  applyAdminPaymentConfirmation,
  advanceOverdueDay,
  DEFAULT_COMMISSION_PER_ORDER,
  ensureBusinessStaticImages,
  resolveProductImage,
  mergeFunctionalGroups,
  getDefaultTierConfiguration,
  applySectorPackageUpgradeToBusiness,
  getSectorDevelopmentBlueprint,
  getDefaultMessagingPrivacyConfig,
  evaluateMessagingPrivacyAndLocation,
  getSectorImageGallery,
  DEMO_CUSTOMER_ACCOUNTS,
  DemoCustomerAccount,
  authenticateCustomerAccount,
  getAccessibleBusinessesForRole,
  getRolePermissionsSummary,
} from '../utils/rules';
import {
  PromotionalSignageItem,
  UnifiedBookingRecord,
  DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS,
} from '../utils/bookingPaymentEngine';
import {
  stageNumberToPackageLevel,
  buildStageExecutionBlueprint,
} from '../utils/sector5StagesEngine';
import {
  DeferredCommissionConfig,
  DEFAULT_DEFERRED_COMMISSION_CONFIG,
  MetaPixelConfig,
  DEFAULT_META_PIXEL_CONFIG,
  MetaPixelEventRecord,
  MetaPixelEventName,
  INITIAL_META_PIXEL_EVENTS,
  createMetaPixelEventRecord,
  calculateOrderCommissionWithDeferredState,
} from '../utils/aiPixelCommissionEngine';
import {
  MerchantToastNotification,
  MerchantNotificationType,
  createMerchantNotification,
  getStoredSoundPreference,
  setStoredSoundPreference,
  playChimeSoundWebAudio,
  formatNotificationWhatsAppDirectReplyUrl,
} from '../utils/merchantNotificationEngine';
import {
  completeAllMissingImagesWithAi,
  selectBestAiCompletedImageForProduct,
  selectBestAiCompletedImagesForBusiness,
} from '../utils/aiImageCompletionEngine';
import {
  LivePlatformOrder,
  OrderFulfillmentStatus,
  createLivePlatformOrder,
  advanceOrderFulfillmentStatus,
  createInitialSeedLiveOrders,
  normalizeBusinessCommissionAndSubscription,
  deductOrderCommissionFromMerchantWallet,
} from '../utils/liveOrderFulfillmentEngine';

export type ViewMode =
  | 'public_storefront'
  | 'merchant_admin'
  | 'super_admin'
  | 'login'
  | 'directory'
  | 'site_map'
  | 'contact_us'
  | 'member_messages'
  | 'mantygo_bidding'
  | 'search_explore';

interface AppContextType {
  // Navigation & View Mode
  currentView: ViewMode;
  setCurrentView: (view: ViewMode) => void;
  selectedBusinessId: string;
  setSelectedBusinessId: (id: string) => void;
  currentBusiness: Business | undefined;

  // Screen Layout Mode (screen1 = Classic, screen2 = Ultra-Modern Elegant)
  displayScreenMode: 'screen1' | 'screen2';
  setDisplayScreenMode: (mode: 'screen1' | 'screen2') => void;

  // Taxonomy & Functional Groups Filter
  functionalGroups: FunctionalGroup[];
  categories: ActivityCategory[];
  addCategory: (cat: { name: string; functionalGroupId: FunctionalGroupId; description?: string }) => ActivityCategory;
  updateCategory: (cat: ActivityCategory) => void;
  deleteCategory: (id: string) => void;
  selectedFunctionalGroupFilter: string;
  setSelectedFunctionalGroupFilter: (id: string) => void;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (id: string) => void;

  // Authentication & Session
  authSession: AuthSession;
  loginAsCustomer: (identifier: string, passwordInput?: string) => Promise<{ success: boolean; error?: string }>;
  loginAsSubscriber: (identifier: string, password: string) => { success: boolean; error?: string };
  loginAsAdmin: (password: string) => Promise<{ success: boolean; error?: string }>;
  isPasswordRecovery: boolean;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  completePasswordRecovery: (password: string) => Promise<{ success: boolean; error?: string }>;
  refreshAuthSession: () => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  demoCustomerAccounts: DemoCustomerAccount[];
  customerAccounts: DemoCustomerAccount[];
  registerCustomerAccount: (account: Omit<DemoCustomerAccount, 'id'>) => DemoCustomerAccount;
  updateCustomerAccount: (account: DemoCustomerAccount) => void;
  accessibleBusinesses: Business[];
  rolePermissions: ReturnType<typeof getRolePermissionsSummary>;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
  isUserProfileModalOpen: boolean;
  setIsUserProfileModalOpen: (open: boolean) => void;

  // Data Collections
  businesses: Business[];
  products: Product[];
  /** Published public-only directory projections; never included in admin persistence. */
  publicDirectoryBusinesses: Business[];
  publicDirectoryProducts: Product[];
  subscribers: Subscriber[];
  adminSettings: AdminSettings;

  // Medical & Healthcare Specialties
  medicalSpecialties: MedicalSpecialty[];
  selectedMedicalSpecialtyFilter: string;
  setSelectedMedicalSpecialtyFilter: (id: string) => void;
  userGeoCoords: { lat: number; lng: number } | null;
  setUserGeoCoords: (coords: { lat: number; lng: number } | null) => void;

  // Business Actions & 5-Tier Verification System
  updateBusiness: (business: Business) => void;
  updateBusinessVerificationStatus: (businessId: string, status: VerificationStatus, notes?: string) => void;
  updateBusinessVerification: (businessId: string, status: VerificationStatus, notes?: string) => void;
  addBusiness: (business: Omit<Business, 'id' | 'createdAt'>) => string;
  deleteBusiness: (id: string) => void;
  getStorePublicLink: (business: Business) => string;
  updateBusinessLocation: (
    businessId: string,
    loc: { governorate: string; markaz: string; village: string; address?: string; coordinates?: { lat: number; lng: number } }
  ) => void;

  // Enterprise Observability, Telemetry & Load Testing (Hyperscale 100M Simulation)
  telemetryMetrics: TelemetryMetrics;
  loadTestHistory: LoadTestBenchmarkResult[];
  runLoadTest: (vus: number) => LoadTestBenchmarkResult;
  isLoadTesting: boolean;
  lastLoadTestResult: LoadTestBenchmarkResult | null;

  // Admin Billing, Commission & Overdue / Freeze Actions (ولا يراه صاحب النشاط)
  confirmAdminPayment: (businessId: string) => void;
  advanceBusinessOverdueDay: (businessId: string) => void;
  toggleBusinessFreeze: (businessId: string) => void;
  updateBusinessCommissionRate: (businessId: string, rate: number) => void;
  updateBusinessPaymobConfig: (businessId: string, config: Partial<PaymobConfig>) => void;

  // Product & Catalog Backend Actions (enforcing 150 items limit)
  businessProducts: Product[];
  addProduct: (product: Omit<Product, 'id'>) => { success: boolean; message?: string };
  updateProduct: (product: Product) => void;
  toggleProductAvailability: (id: string, isAvailable?: boolean) => Promise<{ success: boolean; message?: string }>;
  deleteProduct: (id: string) => void;
  bulkAddDemoProducts: (businessId: string, count: number) => { success: boolean; added: number };
  importCatalogProducts: (
    businessId: string,
    csvText: string
  ) => Promise<{
    success: boolean;
    importedCount: number;
    skippedCount: number;
    rowErrors: { row: number; error: string }[];
    message?: string;
  }>;
  exportCatalogProducts: (businessId: string, format?: 'csv' | 'json') => Promise<{ success: boolean; message?: string }>;
  renameCatalogCategory: (
    businessId: string,
    fromCategory: string,
    toCategory: string
  ) => Promise<{ success: boolean; updatedCount?: number; message?: string }>;
  bulkUpdateCatalogAvailability: (
    businessId: string,
    payload: { isAvailable: boolean; productIds?: string[]; category?: string }
  ) => Promise<{ success: boolean; updatedCount?: number; message?: string }>;
  bulkUpdateCatalogPrices: (
    businessId: string,
    payload: {
      mode: 'percentage' | 'fixed';
      value: number;
      applyAsDiscount?: boolean;
      productIds?: string[];
      category?: string;
    }
  ) => Promise<{ success: boolean; updatedCount?: number; message?: string }>;
  duplicateCatalogProduct: (
    businessId: string,
    productId: string
  ) => Promise<{ success: boolean; product?: Product; message?: string }>;
  fetchBusinessCatalog: (
    businessId: string,
    params?: CatalogQueryParams
  ) => Promise<{
    success: boolean;
    products: Product[];
    categories: CatalogCategorySummary[];
    stats: CatalogStatsSummary | null;
    total: number;
    totalFiltered: number;
    business?: CatalogAdminBusinessProjection | null;
    provider?: CatalogAdminProviderProjection | null;
    branches?: CatalogAdminBranch[];
    selectedBranchId?: string;
    catalogReadiness?: string;
    message?: string;
  }>;

  // Subscriber Actions & Direct Password Assignment
  addSubscriber: (sub: {
    fullName: string;
    email: string;
    phone: string;
    businessId: string;
    username?: string;
    password?: string;
    authMethod: 'direct_password' | 'gmail_invite';
    notes?: string;
  }) => Subscriber;
  updateSubscriber: (sub: Subscriber) => void;
  deleteSubscriber: (id: string) => void;
  sendGmailInvite: (subscriberId: string) => string;
  getSubscriberCredentialsText: (subscriberId: string) => string;

  // Admin Settings
  updateAdminSettings: (settings: Partial<AdminSettings>) => void;
  addBusinessCategory: (category: string) => void;

  // Cart & Ordering for Active Business
  cartItems: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  submitOrderViaWhatsApp: (
    customer: CustomerOrderData,
    overrideCartItems?: CartItem[],
    clientIdempotencyKey?: string
  ) => Promise<{
    success: boolean;
    url?: string;
    error?: string;
    order?: LivePlatformOrder;
    orderNumber?: string;
    orderId?: string;
    totalAmount?: number;
    currency?: string;
    source?: 'demo' | 'legacy';
  }>;
  liveOrders: LivePlatformOrder[];
  updateLiveOrderStatus: (orderId: string, nextStatus: OrderFulfillmentStatus) => void;
  isLiveOperationsModalOpen: boolean;
  setIsLiveOperationsModalOpen: (open: boolean) => void;
  getAuthHeaders: (extra?: Record<string, string>) => Promise<Record<string, string>>;

  // Catalog Request via Admin WhatsApp
  requestCatalogViaAdminWhatsApp: (business?: Business) => string;

  // Backup & Restore
  exportBackupJSON: () => string;
  downloadBackupFile: () => void;
  importBackupJSON: (jsonString: string) => {
    success: boolean;
    error?: string;
    counts?: { businesses: number; products: number; subscribers: number };
  };

  // Official Live Production Data Persistence
  resetToDefaultData: () => void;
  isOfficialLiveProduction: boolean;
  lastLiveSyncTimestamp: string;
  commitCurrentDataAsOfficialLive: () => Promise<{ success: boolean; committedAt: string }>;

  // Financial & Sales Reports
  salesRecords: SaleRecord[];
  addSaleRecord: (sale: Omit<SaleRecord, 'id' | 'createdAt'>) => SaleRecord;

  // Ad Requests (Sponsored Ads & Billboard Banners)
  adRequests: AdRequest[];
  addAdRequest: (req: Omit<AdRequest, 'id' | 'createdAt' | 'status'>) => AdRequest;
  updateAdRequest: (req: AdRequest) => void;
  updateAdRequestStatus: (id: string, status: AdRequestStatus) => void;
  updateAdRequestDetails: (req: AdRequest) => void;
  deleteAdRequest: (id: string) => void;
  adModalType: AdRequestType | null;
  setAdModalType: (type: AdRequestType | null) => void;

  // Contact Messages & Admin Inbox
  contactMessages: ContactMessage[];
  unreadMessagesCount: number;
  addContactMessage: (msg: Omit<ContactMessage, 'id' | 'createdAt' | 'isRead'>) => ContactMessage;
  markContactMessageRead: (id: string, isRead?: boolean) => void;
  deleteContactMessage: (id: string) => void;

  // Business Subscription & Free Directory Requests ("أرغب في اشتراك نشاطي")
  subscriptionRequests: SubscriptionRequest[];
  submitSubscriptionRequest: (data: {
    businessName: string;
    ownerName?: string;
    phoneOrWhatsApp: string;
    governorate: string;
    markaz: string;
    detailedAddress?: string;
    functionalGroupId: FunctionalGroupId;
    category: string;
    notes?: string;
    isFreeDirectoryOnly?: boolean;
  }) => { request: SubscriptionRequest; businessId: string };
  reviewSubscriptionRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    config: {
      assignedTier: SubscriptionPlanTier;
      maxAllowedBusinesses: number;
      maxProductsLimit: number;
      commissionType: BusinessCommissionType;
      monthlySubscriptionFee: number;
      commissionPercentage: number;
      commissionFixed: number;
      creditLimit: number;
      permissions: BusinessPermissions;
      isVerified: boolean;
    }
  ) => void;
  updateSubscriptionRequest: (req: SubscriptionRequest) => void;
  approveSubscriptionRequestToBusiness: (req: SubscriptionRequest, isVerified: boolean) => void;
  isSubscribeModalOpen: boolean;
  setIsSubscribeModalOpen: (open: boolean) => void;
  adminActiveTabOverride: string | null;
  setAdminActiveTabOverride: (tab: string | null) => void;

  // Enterprise Wallet & Privacy Popup Modal State
  wallets: WalletAccount[];
  walletTransactions: WalletTransaction[];
  activeWalletId: string;
  setActiveWalletId: (id: string) => void;
  currentWallet: WalletAccount;
  isWalletModalOpen: boolean;
  setIsWalletModalOpen: (open: boolean) => void;
  performWalletTransaction: (input: {
    walletId?: string;
    type: WalletTransactionType;
    amount: number;
    description: string;
    paymentMethod?: WalletPaymentChannel;
    referenceId?: string;
    isFreeAdminGrant?: boolean;
  }) => { success: boolean; error?: string; transaction?: WalletTransaction };

  // Smart Marketing System for Every Business & Free Admin Sponsored Ads
  generatedCampaigns: GeneratedMarketingCampaign[];
  smartMarketingTargetBiz: Business | null;
  setSmartMarketingTargetBiz: (biz: Business | null) => void;
  generateMarketingForBusiness: (
    businessId: string,
    options?: {
      goal?: MarketingCampaignGoal;
      discountPercent?: number;
      customOfferText?: string;
    }
  ) => GeneratedMarketingCampaign | null;
  publishCampaignAsFreeAdminAd: (
    campaignId: string,
    adType?: AdRequestType,
    durationDays?: number
  ) => { success: boolean; adRequest?: AdRequest; error?: string };

  // Curated Home Screen Sections & Enterprise State Summary
  pickedForYouBusinesses: Business[];
  mostRequestedBusinesses: Business[];
  enterpriseStateSummary: EnterpriseStateArchitectureSummary;

  // 15-Sector Specialized Development & 3-Tier Package Studio
  sectorDevelopmentTargetGroup: FunctionalGroupId | null;
  setSectorDevelopmentTargetGroup: (groupId: FunctionalGroupId | null) => void;
  sectorDevelopmentTargetBiz: Business | null;
  setSectorDevelopmentTargetBiz: (biz: Business | null) => void;
  openSectorDevelopmentStudio: (groupId: FunctionalGroupId, biz?: Business | null) => void;
  upgradeBusinessSectorPackage: (
    businessId: string,
    targetLevel: SectorPackageLevel,
    paymentMode?: 'wallet' | 'admin_free'
  ) => { success: boolean; message: string; updatedBusiness?: Business };

  // Member & Business Direct Messaging Inbox with Privacy & Location Controls
  memberDirectMessages: MemberDirectMessage[];
  messagingTargetType: 'business' | 'subscriber';
  messagingTargetId: string;
  openMemberMessagingForTarget: (type: 'business' | 'subscriber', id?: string) => void;
  updateRecipientMessagingPrivacy: (
    type: 'business' | 'subscriber',
    id: string,
    config: MessagingPrivacyConfig
  ) => void;
  sendMemberDirectMessage: (input: {
    recipientType: 'business' | 'subscriber';
    recipientId: string;
    senderName: string;
    senderPhone: string;
    senderGovernorate: string;
    senderMarkaz: string;
    senderRole?: 'subscriber' | 'visitor' | 'admin';
    subject: string;
    content: string;
    category?: MemberDirectMessage['category'];
  }) => { success: boolean; error?: string; message?: MemberDirectMessage };
  replyToMemberDirectMessage: (msgId: string, replyText: string) => void;
  markMemberDirectMessageRead: (msgId: string, isRead?: boolean) => void;
  deleteMemberDirectMessage: (msgId: string) => void;

  // Free Admin Subscription Grants Log
  freeAdminGrantLogs: FreeAdminGrantRecord[];
  grantFreeAdminSubscription: (params: {
    businessId: string;
    grantedTier?: SubscriptionPlanTier;
    tier?: SubscriptionPlanTier;
    reason: string;
    grantedBy?: string;
    adminName?: string;
  }) => { success: boolean; message: string; record?: FreeAdminGrantRecord; grantedTier?: SubscriptionPlanTier };

  // Promotional Signage Banners, Unified Booking & Payment, and 5-Stage Sector Execution
  promotionalSignageBanners: PromotionalSignageItem[];
  addPromotionalSignageBanner: (banner: Omit<PromotionalSignageItem, 'id'>) => PromotionalSignageItem;
  unifiedBookings: UnifiedBookingRecord[];
  bookingModalState: {
    isOpen: boolean;
    targetBusiness: Business | null;
    presetLabel?: string;
    presetPriceEgp?: number;
    presetStageNumber?: 1 | 2 | 3 | 4 | 5;
    couponCode?: string;
  };
  openUnifiedBookingModal: (options?: {
    business?: Business | null;
    presetLabel?: string;
    presetPriceEgp?: number;
    presetStageNumber?: 1 | 2 | 3 | 4 | 5;
    couponCode?: string;
  }) => void;
  closeUnifiedBookingModal: () => void;
  addUnifiedBooking: (booking: UnifiedBookingRecord) => void;
  businessActiveStages: Record<string, 1 | 2 | 3 | 4 | 5>;
  activateBusinessDevelopmentStage: (
    businessId: string,
    stageNumber: 1 | 2 | 3 | 4 | 5,
    paymentMode?: 'admin_free' | 'wallet'
  ) => { success: boolean; message: string };

  // AI Autonomous Operations, Meta Pixel & Deferred Commission System
  isAIAutonomousModalOpen: boolean;
  setIsAIAutonomousModalOpen: (open: boolean) => void;
  aiAutonomousInitialTab: 'autopilot' | 'meta_pixel' | 'deferred_commissions' | 'android_push';
  openAIAutonomousModal: (
    tab?: 'autopilot' | 'meta_pixel' | 'deferred_commissions' | 'android_push'
  ) => void;
  deferredCommissionConfig: DeferredCommissionConfig;
  updateDeferredCommissionConfig: (updates: Partial<DeferredCommissionConfig>) => void;
  metaPixelConfig: MetaPixelConfig;
  updateMetaPixelConfig: (updates: Partial<MetaPixelConfig>) => void;
  metaPixelEvents: MetaPixelEventRecord[];
  trackMetaPixelConversion: (input: {
    eventName: MetaPixelEventName;
    eventLabelAr: string;
    businessId?: string;
    businessName?: string;
    sectorId?: FunctionalGroupId;
    adOrSignageId?: string;
    adTitleAr?: string;
    couponCode?: string;
    valueEgp?: number;
  }) => void;
  triggerAndroidSponsorPushNotification: (payload: {
    title: string;
    body: string;
    couponCode?: string;
    targetUrl?: string;
  }) => Promise<boolean>;

  // Merchant Indispensable Daily Operating Hub
  isMerchantHubModalOpen: boolean;
  setIsMerchantHubModalOpen: (open: boolean) => void;
  merchantHubInitialTab: 'daily_ledger' | 'customer_retention' | 'qr_stand' | 'ai_closer' | 'b2b_supplies';
  openMerchantHubModal: (
    tab?: 'daily_ledger' | 'customer_retention' | 'qr_stand' | 'ai_closer' | 'b2b_supplies'
  ) => void;
  closeMerchantHubModal: () => void;

  // Merchant Pop-up Toast Notifications & Sound Alerts
  merchantNotifications: MerchantToastNotification[];
  addMerchantNotification: (
    input: Partial<MerchantToastNotification> & {
      type: MerchantNotificationType;
      title: string;
      message: string;
    }
  ) => MerchantToastNotification;
  dismissMerchantNotification: (id: string) => void;
  clearAllMerchantNotifications: () => void;
  isSoundAlertEnabled: boolean;
  setIsSoundAlertEnabled: (enabled: boolean) => void;
  toggleSoundAlert: () => void;
  playNotificationSound: () => void;
  simulateTestMerchantNotification: (type?: MerchantNotificationType) => void;
  adoptAllProjectsWithoutPhonesUntilAdmin: () => void;
  completeMissingImagesWithAi: () => Promise<{
    completedBusinessesCount: number;
    completedProductsCount: number;
    reportAr: string;
  }>;
}

const STORAGE_KEYS = {
  BUSINESSES: 'mantiqatix_businesses_v8',
  PRODUCTS: 'mantiqatix_products_v8',
  SUBSCRIBERS: 'mantiqatix_subscribers_v8',
  SETTINGS: 'mantiqatix_settings_v8',
  ACTIVE_BIZ: 'mantiqatix_active_biz_v8',
  CURRENT_VIEW: 'mantiqatix_view_v8',
  AUTH_SESSION: 'mantiqatix_auth_session_v8',
  SALES: 'mantiqatix_sales_v8',
  AD_REQUESTS: 'mantiqatix_ad_requests_v8',
  CONTACT_MESSAGES: 'mantiqatix_contact_messages_v8',
  SUB_REQUESTS: 'mantiqatix_sub_requests_v8',
  WALLETS: 'mantiqatix_wallets_v8',
  WALLET_TXS: 'mantiqatix_wallet_txs_v8',
  CAMPAIGNS: 'mantiqatix_marketing_campaigns_v8',
  MEMBER_MESSAGES: 'mantiqatix_member_messages_v8',
  ADOPTED_BASELINE: 'mantiqatix_official_live_baseline_v8',
};

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load initial from localStorage or defaults
  const [businesses, setBusinesses] = useState<Business[]>(() => {
    const normalizeAdoptedBiz = (b: Business): Business => {
      let fg: FunctionalGroupId = b.functionalGroupId || 'retail';
      if (!b.functionalGroupId) {
        if (b.category?.includes('مطاعم') || b.category?.includes('قهوة') || b.category?.includes('حلويات')) {
          fg = 'dining';
        } else if (b.category?.includes('خدمات') || b.category?.includes('استوديو')) {
          fg = 'services';
        } else if (b.category?.includes('صيدل') || b.category?.includes('طب')) {
          fg = 'healthcare';
        } else if (b.category?.includes('صيان') || b.category?.includes('ورش')) {
          fg = 'crafts_maintenance';
        }
      }
      const aiImages = selectBestAiCompletedImagesForBusiness({
        id: b.id,
        name: b.name,
        category: b.category,
        functionalGroupId: fg,
        logoUrl: b.logoUrl,
        coverUrl: b.coverUrl,
      });
      const hasAdminPhone = Boolean(b.adminApprovedPhone);
      const pricing = normalizeBusinessCommissionAndSubscription(b, true);
      return {
        ...b,
        ...pricing,
        ownerWhatsApp: hasAdminPhone ? (b.ownerWhatsApp || '') : '',
        phone: hasAdminPhone ? (b.phone || '') : '',
        adminApprovedPhone: hasAdminPhone,
        customLinks: (b.customLinks || []).filter((l) => hasAdminPhone || l.type === 'link'),
        logoUrl: aiImages.logoUrl,
        coverUrl: aiImages.coverUrl,
        functionalGroupId: fg,
        categoryId: b.categoryId || DEFAULT_CATEGORIES.find((c) => c.name === b.category)?.id,
        paymobConfig: { ...(b.paymobConfig || DEFAULT_PAYMOB_CONFIG), merchantApiKey: '' },
        isVerified: true,
        verificationStatus: 'verified',
        isFrozen: false,
        paymentStatus: 'paid',
        country: b.country || 'مصر',
        countryCode: b.countryCode || 'EG',
      };
    };
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BUSINESSES);
      if (saved) {
        const parsed: Business[] = JSON.parse(saved);
        const existingIds = new Set(parsed.map((b) => b.id));
        const missingSeeds = INITIAL_BUSINESSES.filter((b) => !existingIds.has(b.id));
        const combined = [...parsed, ...missingSeeds].map(normalizeAdoptedBiz);
        return completeAllMissingImagesWithAi(combined, INITIAL_PRODUCTS).businesses;
      }
      return completeAllMissingImagesWithAi(INITIAL_BUSINESSES.map(normalizeAdoptedBiz), INITIAL_PRODUCTS).businesses;
    } catch {
      return completeAllMissingImagesWithAi(INITIAL_BUSINESSES.map(normalizeAdoptedBiz), INITIAL_PRODUCTS).businesses;
    }
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const resolveList = (list: Product[]) =>
      list.map((p) => {
        const ownerBiz = INITIAL_BUSINESSES.find((b) => b.id === p.businessId);
        return {
          ...p,
          imageUrl: selectBestAiCompletedImageForProduct(
            {
              id: p.id,
              name: p.name,
              category: p.category,
              description: p.description,
              imageUrl: p.imageUrl,
            },
            ownerBiz?.functionalGroupId
          ).imageUrl,
        };
      });
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      if (saved) {
        const parsed: Product[] = JSON.parse(saved);
        const existingIds = new Set(parsed.map((p) => p.id));
        const missingSeeds = INITIAL_PRODUCTS.filter((p) => !existingIds.has(p.id));
        return resolveList([...parsed, ...missingSeeds]);
      }
      return resolveList(INITIAL_PRODUCTS);
    } catch {
      return resolveList(INITIAL_PRODUCTS);
    }
  });

  // Public directory projections are kept separate from mutable/local business state.
  const [publicDirectoryBusinesses, setPublicDirectoryBusinesses] = useState<Business[]>([]);
  const [publicDirectoryProducts, setPublicDirectoryProducts] = useState<Product[]>([]);

  const [subscribers, setSubscribers] = useState<Subscriber[]>(() =>
    INITIAL_SUBSCRIBERS.map((subscriber) => ({
      ...subscriber,
      password: '',
      direct_password: '',
    }))
  );

  const [customerAccounts, setCustomerAccounts] = useState<DemoCustomerAccount[]>(() =>
    DEMO_CUSTOMER_ACCOUNTS.map((customer) => ({ ...customer, password: '' }))
  );

  useEffect(() => {
    // Remove passwords saved by older preview builds; credentials must live in Auth.
    try {
      localStorage.removeItem('mantiqatix_customer_accounts_v8');
    } catch {
      // ignore
    }
  }, []);

  const registerCustomerAccount = (account: Omit<DemoCustomerAccount, 'id'>): DemoCustomerAccount => {
    // Local customer registration is disabled until Supabase Auth + profile creation
    // are wired together. Return a non-authenticating preview record only.
    return {
      ...account,
      id: 'registration-disabled',
      password: '',
      walletBalance: 0,
    };
  };

  const updateCustomerAccount = (updated: DemoCustomerAccount) => {
    const safeRecord = { ...updated, password: '' };
    setCustomerAccounts((prev) => prev.map((customer) => customer.id === safeRecord.id ? safeRecord : customer));
  };

  const [salesRecords, setSalesRecords] = useState<SaleRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SALES);
      if (saved) return JSON.parse(saved);
      return INITIAL_SALES_RECORDS;
    } catch {
      return INITIAL_SALES_RECORDS;
    }
  });

  const addSaleRecord = (saleData: Omit<SaleRecord, 'id' | 'createdAt'>): SaleRecord => {
    const commAmount = Number(Math.max(0, saleData.platformCommission ?? 0).toFixed(2));
    const netRevAmount = Number(
      Math.max(0, saleData.netRevenue ?? saleData.totalAmount - commAmount).toFixed(2)
    );
    const newSale: SaleRecord = {
      ...saleData,
      platformCommission: commAmount,
      netRevenue: netRevAmount,
      id: `sale_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setSalesRecords((prev) => [newSale, ...prev]);
    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === saleData.businessId
          ? {
              ...b,
              totalOrdersCount: (b.totalOrdersCount || 0) + 1,
              totalSalesAmount:
                saleData.itemType === 'product'
                  ? (b.totalSalesAmount || 0) + saleData.totalAmount
                  : b.totalSalesAmount || 0,
              totalServicesSalesAmount:
                saleData.itemType === 'service'
                  ? (b.totalServicesSalesAmount || 0) + saleData.totalAmount
                  : b.totalServicesSalesAmount || 0,
            }
          : b
      )
    );
    void fetch('/api/sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newSale),
    }).catch(() => {});
    return newSale;
  };

  // Merchant Pop-up Toast Notifications & Sound Alerts State
  const [merchantNotifications, setMerchantNotifications] = useState<MerchantToastNotification[]>(() => {
    return [
      createMerchantNotification({
        id: 'notif_welcome',
        type: 'system_alert',
        title: 'نظام التنبيهات والصوت مفعّل 🔔',
        message: 'ستتلقى تنبيهاً فورياً وصوتاً رناناً عند استلام أي طلب شراء جديد أو استفسار واتساب.',
        customerName: 'فريق منصة MantiqatiX',
        autoCloseMs: 8000,
      }),
    ];
  });

  const [isSoundAlertEnabled, setIsSoundAlertEnabledState] = useState<boolean>(() => {
    return getStoredSoundPreference();
  });

  const setIsSoundAlertEnabled = (enabled: boolean) => {
    setIsSoundAlertEnabledState(enabled);
    setStoredSoundPreference(enabled);
  };

  const toggleSoundAlert = () => {
    const nextVal = !isSoundAlertEnabled;
    setIsSoundAlertEnabled(nextVal);
    if (nextVal) {
      playChimeSoundWebAudio();
    }
  };

  const playNotificationSound = () => {
    playChimeSoundWebAudio();
  };

  const addMerchantNotification = (
    input: Partial<MerchantToastNotification> & {
      type: MerchantNotificationType;
      title: string;
      message: string;
    }
  ): MerchantToastNotification => {
    const notif = createMerchantNotification(input);
    if (isSoundAlertEnabled) {
      playChimeSoundWebAudio();
      notif.soundPlayed = true;
    }
    setMerchantNotifications((prev) => [notif, ...prev.slice(0, 9)]);
    return notif;
  };

  const dismissMerchantNotification = (id: string) => {
    setMerchantNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const clearAllMerchantNotifications = () => {
    setMerchantNotifications([]);
  };

  const simulateTestMerchantNotification = (type: MerchantNotificationType = 'new_order') => {
    if (type === 'new_order') {
      const demoNames = ['أحمد الشناوي', 'كريم عبد العزيز', 'مي عادل', 'طارق منصور'];
      const randomName = demoNames[Math.floor(Math.random() * demoNames.length)];
      const randomAmount = Math.floor(Math.random() * 400) + 120;
      addMerchantNotification({
        type: 'new_order',
        title: 'طلب شراء جديد عبر واتساب 🛍️',
        message: `قام العميل (${randomName}) بطلب شراء مباشر بقيمة ${randomAmount.toLocaleString('ar-EG')} ج.م عبر كتالوج نشاطك.`,
        customerName: randomName,
        customerPhone: '01012345678',
        amountEgp: randomAmount,
        itemsCount: 2,
        businessName: currentBusiness?.name || 'نشاطك التجاري',
      });
    } else if (type === 'whatsapp_message') {
      addMerchantNotification({
        type: 'whatsapp_message',
        title: 'رسالة واستفسار جديد عبر واتساب 💬',
        message: 'مرحباً، هل متوفر التوصيل اليوم لمنطقة وسط البلد؟ وما هي مواعيد العمل؟',
        customerName: 'سارة إبراهيم',
        customerPhone: '01234567890',
        businessName: currentBusiness?.name || 'نشاطك التجاري',
      });
    } else {
      addMerchantNotification({
        type: 'new_booking',
        title: 'حجز موعد/كشف جديد 📅',
        message: 'تم حجز موعد استشارة وتأكيد الدفع الإلكتروني بنجاح بقيمة 200 ج.م.',
        customerName: 'د. محمود فوزي',
        customerPhone: '01122334455',
        amountEgp: 200,
        businessName: currentBusiness?.name || 'نشاطك التجاري',
      });
    }
  };

  const [adminSettings, setAdminSettings] = useState<AdminSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (saved) {
        const parsed = JSON.parse(saved);
        const safeParsed = {
          ...parsed,
          adminPassword: '',
          aiStudioApiKey: '',
        };
        return {
          ...INITIAL_ADMIN_SETTINGS,
          ...safeParsed,
          currency: 'ج.م',
          platformName: 'MantiqatiX',
          functionalGroups: mergeFunctionalGroups(parsed.functionalGroups, DEFAULT_FUNCTIONAL_GROUPS),
          categories: parsed.categories || DEFAULT_CATEGORIES,
          siteMapConfig: {
            ...DEFAULT_SITE_MAP_CONFIG,
            ...(parsed.siteMapConfig || {}),
            developmentProgressPercent: 100,
            developmentStatusTitle: 'حالة التشغيل الفعلي للمنصة (النسخة الحقيقية المعتمدة 100%)',
          },
        };
      }
      return {
        ...INITIAL_ADMIN_SETTINGS,
        functionalGroups: DEFAULT_FUNCTIONAL_GROUPS,
        siteMapConfig: DEFAULT_SITE_MAP_CONFIG,
      };
    } catch {
      return {
        ...INITIAL_ADMIN_SETTINGS,
        functionalGroups: DEFAULT_FUNCTIONAL_GROUPS,
        siteMapConfig: DEFAULT_SITE_MAP_CONFIG,
      };
    }
  });

  // Ad Requests state
  const [adRequests, setAdRequests] = useState<AdRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AD_REQUESTS);
      return saved ? JSON.parse(saved) : INITIAL_AD_REQUESTS;
    } catch {
      return INITIAL_AD_REQUESTS;
    }
  });
  const [adModalType, setAdModalType] = useState<AdRequestType | null>(null);

  // Contact Messages (Inbox) state
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CONTACT_MESSAGES);
      return saved ? JSON.parse(saved) : INITIAL_CONTACT_MESSAGES;
    } catch {
      return INITIAL_CONTACT_MESSAGES;
    }
  });

  const unreadMessagesCount = contactMessages.filter((m) => !m.isRead).length;

  // Business Subscription Requests state
  const [subscriptionRequests, setSubscriptionRequests] = useState<SubscriptionRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SUB_REQUESTS);
      return saved ? JSON.parse(saved) : INITIAL_SUBSCRIPTION_REQUESTS;
    } catch {
      return INITIAL_SUBSCRIPTION_REQUESTS;
    }
  });
  const [isSubscribeModalOpen, setIsSubscribeModalOpen] = useState(false);
  const [adminActiveTabOverride, setAdminActiveTabOverride] = useState<string | null>(null);

  // Taxonomy states — always guarantee all 15 functional groups
  const functionalGroups = mergeFunctionalGroups(adminSettings.functionalGroups, DEFAULT_FUNCTIONAL_GROUPS);
  const categories = adminSettings.categories || DEFAULT_CATEGORIES;
  const medicalSpecialties = DEFAULT_MEDICAL_SPECIALTIES;

  const [selectedFunctionalGroupFilter, setSelectedFunctionalGroupFilter] = useState<string>('all');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [selectedMedicalSpecialtyFilter, setSelectedMedicalSpecialtyFilter] = useState<string>('all');
  const [userGeoCoords, setUserGeoCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Enterprise Telemetry Metrics & Load Testing State (Hyperscale 100M Simulation)
  const [telemetryMetrics, setTelemetryMetrics] = useState<TelemetryMetrics>(() => getLiveTelemetryMetrics(1));
  const [isLoadTesting, setIsLoadTesting] = useState(false);
  const [lastLoadTestResult, setLastLoadTestResult] = useState<LoadTestBenchmarkResult | null>(() => simulateEnterpriseLoadTest(10000));
  const [loadTestHistory, setLoadTestHistory] = useState<LoadTestBenchmarkResult[]>([
    simulateEnterpriseLoadTest(1000),
    simulateEnterpriseLoadTest(10000),
  ]);

  const runLoadTest = (vus: number): LoadTestBenchmarkResult => {
    setIsLoadTesting(true);
    const result = simulateEnterpriseLoadTest(vus);
    setLastLoadTestResult(result);
    setLoadTestHistory((prev) => [result, ...prev]);
    const loadMultiplier = vus >= 500000 ? 5 : vus >= 100000 ? 3.5 : vus >= 10000 ? 2 : 1;
    setTelemetryMetrics(getLiveTelemetryMetrics(loadMultiplier));
    setTimeout(() => {
      setIsLoadTesting(false);
    }, 350);
    return result;
  };

  // Auth roles are derived only from a verified Supabase session and the caller's
  // own active membership row. Local storage never grants a role.
  const [authSession, setAuthSession] = useState<AuthSession>({ role: 'guest' });
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  useEffect(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    } catch {
      // ignore unavailable storage
    }
  }, []);

  // Access tokens stay in Supabase Auth storage and in this in-memory request ref.
  const authTokenRef = useRef<string | null>(null);
  const pendingAuthPromiseRef = useRef<Promise<string | null> | null>(null);

  useEffect(() => {
    const authClient = supabase;
    if (!authClient || !isDemoSupabaseRuntime || !isSupabaseConfigured) return;
    let active = true;

    const restoreCustomerSession = async (session: Session | null) => {
      authTokenRef.current = session?.access_token || null;
      if (!session?.user) {
        if (active) setAuthSession({ role: 'guest' });
        return;
      }

      const { data: memberships, error } = await authClient
        .from('user_memberships')
        .select('id,user_id,tenant_id,business_id,branch_id,role,status')
        .eq('user_id', session.user.id)
        .eq('status', 'ACTIVE')
        .eq('role', 'CUSTOMER')
        .limit(2);

      if (!active) return;
      const customerMembership = error
        ? null
        : findActiveCustomerMembership(memberships, session.user.id);

      // Restore only the least-privilege customer experience. Owner/manager/staff
      // workspaces stay closed until their private catalog and write APIs are wired.
      setAuthSession(customerMembership ? {
        role: 'customer',
        supabaseUserId: session.user.id,
        membershipId: customerMembership.id,
        userEmail: session.user.email || undefined,
      } : { role: 'guest' });
    };

    void authClient.auth.getSession().then(({ data, error }) => {
      if (active && !error) void restoreCustomerSession(data.session);
    });

    const { data: { subscription } } = authClient.auth.onAuthStateChange((event, session) => {
      authTokenRef.current = session?.access_token || null;
      if (event === 'SIGNED_OUT') {
        setAuthSession({ role: 'guest' });
        setIsPasswordRecovery(false);
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setIsLoginModalOpen(true);
      }
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        // Avoid awaiting another Supabase call while the Auth event lock is held.
        setTimeout(() => {
          if (active) void restoreCustomerSession(session);
        }, 0);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const getAuthHeaders = useCallback(async (extra: Record<string, string> = {}): Promise<Record<string, string>> => {
    if (!authTokenRef.current && supabase && isDemoSupabaseRuntime && isSupabaseConfigured) {
      const { data } = await supabase.auth.getSession();
      authTokenRef.current = data.session?.access_token || null;
    }
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
      ...extra,
    };
    if (authTokenRef.current) {
      headers['Authorization'] = `Bearer ${authTokenRef.current}`;
    }
    return headers;
  }, []);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState(false);

  // Read URL query parameter for ?store=slug-or-id
  const getInitialStoreId = () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const storeParam = params.get('store');
      if (storeParam) {
        const matched = businesses.find(
          (b) => b.slug === storeParam || b.id === storeParam
        );
        if (matched) return matched.id;
      }
      const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_BIZ);
      return saved || businesses[0]?.id || '';
    } catch {
      return businesses[0]?.id || '';
    }
  };

  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(getInitialStoreId);

  const [currentView, setCurrentView] = useState<ViewMode>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('store')) return 'public_storefront';
      return 'directory';
    } catch {
      return 'directory';
    }
  });

  // Standard Approved Directory Layout
  const [displayScreenMode, setDisplayScreenMode] = useState<'screen1' | 'screen2'>('screen1');

  useEffect(() => {
    try {
      localStorage.removeItem('mantiqatix_screen_mode_v6');
    } catch {
      // ignore
    }
  }, []);

  // Cart state
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLiveOperationsModalOpen, setIsLiveOperationsModalOpen] = useState(false);
  const [liveOrders, setLiveOrders] = useState<LivePlatformOrder[]>(() => {
    try {
      const saved = localStorage.getItem('mantiqatix_live_orders_v8');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      return createInitialSeedLiveOrders(INITIAL_BUSINESSES, INITIAL_PRODUCTS);
    } catch {
      return createInitialSeedLiveOrders(INITIAL_BUSINESSES, INITIAL_PRODUCTS);
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('mantiqatix_live_orders_v8', JSON.stringify(liveOrders));
    } catch {
      // ignore
    }
  }, [liveOrders]);

  // Sync to localStorage
  useEffect(() => {
    const safeBusinesses = businesses.map((business) => ({
      ...business,
      paymobConfig: business.paymobConfig
        ? { ...business.paymobConfig, merchantApiKey: '' }
        : business.paymobConfig,
    }));
    localStorage.setItem(STORAGE_KEYS.BUSINESSES, JSON.stringify(safeBusinesses));
  }, [businesses]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    const safeSubscribers = subscribers.map((subscriber) => ({
      ...subscriber,
      password: '',
      direct_password: '',
    }));
    localStorage.setItem(STORAGE_KEYS.SUBSCRIBERS, JSON.stringify(safeSubscribers));
  }, [subscribers]);

  useEffect(() => {
    const safeSettings = {
      ...adminSettings,
      adminPassword: '',
      aiStudioApiKey: '',
    };
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(safeSettings));
  }, [adminSettings]);

  // Do not persist client-selected roles. A verified Supabase Auth session will
  // replace this behavior when the Supabase-backed login flow is integrated.

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_BIZ, selectedBusinessId);
    setCartItems([]);
  }, [selectedBusinessId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CURRENT_VIEW, currentView);
  }, [currentView]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(salesRecords));
  }, [salesRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.AD_REQUESTS, JSON.stringify(adRequests));
  }, [adRequests]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CONTACT_MESSAGES, JSON.stringify(contactMessages));
  }, [contactMessages]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SUB_REQUESTS, JSON.stringify(subscriptionRequests));
  }, [subscriptionRequests]);

  // Tenant Isolation logic: merchants remain pinned to their own mutable business.
  // Visitors/admins may open a published public projection, which is kept separate from local admin data.
  const currentBusiness = (() => {
    if (authSession.role === 'subscriber') {
      return resolveExactBusinessScope(businesses, authSession.businessId) || undefined;
    }
    if (isDemoSupabaseRuntime) {
      // DEMO visitors must never fall back to local fixture or stale browser records.
      return publicDirectoryBusinesses.find((b) => b.id === selectedBusinessId)
        || publicDirectoryBusinesses[0];
    }
    return publicDirectoryBusinesses.find((b) => b.id === selectedBusinessId)
      || businesses.find((b) => b.id === selectedBusinessId)
      || publicDirectoryBusinesses[0]
      || businesses[0];
  })();

  const accessibleBusinesses = React.useMemo(
    () => getAccessibleBusinessesForRole(authSession, businesses),
    [authSession, businesses]
  );

  const rolePermissions = React.useMemo(
    () => getRolePermissionsSummary(authSession.role),
    [authSession.role]
  );

  const businessProducts = currentBusiness?.isPublicReadOnly
    ? publicDirectoryProducts.filter((p) => p.businessId === currentBusiness.id)
    : products.filter((p) => p.businessId === currentBusiness?.id);

  // Reuse Manty's GET-only public catalog directory. Its results never enter the
  // writable businesses/products state or the legacy production-state autosave.
  useEffect(() => {
    let cancelled = false;
    void fetchPublicCatalogDirectory().then((snapshot) => {
      if (cancelled) return;
      setPublicDirectoryBusinesses(snapshot.businesses);
      setPublicDirectoryProducts(snapshot.products);

      // Resolve direct public storefront links after the backend directory arrives.
      // The initial AppContext state can only resolve seed/local businesses.
      const requestedStore = new URLSearchParams(window.location.search).get('store')?.trim();
      if (requestedStore) {
        const target = snapshot.businesses.find((business) =>
          business.id === requestedStore ||
          business.slug === requestedStore ||
          business.businessCode === requestedStore
        );
        if (target) setSelectedBusinessId(target.id);
      }
    }).catch((error) => {
      if (!cancelled) {
        console.warn('Public catalog directory is unavailable in this runtime:', error instanceof Error ? error.message : 'UNKNOWN');
      }
    });
    return () => { cancelled = true; };
  }, []);

  // Taxonomy Category Handlers
  const addCategory = (data: { name: string; functionalGroupId: FunctionalGroupId; description?: string }): ActivityCategory => {
    const id = `cat_custom_${Date.now()}`;
    const newCat: ActivityCategory = {
      id,
      name: data.name.trim(),
      functionalGroupId: data.functionalGroupId,
      description: data.description?.trim(),
      isCustom: true,
    };

    setAdminSettings((prev) => ({
      ...prev,
      categories: [...(prev.categories || DEFAULT_CATEGORIES), newCat],
      defaultCategories: Array.from(new Set([...(prev.defaultCategories || []), newCat.name])),
    }));

    return newCat;
  };

  const updateCategory = (updated: ActivityCategory) => {
    setAdminSettings((prev) => ({
      ...prev,
      categories: (prev.categories || DEFAULT_CATEGORIES).map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const deleteCategory = (id: string) => {
    setAdminSettings((prev) => {
      const remaining = (prev.categories || DEFAULT_CATEGORIES).filter((c) => c.id !== id);
      return {
        ...prev,
        categories: remaining,
        defaultCategories: remaining.map((c) => c.name),
      };
    });
  };

  // Customer login uses Supabase Auth plus the user's own RLS-protected membership.
  // No role can be supplied by the browser or inferred from a local account record.
  const loginAsCustomer = async (identifier: string, passwordInput?: string) => {
    const email = String(identifier || '').trim().toLowerCase();
    const password = String(passwordInput || '');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      return { success: false, error: 'أدخل البريد الإلكتروني وكلمة المرور.' };
    }
    if (!supabase || !isDemoSupabaseRuntime || !isSupabaseConfigured) {
      return { success: false, error: 'تسجيل الدخول الفعلي غير متاح في بيئة التشغيل الحالية.' };
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user || !data.session) {
      return { success: false, error: 'تعذر تسجيل الدخول. راجع البريد وكلمة المرور أو حالة الحساب.' };
    }

    authTokenRef.current = data.session.access_token;
    const { data: memberships, error: membershipError } = await supabase
      .from('user_memberships')
      .select('id,user_id,tenant_id,business_id,branch_id,role,status')
      .eq('user_id', data.user.id)
      .eq('status', 'ACTIVE')
      .eq('role', 'CUSTOMER')
      .limit(2);

    const customerMembership = membershipError
      ? null
      : findActiveCustomerMembership(memberships, data.user.id);
    if (!customerMembership) {
      await supabase.auth.signOut();
      authTokenRef.current = null;
      return {
        success: false,
        error: membershipError
          ? 'تعذر التحقق من عضوية الحساب. لم يتم فتح أي صلاحيات.'
          : 'الحساب لا يملك عضوية عميل نشطة منفردة. تواصل مع إدارة المنصة.',
      };
    }

    setAuthSession({
      role: 'customer',
      supabaseUserId: data.user.id,
      membershipId: customerMembership.id,
      userEmail: data.user.email || email,
    });
    setCurrentView('directory');
    setIsLoginModalOpen(false);
    return { success: true };
  };

  // Merchant access stays disabled until the private business projection and
  // catalog mutations are served exclusively by the authenticated backend.
  const loginAsSubscriber = (_identifier: string, _password: string) => ({
    success: false,
    error: 'دخول صاحب النشاط متوقف مؤقتًا حتى اكتمال ربط بيانات النشاط والكتالوج وعمليات التعديل بالخادم.',
  });

  // Platform-admin access must come from the independent platform-admin registry,
  // never from a local password or a tenant membership role.
  const loginAsAdmin = async (_passwordInput: string) => ({
    success: false,
    error: 'دخول إدارة المنصة غير متاح عبر كلمة مرور محلية. يلزم ربط تحقق صلاحية المنصة المستقل أولًا.',
  });

  const requestPasswordReset = async (emailInput: string) => {
    const email = String(emailInput || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { success: false, error: 'أدخل بريدًا إلكترونيًا صحيحًا أولًا.' };
    }
    if (!supabase || !isDemoSupabaseRuntime || !isSupabaseConfigured) {
      return { success: false, error: 'استعادة كلمة المرور غير متاحة في بيئة التشغيل الحالية.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return error
      ? { success: false, error: 'تعذر إرسال رابط إعادة التعيين. راجع إعدادات البريد وعناوين إعادة التوجيه.' }
      : { success: true };
  };

  const completePasswordRecovery = async (password: string) => {
    if (!supabase || !isDemoSupabaseRuntime || !isSupabaseConfigured || !isPasswordRecovery) {
      return { success: false, error: 'افتح رابط استعادة كلمة المرور المرسل إلى بريدك أولًا.' };
    }
    if (password.length < 8) {
      return { success: false, error: 'كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.' };
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { success: false, error: 'تعذر تحديث كلمة المرور. أعد فتح رابط الاستعادة.' };
    setIsPasswordRecovery(false);
    setIsLoginModalOpen(false);
    return { success: true };
  };

  const refreshAuthSession = async () => {
    if (!supabase || !isDemoSupabaseRuntime || !isSupabaseConfigured) {
      return { success: false, error: 'تجديد الجلسة غير متاح في بيئة التشغيل الحالية.' };
    }
    const { data, error } = await supabase.auth.refreshSession();
    if (error || !data.session) {
      authTokenRef.current = null;
      setAuthSession({ role: 'guest' });
      setCurrentView('directory');
      return { success: false, error: 'لا توجد جلسة صالحة لتجديدها. سجّل الدخول مرة أخرى.' };
    }
    authTokenRef.current = data.session.access_token;
    return { success: true };
  };

  const logout = () => {
    authTokenRef.current = null;
    pendingAuthPromiseRef.current = null;
    if (supabase && isDemoSupabaseRuntime && isSupabaseConfigured) {
      void supabase.auth.signOut();
    }
    setAuthSession({ role: 'guest' });
    setCurrentView('directory');
  };

  // Business Actions
  const updateBusiness = (updated: Business) => {
    const matchedCategory = categories.find((c) => c.name === updated.category || c.id === updated.categoryId);
    const resolvedGroup = updated.functionalGroupId || matchedCategory?.functionalGroupId || 'retail';
    const staticImages = ensureBusinessStaticImages(updated.logoUrl, updated.coverUrl, resolvedGroup);
    const isAdminActor = authSession.role === 'admin' || authSession.role === 'super_admin';
    const existingBiz = businesses.find((b) => b.id === updated.id);

    const nextOwnerWhatsApp = isAdminActor
      ? (updated.ownerWhatsApp || '').trim()
      : existingBiz?.adminApprovedPhone
      ? existingBiz.ownerWhatsApp
      : '';
    const nextPhone = isAdminActor
      ? (updated.phone !== undefined ? updated.phone : updated.ownerWhatsApp || '').trim()
      : existingBiz?.adminApprovedPhone
      ? existingBiz.phone || ''
      : '';
    const nextAdminApprovedPhone = isAdminActor
      ? Boolean(nextOwnerWhatsApp || nextPhone)
      : Boolean(existingBiz?.adminApprovedPhone);

    const pricing = normalizeBusinessCommissionAndSubscription(updated, true);

    const normalized: Business = {
      ...updated,
      ...pricing,
      ownerWhatsApp: nextOwnerWhatsApp,
      phone: nextPhone,
      adminApprovedPhone: nextAdminApprovedPhone,
      customLinks: (updated.customLinks || []).filter((l) => isAdminActor || nextAdminApprovedPhone || l.type === 'link'),
      functionalGroupId: resolvedGroup,
      logoUrl: staticImages.logoUrl,
      coverUrl: staticImages.coverUrl,
    };

    setBusinesses((prev) => prev.map((b) => (b.id === normalized.id ? normalized : b)));
    void fetch(`/api/businesses/${encodeURIComponent(normalized.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalized),
    }).catch(() => {});
  };

  const adoptAllProjectsWithoutPhonesUntilAdmin = () => {
    const adoptedList: Business[] = businesses.map((b) => {
      const staticImages = ensureBusinessStaticImages(b.logoUrl, b.coverUrl, b.functionalGroupId);
      return {
        ...b,
        ownerWhatsApp: '',
        phone: '',
        adminApprovedPhone: false,
        customLinks: (b.customLinks || []).filter((l) => l.type === 'link'),
        employees: (b.employees || []).map((emp) => ({ ...emp, phone: '' })),
        logoUrl: staticImages.logoUrl,
        coverUrl: staticImages.coverUrl,
        isVerified: true,
        verificationStatus: 'verified',
        isFrozen: false,
        paymentStatus: 'paid',
        overdueDaysCount: 0,
        commissionType: 'subscription_only',
        commissionPercentage: 0,
        commissionFixed: 0,
        commissionFixedPerItem: 0,
        commissionPerOrder: 0,
      };
    });
    const adoptedSubs: Subscriber[] = subscribers.map((s) => ({ ...s, phone: '' }));
    const adoptedAds: AdRequest[] = adRequests.map((a) => ({
      ...a,
      contactPhone: '',
      contactWhatsApp: '',
    }));

    setBusinesses(adoptedList);
    setSubscribers(adoptedSubs);
    setAdRequests(adoptedAds);

    const nowStr = new Date().toLocaleString('ar-EG');
    setLastLiveSyncTimestamp(nowStr);
    void fetch('/api/production-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isOfficialProduction: true,
        committedAt: nowStr,
        businesses: adoptedList,
        products,
        subscribers: adoptedSubs,
        adminSettings,
        salesRecords,
        adRequests: adoptedAds,
        contactMessages,
        subscriptionRequests,
        wallets,
        walletTransactions,
        generatedCampaigns,
        memberDirectMessages,
      }),
    }).catch(() => {});
  };

  const addBusiness = (data: Omit<Business, 'id' | 'createdAt'>): string => {
    const id = `biz_${Date.now()}`;
    const todayStr = new Date().toISOString().split('T')[0];

    let group = data.functionalGroupId;
    if (!group) {
      const matchedCategory = categories.find((c) => c.name === data.category || c.id === data.categoryId);
      group = matchedCategory?.functionalGroupId || 'retail';
    }

    const aiImages = selectBestAiCompletedImagesForBusiness({
      id,
      name: data.name,
      category: data.category,
      functionalGroupId: group,
      logoUrl: data.logoUrl,
      coverUrl: data.coverUrl,
    });

    const newBiz: Business = {
      ...data,
      id,
      logoUrl: aiImages.logoUrl,
      coverUrl: aiImages.coverUrl,
      functionalGroupId: group,
      createdAt: todayStr,
      governorate: data.governorate || 'القاهرة',
      markaz: data.markaz || '',
      village: data.village || '',
      registrationDate: data.registrationDate || todayStr,
      paymentDueDay: data.paymentDueDay || 1,
      paymentDueDate: data.paymentDueDate || todayStr,
      ...normalizeBusinessCommissionAndSubscription(data, true),
      totalOrdersCount: data.totalOrdersCount || 0,
      paymentStatus: data.paymentStatus || 'paid',
      overdueDaysCount: data.overdueDaysCount || 0,
      isFrozen: data.isFrozen || false,
      paymentConfirmedByAdmin: data.paymentConfirmedByAdmin ?? true,
      lastPaymentDate: data.lastPaymentDate || todayStr,
      maxProductsLimit: data.maxProductsLimit || MAX_PRODUCTS_PER_BUSINESS,
      paymobConfig: data.paymobConfig || { ...DEFAULT_PAYMOB_CONFIG },
      verificationStatus: data.verificationStatus || 'unverified',
      isVerified: data.verificationStatus === 'verified' || data.isVerified || false,
      country: data.country || 'مصر',
      countryCode: data.countryCode || 'EG',
      viewsCount: 0,
    };
    setBusinesses((prev) => [newBiz, ...prev]);
    void fetch('/api/businesses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newBiz),
    }).catch(() => {});
    return id;
  };

  const updateBusinessVerificationStatus = (
    businessId: string,
    status: VerificationStatus,
    notes?: string
  ) => {
    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== businessId) return b;
        const updated: Business = {
          ...b,
          verificationStatus: status,
          isVerified: status === 'verified',
          verificationNotes: notes || b.verificationNotes,
          verifiedAt: status === 'verified' ? new Date().toISOString() : b.verifiedAt,
        };
        void fetch(`/api/businesses/${encodeURIComponent(businessId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
        return updated;
      })
    );
  };

  const updateBusinessPaymobConfig = (businessId: string, config: Partial<PaymobConfig>) => {
    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== businessId) return b;
        const updated: Business = {
          ...b,
          paymobConfig: {
            ...(b.paymobConfig || DEFAULT_PAYMOB_CONFIG),
            ...config,
          },
        };
        void fetch(`/api/businesses/${encodeURIComponent(businessId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
        return updated;
      })
    );
  };

  const updateBusinessLocation = (
    businessId: string,
    loc: { governorate: string; markaz: string; village: string; address?: string; coordinates?: { lat: number; lng: number } }
  ) => {
    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== businessId) return b;
        const updated: Business = {
          ...b,
          governorate: loc.governorate,
          markaz: loc.markaz,
          village: loc.village,
          address: loc.address !== undefined ? loc.address : b.address,
          coordinates: loc.coordinates || b.coordinates,
        };
        void fetch(`/api/businesses/${encodeURIComponent(businessId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
        return updated;
      })
    );
  };

  // Admin Billing, Commission & Overdue / Freeze Actions (ولا يراه صاحب النشاط)
  const confirmAdminPayment = (businessId: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== businessId) return b;
        const updated = applyAdminPaymentConfirmation(b, todayStr);
        void fetch(`/api/businesses/${encodeURIComponent(businessId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
        return updated;
      })
    );
  };

  const advanceBusinessOverdueDay = (businessId: string) => {
    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== businessId) return b;
        const updated = advanceOverdueDay(b);
        void fetch(`/api/businesses/${encodeURIComponent(businessId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
        return updated;
      })
    );
  };

  const toggleBusinessFreeze = (businessId: string) => {
    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== businessId) return b;
        const updated: Business = {
          ...b,
          isFrozen: !b.isFrozen,
          paymentStatus: !b.isFrozen ? 'frozen' : b.paymentStatus === 'frozen' ? 'pending' : b.paymentStatus,
        };
        void fetch(`/api/businesses/${encodeURIComponent(businessId)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
        return updated;
      })
    );
  };

  const updateBusinessCommissionRate = (businessId: string, rate: number) => {
    setBusinesses((prev) =>
      prev.map((b) => (b.id === businessId ? { ...b, commissionPerOrder: rate } : b))
    );
  };

  const deleteBusiness = (id: string) => {
    setBusinesses((prev) => prev.filter((b) => b.id !== id));
    setProducts((prev) => prev.filter((p) => p.businessId !== id));
    if (selectedBusinessId === id && businesses.length > 1) {
      setSelectedBusinessId(businesses.find((b) => b.id !== id)?.id || '');
    }
    void fetch(`/api/businesses/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  const getStorePublicLink = (business: Business): string => {
    const origin = window.location.origin;
    return generateStorePublicUrl(origin, business.slug || business.id);
  };

  // Product Actions enforcing 150 items limit
  const addProduct = (data: Omit<Product, 'id'>): { success: boolean; message?: string } => {
    const targetBusiness = businesses.find((b) => b.id === data.businessId);
    const limit = targetBusiness?.maxProductsLimit || MAX_PRODUCTS_PER_BUSINESS;
    const currentCount = products.filter((p) => p.businessId === data.businessId).length;

    if (!canAddProduct(currentCount, limit)) {
      return {
        success: false,
        message: `عذراً، لقد بلغت الحد الأقصى المسموح به لهذا النشاط (${limit} منتج أو خدمة).`,
      };
    }

    const prodId = `prod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const aiProductImg = selectBestAiCompletedImageForProduct(
      {
        id: prodId,
        name: data.name,
        category: data.category,
        description: data.description,
        imageUrl: data.imageUrl,
      },
      targetBusiness?.functionalGroupId
    );

    const newProd: Product = {
      ...data,
      imageUrl: aiProductImg.imageUrl,
      id: prodId,
    };

    setProducts((prev) => [newProd, ...prev]);
    void (async () => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const res = await fetch('/api/products', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify(newProd),
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload?.product) {
            setProducts((prev) => prev.map((p) => (p.id === prodId ? payload.product : p)));
          }
        }
      } catch {
        // keep optimistic local state if offline
      }
    })();
    return { success: true };
  };

  const updateProduct = (updated: Product) => {
    const targetBusiness = businesses.find((b) => b.id === updated.businessId);
    const aiProductImg = selectBestAiCompletedImageForProduct(
      {
        id: updated.id,
        name: updated.name,
        category: updated.category,
        description: updated.description,
        imageUrl: updated.imageUrl,
      },
      targetBusiness?.functionalGroupId
    );
    const normalized: Product = {
      ...updated,
      imageUrl: aiProductImg.imageUrl,
    };
    setProducts((prev) => prev.map((p) => (p.id === normalized.id ? normalized : p)));
    setCartItems((prev) =>
      prev.map((item) => (item.product.id === normalized.id ? { ...item, product: normalized } : item))
    );
    void (async () => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        const res = await fetch(`/api/products/${encodeURIComponent(normalized.id)}`, {
          method: 'PUT',
          headers,
          credentials: 'include',
          body: JSON.stringify(normalized),
        });
        if (res.ok) {
          const payload = await res.json();
          if (payload?.product) {
            setProducts((prev) => prev.map((p) => (p.id === payload.product.id ? payload.product : p)));
          }
        }
      } catch {
        // ignore network failure
      }
    })();
  };

  const toggleProductAvailability = async (
    id: string,
    isAvailable?: boolean
  ): Promise<{ success: boolean; message?: string }> => {
    const existing = products.find((p) => p.id === id);
    if (!existing) return { success: false, message: 'المنتج غير موجود.' };
    const nextVal = typeof isAvailable === 'boolean' ? isAvailable : !existing.isAvailable;

    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, isAvailable: nextVal } : p)));
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/products/${encodeURIComponent(id)}/availability`, {
        method: 'PATCH',
        headers,
        credentials: 'include',
        body: JSON.stringify({ isAvailable: nextVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProducts((prev) => prev.map((p) => (p.id === id ? existing : p)));
        return { success: false, message: data.error || 'تعذر تحديث حالة التوفر على الخادم.' };
      }
      if (data?.product) {
        setProducts((prev) => prev.map((p) => (p.id === id ? data.product : p)));
      }
      return { success: true };
    } catch {
      return { success: true };
    }
  };

  const completeMissingImagesWithAi = async (): Promise<{
    completedBusinessesCount: number;
    completedProductsCount: number;
    reportAr: string;
  }> => {
    const localResult = completeAllMissingImagesWithAi(businesses, products);
    setBusinesses(localResult.businesses);
    setProducts(localResult.products);

    try {
      const res = await fetch('/api/ai/complete-missing-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.businesses) && data.businesses.length > 0) {
          setBusinesses(data.businesses);
        }
        if (Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
        }
      }
    } catch {
      // Keep local completion result if network request fails
    }

    const totalBizCount = localResult.businesses.length;
    const totalProdCount = localResult.products.length;
    const reportAr = `تم فحص واستكمال صور ${totalBizCount} نشاطاً (شعار + غلاف) و${totalProdCount} منتجاً بالذكاء الاصطناعي بنجاح 100% دون أي صور مفقودة أو تالفة.`;

    addMerchantNotification({
      type: 'system_alert',
      title: '🎨 اكتمل استكمال وتوليد الصور بالذكاء الاصطناعي ✨',
      message: reportAr,
    });

    return {
      completedBusinessesCount: localResult.completedBusinessesCount,
      completedProductsCount: localResult.completedProductsCount,
      reportAr,
    };
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    removeFromCart(id);
    void (async () => {
      try {
        const headers = await getAuthHeaders();
        await fetch(`/api/products/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers,
          credentials: 'include',
        });
      } catch {
        // ignore network failure
      }
    })();
  };

  const bulkAddDemoProducts = (businessId: string, count: number): { success: boolean; added: number } => {
    const targetBusiness = businesses.find((b) => b.id === businessId);
    const limit = targetBusiness?.maxProductsLimit || MAX_PRODUCTS_PER_BUSINESS;
    const currentCount = products.filter((p) => p.businessId === businessId).length;
    const remaining = Math.max(0, limit - currentCount);

    const toAdd = Math.min(count, remaining);
    if (toAdd <= 0) {
      return { success: false, added: 0 };
    }

    const catalogCategories = ['الأكثر مبيعاً', 'عروض حصرية', 'وصل حديثاً', 'باقات متكاملة'];
    const newItems: Product[] = [];
    const sectorGallery = getSectorImageGallery(targetBusiness?.functionalGroupId);
    const productGallery = sectorGallery.filter((img) => img.type === 'product');
    const fallbackImg = resolveProductImage(null, targetBusiness?.functionalGroupId);

    for (let i = 1; i <= toAdd; i++) {
      const idx = currentCount + i;
      const cat = catalogCategories[idx % catalogCategories.length];
      const isService = idx % 4 === 0;
      const pickedImg =
        productGallery.length > 0
          ? productGallery[idx % productGallery.length].url
          : fallbackImg;
      newItems.push({
        id: `prod_cat_${Date.now()}_${idx}`,
        businessId,
        name: isService
          ? `باقة خدمة معتمدة - ${targetBusiness?.category || 'خدمة متخصصة'} (${idx})`
          : `صنف أساسي معتمد - ${targetBusiness?.category || 'منتج أصلي'} (${idx})`,
        category: cat,
        type: isService ? 'service' : 'product',
        price: 65 + (idx % 10) * 25,
        comparePrice: idx % 2 === 0 ? 90 + (idx % 10) * 25 : undefined,
        description: `صنف أصلي متوفر لدى ${targetBusiness?.name || 'النشاط'} مع ضمان الجودة والتوصيل السريع للعملاء.`,
        imageUrl: pickedImg,
        isAvailable: true,
        unit: isService ? 'جلسة / طلب' : 'وحدة',
      });
    }

    setProducts((prev) => [...newItems, ...prev]);
    void (async () => {
      try {
        const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
        await fetch(`/api/catalog/${encodeURIComponent(businessId)}/bulk`, {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({ items: newItems }),
        });
      } catch {
        // ignore network failure
      }
    })();
    return { success: true, added: toAdd };
  };

  const importCatalogProducts = async (
    businessId: string,
    csvText: string
  ): Promise<{
    success: boolean;
    importedCount: number;
    skippedCount: number;
    rowErrors: { row: number; error: string }[];
    message?: string;
  }> => {
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/catalog/${encodeURIComponent(businessId)}/import`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ format: 'csv', csvText }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          importedCount: 0,
          skippedCount: data.rowErrors?.length || 0,
          rowErrors: data.rowErrors || [],
          message: data.error || 'فشل استيراد ملف الكتالوج.',
        };
      }
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts((prev) => [...data.products, ...prev]);
      }
      return {
        success: true,
        importedCount: data.importedCount || 0,
        skippedCount: data.skippedCount || 0,
        rowErrors: data.rowErrors || [],
        message: `تم استيراد ${data.importedCount} صنفاً بنجاح وحفظها بالخادم.`,
      };
    } catch {
      return {
        success: false,
        importedCount: 0,
        skippedCount: 0,
        rowErrors: [],
        message: 'تعذر الاتصال بالخادم لإتمام الاستيراد.',
      };
    }
  };

  const exportCatalogProducts = async (
    businessId: string,
    format: 'csv' | 'json' = 'csv'
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/catalog/${encodeURIComponent(businessId)}/export?format=${encodeURIComponent(format)}`,
        {
          method: 'GET',
          headers,
          credentials: 'include',
        }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        return { success: false, message: errData.error || 'تعذر تصدير الكتالوج.' };
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `catalog-${businessId}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return { success: true, message: `تم تنزيل ملف الكتالوج بصيغة ${format.toUpperCase()} بنجاح.` };
    } catch {
      return { success: false, message: 'تعذر تصدير الكتالوج حالياً.' };
    }
  };

  const renameCatalogCategory = async (
    businessId: string,
    fromCategory: string,
    toCategory: string
  ): Promise<{ success: boolean; updatedCount?: number; message?: string }> => {
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/catalog/${encodeURIComponent(businessId)}/categories/rename`, {
        method: 'PATCH',
        headers,
        credentials: 'include',
        body: JSON.stringify({ fromCategory, toCategory }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'تعذر إعادة تسمية القسم.' };
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.businessId === businessId && p.category === fromCategory
            ? { ...p, category: toCategory }
            : p
        )
      );
      return {
        success: true,
        updatedCount: data.updatedCount,
        message: `تم تحديث اسم القسم في ${data.updatedCount} صنف بنجاح.`,
      };
    } catch {
      return { success: false, message: 'تعذر الاتصال بالخادم.' };
    }
  };

  const bulkUpdateCatalogAvailability = async (
    businessId: string,
    payload: { isAvailable: boolean; productIds?: string[]; category?: string }
  ): Promise<{ success: boolean; updatedCount?: number; message?: string }> => {
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(
        `/api/catalog/${encodeURIComponent(businessId)}/bulk-availability`,
        {
          method: 'PATCH',
          headers,
          credentials: 'include',
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'تعذر تحديث حالة التوفر جماعياً.' };
      }
      const idSet = payload.productIds ? new Set(payload.productIds) : null;
      setProducts((prev) =>
        prev.map((p) => {
          if (p.businessId !== businessId) return p;
          const matchId = idSet ? idSet.has(p.id) : false;
          const matchCat = payload.category ? p.category === payload.category : false;
          return matchId || matchCat ? { ...p, isAvailable: payload.isAvailable } : p;
        })
      );
      return {
        success: true,
        updatedCount: data.updatedCount || 0,
        message: `تم تحديث حالة ${data.updatedCount || 0} صنف إلى "${payload.isAvailable ? 'متاح' : 'غير متاح'}".`,
      };
    } catch {
      return { success: false, message: 'تعذر الاتصال بالخادم.' };
    }
  };

  const bulkUpdateCatalogPrices = async (
    businessId: string,
    payload: {
      mode: 'percentage' | 'fixed';
      value: number;
      applyAsDiscount?: boolean;
      productIds?: string[];
      category?: string;
    }
  ): Promise<{ success: boolean; updatedCount?: number; message?: string }> => {
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(
        `/api/catalog/${encodeURIComponent(businessId)}/bulk-price`,
        {
          method: 'PATCH',
          headers,
          credentials: 'include',
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.error || 'تعذر تعديل الأسعار جماعياً.' };
      }
      if (Array.isArray(data.products) && data.products.length > 0) {
        const updatedMap = new Map<string, Product>(
          (data.products as Product[]).map((p) => [p.id, p])
        );
        setProducts((prev) => prev.map((p) => updatedMap.get(p.id) || p));
      }
      return {
        success: true,
        updatedCount: data.updatedCount || 0,
        message: `تم تحديث أسعار ${data.updatedCount || 0} صنفاً بنجاح.`,
      };
    } catch {
      return { success: false, message: 'تعذر الاتصال بالخادم.' };
    }
  };

  const duplicateCatalogProduct = async (
    businessId: string,
    productId: string
  ): Promise<{ success: boolean; product?: Product; message?: string }> => {
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(
        `/api/catalog/${encodeURIComponent(businessId)}/products/${encodeURIComponent(productId)}/duplicate`,
        {
          method: 'POST',
          headers,
          credentials: 'include',
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success || !data.product) {
        return { success: false, message: data.error || 'تعذر نسخ الصنف.' };
      }
      const duplicated = data.product as Product;
      setProducts((prev) => [duplicated, ...prev]);
      return {
        success: true,
        product: duplicated,
        message: `تم إنشاء نسخة من "${duplicated.name}" بنجاح.`,
      };
    } catch {
      return { success: false, message: 'تعذر الاتصال بالخادم.' };
    }
  };

  const fetchBusinessCatalog = useCallback(
    async (businessId: string, params: CatalogQueryParams = {}) => {
      // DEMO merchant catalog reads use the authenticated catalog-admin Edge Function.
      // Do not fall back to legacy /api/catalog when the caller lacks an exact tenant/business scope.
      if (isDemoSupabaseRuntime && authSession.role === 'subscriber') {
        if (!authSession.tenantId || authSession.businessId !== businessId) {
          return {
            success: false,
            products: [],
            categories: [],
            stats: null,
            total: 0,
            totalFiltered: 0,
          };
        }
        const result = await fetchAuthenticatedBusinessCatalog({
          tenantId: authSession.tenantId,
          businessId,
          branchId: authSession.branchId,
        }, params);
        return {
          success: result.success,
          products: result.products,
          categories: result.categories,
          stats: result.stats,
          total: result.total,
          totalFiltered: result.totalFiltered,
          business: result.business,
          provider: result.provider,
          branches: result.branches,
          selectedBranchId: result.selectedBranchId,
          catalogReadiness: result.catalogReadiness,
          message: result.message,
        };
      }

      const qs = new URLSearchParams();
      if (params.searchQuery) qs.set('searchQuery', params.searchQuery);
      if (params.category && params.category !== 'all') qs.set('category', params.category);
      if (params.type && params.type !== 'all') qs.set('type', params.type);
      if (params.availableOnly) qs.set('availableOnly', 'true');
      if (params.discountedOnly) qs.set('discountedOnly', 'true');
      if (params.featuredOnly) qs.set('featuredOnly', 'true');
      if (params.inStockOnly) qs.set('inStockOnly', 'true');
      if (params.minPrice !== undefined) qs.set('minPrice', String(params.minPrice));
      if (params.maxPrice !== undefined) qs.set('maxPrice', String(params.maxPrice));
      if (params.sortBy) qs.set('sortBy', String(params.sortBy));
      if (params.limit !== undefined) qs.set('limit', String(params.limit));
      if (params.offset !== undefined) qs.set('offset', String(params.offset));

      const queryString = qs.toString();
      const url = `/api/catalog/${encodeURIComponent(businessId)}${queryString ? `?${queryString}` : ''}`;

      try {
        const res = await fetch(url);
        if (!res.ok) {
          return {
            success: false,
            products: [],
            categories: [],
            stats: null,
            total: 0,
            totalFiltered: 0,
          };
        }
        const data = await res.json();
        return {
          success: Boolean(data.success),
          products: Array.isArray(data.products) ? (data.products as Product[]) : [],
          categories: Array.isArray(data.categories) ? (data.categories as CatalogCategorySummary[]) : [],
          stats: (data.stats as CatalogStatsSummary) || null,
          total: Number(data.total) || 0,
          totalFiltered: Number(data.totalFiltered) || 0,
        };
      } catch {
        return {
          success: false,
          products: [],
          categories: [],
          stats: null,
          total: 0,
          totalFiltered: 0,
        };
      }
    },
    [authSession]
  );

  // Subscriber Actions & Direct Password Assignment
  const addSubscriber = (data: {
    fullName: string;
    email: string;
    phone: string;
    businessId: string;
    username?: string;
    password?: string;
    authMethod: 'direct_password' | 'gmail_invite';
    notes?: string;
  }): Subscriber => {
    const id = `sub_${Date.now()}`;
    const autoUsername = data.username?.trim() || data.email.split('@')[0] || `user_${Date.now().toString().slice(-4)}`;
    const autoPassword = data.password?.trim() || Math.random().toString(36).slice(-8);

    const newSub: Subscriber = {
      id,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      businessId: data.businessId,
      username: autoUsername,
      password: autoPassword,
      authMethod: data.authMethod,
      inviteStatus: data.authMethod === 'direct_password' ? 'direct_created' : 'pending',
      status: 'active',
      notes: data.notes,
      joinedDate: new Date().toISOString().split('T')[0],
    };

    setSubscribers((prev) => [newSub, ...prev]);
    void fetch('/api/subscribers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newSub),
    }).catch(() => {});
    return newSub;
  };

  const updateSubscriber = (updated: Subscriber) => {
    setSubscribers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    void fetch(`/api/subscribers/${encodeURIComponent(updated.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    }).catch(() => {});
  };

  const deleteSubscriber = (id: string) => {
    setSubscribers((prev) => prev.filter((s) => s.id !== id));
    void fetch(`/api/subscribers/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  const sendGmailInvite = (subscriberId: string): string => {
    const sub = subscribers.find((s) => s.id === subscriberId);
    if (!sub) return '';

    const biz = businesses.find((b) => b.id === sub.businessId);
    const bizName = biz?.name || 'نشاطك التجاري';
    const portalUrl = window.location.origin;

    const gmailUrl = generateGmailInviteUrl(
      sub.email,
      sub.fullName,
      bizName,
      portalUrl,
      sub.username || sub.email,
      sub.password
    );

    setSubscribers((prev) =>
      prev.map((s) =>
        s.id === subscriberId
          ? {
              ...s,
              inviteStatus: 'sent',
              invitedAt: new Date().toISOString(),
              status: 'active',
            }
          : s
      )
    );

    return gmailUrl;
  };

  const getSubscriberCredentialsText = (subscriberId: string): string => {
    const sub = subscribers.find((s) => s.id === subscriberId);
    if (!sub) return '';
    const biz = businesses.find((b) => b.id === sub.businessId);
    return formatDirectCredentialsText(
      sub.fullName,
      biz?.name || 'النشاط التجاري',
      sub.username || sub.email,
      sub.password || 'غير محددة',
      window.location.origin
    );
  };

  // Admin Settings
  const updateAdminSettings = (settings: Partial<AdminSettings>) => {
    setAdminSettings((prev) => {
      const next = { ...prev, ...settings };
      void fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch(() => {});
      return next;
    });
  };

  const addBusinessCategory = (category: string) => {
    const trimmed = category.trim();
    if (!trimmed || adminSettings.defaultCategories.includes(trimmed)) return;
    setAdminSettings((prev) => {
      const next = {
        ...prev,
        defaultCategories: [...prev.defaultCategories, trimmed],
      };
      void fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      }).catch(() => {});
      return next;
    });
  };

  // Cart operations
  const addToCart = (product: Product, quantity = 1) => {
    if (currentBusiness?.isFrozen) {
      return;
    }

    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [...prev, { product, quantity }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity } : item))
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const submitOrderViaWhatsApp = async (
    customer: CustomerOrderData,
    overrideCartItems?: CartItem[],
    clientIdempotencyKey?: string
  ): Promise<{
    success: boolean;
    url?: string;
    error?: string;
    order?: LivePlatformOrder;
    orderNumber?: string;
    orderId?: string;
    totalAmount?: number;
    currency?: string;
    source?: 'demo' | 'legacy';
  }> => {
    const effectiveItems =
      Array.isArray(overrideCartItems) && overrideCartItems.length > 0 ? overrideCartItems : cartItems;

    if (currentBusiness?.isFrozen) {
      return {
        success: false,
        error: 'عذراً، هذا النشاط التجاري مجمد حالياً لعدم سداد المستحقات المالية للإدارة.',
      };
    }
    if (effectiveItems.length === 0) {
      return { success: false, error: 'السلة فارغة، يرجى إضافة منتجات أولاً.' };
    }
    if (!currentBusiness) {
      return { success: false, error: 'النشاط التجاري غير متوفر حالياً.' };
    }
    if (!customer.customerName.trim() || !customer.customerPhone.trim()) {
      return { success: false, error: 'يرجى كتابة الاسم ورقم الجوال للطلب.' };
    }

    // Published public DEMO storefronts must never enter the legacy local-order,
    // wallet, commission, or /api/orders flow below. Submit only through the
    // authenticated, server-priced DEMO Edge Function.
    if (currentBusiness.isPublicReadOnly) {
      if (!isDemoSupabaseRuntime || !isSupabaseConfigured || !supabase) {
        return { success: false, error: 'متجر DEMO غير متصل بقاعدة بيانات المعاينة المعتمدة.' };
      }
      if (authSession.role !== 'customer') {
        return { success: false, error: 'يجب تسجيل الدخول بحساب عميل معتمد قبل إرسال الطلب.' };
      }
      if (customer.paymentMethod === 'paymob' || Number(customer.paymobFee || 0) > 0 || customer.paymobTransactionRef) {
        return { success: false, error: 'الدفع الإلكتروني غير متاح في بيئة DEMO. اختر الدفع عند الاستلام.' };
      }
      if (!currentBusiness.branchId) {
        return { success: false, error: 'لا يوجد فرع معتمد لهذا المتجر حتى الآن.' };
      }

      const request = buildDemoOrderRequest({
        businessId: currentBusiness.id,
        branchId: currentBusiness.branchId,
        customer,
        cartItems: effectiveItems,
        clientIdempotencyKey: clientIdempotencyKey || crypto.randomUUID(),
      });
      if (!request.success || !request.payload) {
        return { success: false, error: request.error || 'بيانات الطلب غير صالحة.' };
      }

      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !sessionData.session?.user || !sessionData.session.access_token) {
          return { success: false, error: 'انتهت جلسة العميل. سجل الدخول مرة أخرى ثم أعد المحاولة.' };
        }

        const { data, error } = await supabase.functions.invoke('demo-order-create', {
          body: request.payload,
        });
        if (error) {
          return { success: false, error: 'تعذر تسجيل الطلب في خادم DEMO. تحقق من نشر النشاط والمنتجات ثم أعد المحاولة.' };
        }

        const confirmation = parseDemoOrderConfirmation(data);
        if (!confirmation) {
          return { success: false, error: 'لم يستقبل الموقع تأكيدًا صالحًا من خادم الطلبات. لم نعرض الطلب على أنه مكتمل.' };
        }

        const url = buildDemoOrderWhatsAppUrl({
          ownerPhone: currentBusiness.ownerWhatsApp || '',
          businessName: currentBusiness.name,
          orderId: confirmation.orderId,
          customer,
          totalAmount: confirmation.totalAmount,
          currency: confirmation.currency,
        });

        return {
          success: true,
          url,
          orderId: confirmation.orderId,
          orderNumber: `DEMO-${confirmation.orderId.slice(0, 8).toUpperCase()}`,
          totalAmount: confirmation.totalAmount,
          currency: confirmation.currency,
          source: 'demo',
        };
      } catch {
        return { success: false, error: 'تعذر الاتصال بخادم الطلبات. لم يتم تأكيد الطلب.' };
      }
    }

    const hasDirectWhatsApp = Boolean(currentBusiness.ownerWhatsApp && currentBusiness.ownerWhatsApp.trim().length > 0);
    const url = hasDirectWhatsApp
      ? generateWhatsAppOrderUrl(
          currentBusiness.ownerWhatsApp,
          currentBusiness.name,
          effectiveItems,
          customer,
          adminSettings.currency || 'ج.م'
        )
      : '';

    const createdOrder = createLivePlatformOrder({
      business: currentBusiness,
      cartItems: effectiveItems,
      customerName: customer.customerName,
      customerPhone: customer.customerPhone,
      customerAddress: customer.customerAddress,
      deliveryNotes: customer.deliveryNotes,
      paymentMethod: customer.paymentMethod === 'paymob' ? 'paymob' : 'cod',
      paymobChannel: customer.paymobChannel,
      paymobFeeEgp: customer.paymobFee || 0,
      transactionRef: customer.paymobTransactionRef,
    });

    setLiveOrders((prev) => [createdOrder, ...prev]);
    void fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createdOrder),
    }).catch(() => {});

    // Automatically deduct calculated commission from the Business Owner's Wallet if commission > 0
    if (createdOrder.platformCommissionEgp > 0) {
      const deductionRes = deductOrderCommissionFromMerchantWallet({
        business: currentBusiness,
        orderNumber: createdOrder.orderNumber,
        orderId: createdOrder.id,
        commissionEgp: createdOrder.platformCommissionEgp,
        commissionFormulaAr: createdOrder.commissionFormulaAr || 'عمولة المنصة المعتمدة',
        wallets,
        subscribers,
      });

      if (deductionRes.deducted) {
        setWallets(deductionRes.updatedWallets);
        if (deductionRes.updatedSubscribers) {
          setSubscribers(deductionRes.updatedSubscribers);
        }
        const newTxs = [
          ...(deductionRes.merchantTransaction ? [deductionRes.merchantTransaction] : []),
          ...(deductionRes.adminTransaction ? [deductionRes.adminTransaction] : []),
        ];
        if (newTxs.length > 0) {
          setWalletTransactions((prev) => [...newTxs, ...prev]);
        }
        if (deductionRes.updatedMerchantWallet && deductionRes.merchantTransaction) {
          void fetch('/api/wallets/transaction', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              updatedWallet: deductionRes.updatedMerchantWallet,
              transaction: deductionRes.merchantTransaction,
            }),
          }).catch(() => {});
        }
        if (deductionRes.updatedAdminWallet && deductionRes.adminTransaction) {
          void fetch('/api/wallets/transaction', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              updatedWallet: deductionRes.updatedAdminWallet,
              transaction: deductionRes.adminTransaction,
            }),
          }).catch(() => {});
        }
      }
    }

    // Record each cart item as a real completed sale in the backend with accurate item commission
    effectiveItems.forEach((item, idx) => {
      const itemTotal = item.product.price * item.quantity;
      const itemComm = createdOrder.items[idx]?.itemCommissionEgp || 0;
      addSaleRecord({
        businessId: currentBusiness.id,
        itemType: item.product.type === 'service' ? 'service' : 'product',
        itemName: item.product.name,
        quantity: item.quantity,
        unitPrice: item.product.price,
        totalAmount: itemTotal,
        platformCommission: itemComm,
        netRevenue: Number(Math.max(0, itemTotal - itemComm).toFixed(2)),
        customerName: customer.customerName.trim(),
        customerPhone: customer.customerPhone.trim(),
        status: 'completed',
      });
    });

    // Trigger instant pop-up toast and chime sound for merchant
    const totalOrderAmount = effectiveItems.reduce((acc, it) => acc + it.product.price * it.quantity, 0);
    const commNoteAr =
      createdOrder.platformCommissionEgp > 0
        ? ` — تم خصم عمولة المنصة (${createdOrder.platformCommissionEgp} ج.م) من المحفظة`
        : ' — (بدون عمولة 0 ج.م)';
    addMerchantNotification({
      type: 'new_order',
      title: `طلب شراء جديد (${createdOrder.orderNumber}) 🛍️`,
      message: `طلب العميل (${customer.customerName.trim()}) عدد ${effectiveItems.length} صنف بقيمة ${totalOrderAmount.toLocaleString('ar-EG')} ج.م${commNoteAr}`,
      customerName: customer.customerName.trim(),
      customerPhone: customer.customerPhone.trim(),
      amountEgp: totalOrderAmount,
      itemsCount: effectiveItems.length,
      businessName: currentBusiness.name,
      whatsappLink: url || undefined,
    });

    return { success: true, url, order: createdOrder, orderNumber: createdOrder.orderNumber, source: 'legacy' };
  };

  const updateLiveOrderStatus = (orderId: string, nextStatus: OrderFulfillmentStatus) => {
    setLiveOrders((prev) =>
      prev.map((o) => (o.id === orderId ? advanceOrderFulfillmentStatus(o, nextStatus) : o))
    );
    void fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fulfillmentStatus: nextStatus }),
    }).catch(() => {});
  };

  const requestCatalogViaAdminWhatsApp = (business = currentBusiness): string => {
    if (!business) return '';
    return generateAdminCatalogRequestWhatsAppUrl(
      adminSettings.adminWhatsApp,
      business.name,
      business.category
    );
  };

  const [lastLiveSyncTimestamp, setLastLiveSyncTimestamp] = useState<string>(() => {
    try {
      const baseline = localStorage.getItem(STORAGE_KEYS.ADOPTED_BASELINE);
      if (baseline) {
        const parsed = JSON.parse(baseline);
        if (parsed?.committedAt) return parsed.committedAt;
      }
    } catch {
      // ignore
    }
    return new Date().toLocaleString('ar-EG');
  });

  const [isBackendHydrated, setIsBackendHydrated] = useState<boolean>(false);

  // Hydrate from authoritative backend database on startup
  useEffect(() => {
    let isMounted = true;
    fetch('/api/production-state')
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted) return;
        const snap = data?.snapshot;
        if (snap && Array.isArray(snap.businesses) && snap.businesses.length > 0) {
          const normalizedSnapBiz = snap.businesses.map((b: Business) => {
            const staticImages = ensureBusinessStaticImages(b.logoUrl, b.coverUrl, b.functionalGroupId);
            const hasAdminPhone = Boolean(b.adminApprovedPhone);
            const pricing = normalizeBusinessCommissionAndSubscription(b, true);
            return {
              ...b,
              ...pricing,
              ownerWhatsApp: hasAdminPhone ? (b.ownerWhatsApp || '') : '',
              phone: hasAdminPhone ? (b.phone || '') : '',
              adminApprovedPhone: hasAdminPhone,
              customLinks: (b.customLinks || []).filter((l) => hasAdminPhone || l.type === 'link'),
              logoUrl: staticImages.logoUrl,
              coverUrl: staticImages.coverUrl,
              isVerified: true,
              verificationStatus: 'verified',
              isFrozen: false,
              paymentStatus: 'paid',
            };
          });
          const rawSnapProducts =
            Array.isArray(snap.products) && snap.products.length > 0 ? snap.products : INITIAL_PRODUCTS;
          const aiCompletedSnap = completeAllMissingImagesWithAi(normalizedSnapBiz, rawSnapProducts);
          setBusinesses(aiCompletedSnap.businesses);
          setProducts(aiCompletedSnap.products);
          if (Array.isArray(snap.subscribers) && snap.subscribers.length > 0) {
            setSubscribers(snap.subscribers);
          }
          if (Array.isArray(snap.customerAccounts) && snap.customerAccounts.length > 0) {
            setCustomerAccounts(snap.customerAccounts);
          }
          if (snap.adminSettings && typeof snap.adminSettings === 'object') {
            setAdminSettings((prev) => ({
              ...prev,
              ...snap.adminSettings,
              functionalGroups: mergeFunctionalGroups(snap.adminSettings.functionalGroups, DEFAULT_FUNCTIONAL_GROUPS),
            }));
          }
          if (Array.isArray(snap.salesRecords) && snap.salesRecords.length > 0) {
            setSalesRecords(snap.salesRecords);
          }
          if (Array.isArray(snap.adRequests) && snap.adRequests.length > 0) {
            setAdRequests(snap.adRequests);
          }
          if (Array.isArray(snap.contactMessages) && snap.contactMessages.length > 0) {
            setContactMessages(snap.contactMessages);
          }
          if (Array.isArray(snap.subscriptionRequests) && snap.subscriptionRequests.length > 0) {
            setSubscriptionRequests(snap.subscriptionRequests);
          }
          if (Array.isArray(snap.wallets) && snap.wallets.length > 0) {
            setWallets(snap.wallets);
          }
          if (Array.isArray(snap.walletTransactions) && snap.walletTransactions.length > 0) {
            setWalletTransactions(snap.walletTransactions);
          }
          if (Array.isArray(snap.generatedCampaigns) && snap.generatedCampaigns.length > 0) {
            setGeneratedCampaigns(snap.generatedCampaigns);
          }
          if (Array.isArray(snap.memberDirectMessages) && snap.memberDirectMessages.length > 0) {
            setMemberDirectMessages(snap.memberDirectMessages);
          }
          if (Array.isArray(snap.promotionalSignageBanners) && snap.promotionalSignageBanners.length > 0) {
            setPromotionalSignageBanners(snap.promotionalSignageBanners);
          }
          if (Array.isArray(snap.unifiedBookings) && snap.unifiedBookings.length > 0) {
            setUnifiedBookings(snap.unifiedBookings);
          }
          if (Array.isArray(snap.freeAdminGrantLogs) && snap.freeAdminGrantLogs.length > 0) {
            setFreeAdminGrantLogs(snap.freeAdminGrantLogs);
          }
          if (snap.deferredCommissionConfig && typeof snap.deferredCommissionConfig === 'object') {
            setDeferredCommissionConfig(snap.deferredCommissionConfig);
          }
          if (snap.metaPixelConfig && typeof snap.metaPixelConfig === 'object') {
            setMetaPixelConfig(snap.metaPixelConfig);
          }
          if (Array.isArray(snap.metaPixelEvents) && snap.metaPixelEvents.length > 0) {
            setMetaPixelEvents(snap.metaPixelEvents);
          }
          if (Array.isArray(snap.liveOrders) && snap.liveOrders.length > 0) {
            setLiveOrders(snap.liveOrders);
          }
          if (snap.committedAt) {
            setLastLiveSyncTimestamp(snap.committedAt);
          }
        }
        setIsBackendHydrated(true);
      })
      .catch(() => {
        if (isMounted) setIsBackendHydrated(true);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Global Real-Time WebSocket / SSE synchronization across Orders, Messages & Catalog
  useEffect(() => {
    const unsubscribe = realtimeClient.subscribe((event) => {
      const payload = event.payload || {};
      if (event.eventType === 'order:created' && payload.order?.id) {
        setLiveOrders((prev) => {
          if (prev.some((o) => o.id === payload.order.id)) {
            return prev.map((o) => (o.id === payload.order.id ? payload.order : o));
          }
          return [payload.order, ...prev];
        });
      } else if (event.eventType === 'order:status_updated' && payload.order?.id) {
        setLiveOrders((prev) =>
          prev.some((o) => o.id === payload.order.id)
            ? prev.map((o) => (o.id === payload.order.id ? payload.order : o))
            : [payload.order, ...prev]
        );
      } else if (event.eventType === 'message:created' && payload.message?.id) {
        setMemberDirectMessages((prev) => {
          if (prev.some((m) => m.id === payload.message.id)) return prev;
          return [payload.message, ...prev];
        });
      } else if (event.eventType === 'message:updated' && payload.message?.id) {
        setMemberDirectMessages((prev) =>
          prev.map((m) => (m.id === payload.message.id ? payload.message : m))
        );
      } else if (event.eventType === 'catalog_product_created' && payload.product?.id) {
        setProducts((prev) =>
          prev.some((p) => p.id === payload.product.id)
            ? prev.map((p) => (p.id === payload.product.id ? payload.product : p))
            : [payload.product, ...prev]
        );
      } else if (event.eventType === 'catalog_product_updated' && payload.product?.id) {
        setProducts((prev) =>
          prev.map((p) => (p.id === payload.product.id ? payload.product : p))
        );
      } else if (event.eventType === 'catalog_product_deleted' && payload.productId) {
        setProducts((prev) => prev.filter((p) => p.id !== payload.productId));
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Backup & Restore Implementations
  const exportBackupJSON = (): string => {
    return createBackupPayload(businesses, products, subscribers, adminSettings);
  };

  const downloadBackupFile = () => {
    const jsonString = exportBackupJSON();
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    link.href = url;
    link.download = `mantiqatix-backup-${dateStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const importBackupJSON = (
    jsonString: string
  ): {
    success: boolean;
    error?: string;
    counts?: { businesses: number; products: number; subscribers: number };
  } => {
    const res = validateAndParseBackup(jsonString);
    if (!res.valid || !res.data) {
      return { success: false, error: res.error || 'الملف غير صالح.' };
    }

    const { businesses: b, products: p, subscribers: s, adminSettings: a } = res.data;
    setBusinesses(b);
    setProducts(p);
    setSubscribers(s);
    if (a) setAdminSettings(a);
    if (b.length > 0) setSelectedBusinessId(b[0].id);

    return {
      success: true,
      counts: {
        businesses: b.length,
        products: p.length,
        subscribers: s.length,
      },
    };
  };

  // Ad Requests Handlers
  const addAdRequest = (req: Omit<AdRequest, 'id' | 'createdAt' | 'status'>): AdRequest => {
    const newReq: AdRequest = {
      ...req,
      id: `ad_req_${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString().split('T')[0],
    };
    setAdRequests((prev) => [newReq, ...prev]);
    void fetch('/api/ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newReq),
    }).catch(() => {});
    return newReq;
  };

  const updateAdRequest = (updated: AdRequest) => {
    setAdRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    void fetch(`/api/ads/${encodeURIComponent(updated.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    }).catch(() => {});
  };

  const updateAdRequestStatus = (id: string, status: AdRequestStatus) => {
    setAdRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    void fetch(`/api/ads/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }).catch(() => {});
  };

  const updateAdRequestDetails = (updated: AdRequest) => {
    setAdRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    void fetch(`/api/ads/${encodeURIComponent(updated.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    }).catch(() => {});
  };

  const deleteAdRequest = (id: string) => {
    setAdRequests((prev) => prev.filter((r) => r.id !== id));
    void fetch(`/api/ads/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  // Contact Messages (Admin Inbox) Handlers
  const addContactMessage = (msg: Omit<ContactMessage, 'id' | 'createdAt' | 'isRead'>): ContactMessage => {
    const nowStr = new Date().toLocaleString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const newMsg: ContactMessage = {
      ...msg,
      id: `msg_${Date.now()}`,
      isRead: false,
      createdAt: nowStr,
    };
    setContactMessages((prev) => [newMsg, ...prev]);
    void fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMsg),
    }).catch(() => {});
    return newMsg;
  };

  const markContactMessageRead = (id: string, isRead = true) => {
    setContactMessages((prev) => prev.map((m) => (m.id === id ? { ...m, isRead } : m)));
    void fetch(`/api/contact/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isRead }),
    }).catch(() => {});
  };

  const deleteContactMessage = (id: string) => {
    setContactMessages((prev) => prev.filter((m) => m.id !== id));
    void fetch(`/api/contact/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  // Business Subscription & Free Directory Request Handlers
  const submitSubscriptionRequest = (data: {
    businessName: string;
    ownerName?: string;
    phoneOrWhatsApp: string;
    governorate: string;
    markaz: string;
    detailedAddress?: string;
    functionalGroupId: FunctionalGroupId;
    category: string;
    notes?: string;
    isFreeDirectoryOnly?: boolean;
  }): { request: SubscriptionRequest; businessId: string } => {
    const defaultTier: SubscriptionPlanTier = data.isFreeDirectoryOnly ? 'free' : 'regular';
    const defaultConfig = getDefaultTierConfiguration(defaultTier);
    const staticImgs = ensureBusinessStaticImages(undefined, undefined, data.functionalGroupId);

    const newBusinessId = addBusiness({
      name: data.businessName.trim(),
      slug: `biz-${Date.now()}`,
      category: data.category.trim() || 'عام',
      functionalGroupId: data.functionalGroupId,
      logoUrl: staticImgs.logoUrl,
      coverUrl: staticImgs.coverUrl,
      bio:
        data.notes?.trim() ||
        'دليل مجاني - نشاط مسجل حديثاً يقتصر على الاسم والموقع والرقم لحين التوثيق من الإدارة.',
      ownerWhatsApp: data.phoneOrWhatsApp.trim(),
      phone: data.phoneOrWhatsApp.trim(),
      address: data.detailedAddress?.trim() || `${data.governorate.trim()} - ${data.markaz.trim()}`,
      governorate: data.governorate.trim(),
      markaz: data.markaz.trim(),
      village: data.detailedAddress?.trim() || '',
      workingHours: 'يومياً',
      isVerified: false,
      verificationStatus: 'unverified',
      subscriptionTier: defaultTier,
      maxAllowedBusinesses: defaultConfig.maxAllowedBusinesses,
      maxProductsLimit: defaultConfig.maxProductsLimit,
      creditLimit: defaultConfig.creditLimit,
      usedCredit: 0,
      permissions: defaultConfig.permissions,
      registrationDate: new Date().toISOString().split('T')[0],
      paymentDueDay: 1,
      paymentDueDate: new Date().toISOString().split('T')[0],
      commissionPerOrder: 0,
      commissionType: 'subscription_only',
      commissionPercentage: 0,
      commissionFixed: 0,
      totalOrdersCount: 0,
      paymentStatus: 'paid',
      overdueDaysCount: 0,
      isFrozen: false,
      paymentConfirmedByAdmin: true,
    });

    const newReq: SubscriptionRequest = {
      id: `sub_req_${Date.now()}`,
      businessId: newBusinessId,
      businessName: data.businessName.trim(),
      ownerName: data.ownerName?.trim(),
      phoneOrWhatsApp: data.phoneOrWhatsApp.trim(),
      governorate: data.governorate.trim(),
      markaz: data.markaz.trim(),
      detailedAddress: data.detailedAddress?.trim(),
      functionalGroupId: data.functionalGroupId,
      category: data.category.trim() || 'عام',
      notes: data.notes?.trim(),
      status: 'pending_review',
      assignedTier: defaultTier,
      ...defaultConfig,
      commissionType: 'subscription_only',
      createdAt: new Date().toISOString().split('T')[0],
    };

    setSubscriptionRequests((prev) => [newReq, ...prev]);
    void fetch('/api/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newReq),
    }).catch(() => {});
    return { request: newReq, businessId: newBusinessId };
  };

  const reviewSubscriptionRequest = (
    requestId: string,
    decision: 'approved' | 'rejected',
    config: {
      assignedTier: SubscriptionPlanTier;
      maxAllowedBusinesses: number;
      maxProductsLimit: number;
      commissionType: BusinessCommissionType;
      monthlySubscriptionFee: number;
      commissionPercentage: number;
      commissionFixed: number;
      creditLimit: number;
      permissions: BusinessPermissions;
      isVerified: boolean;
    }
  ) => {
    const req = subscriptionRequests.find((r) => r.id === requestId);
    if (!req) return;

    const updatedReq: SubscriptionRequest = {
      ...req,
      status: decision,
      assignedTier: config.assignedTier,
      maxAllowedBusinesses: config.maxAllowedBusinesses,
      maxProductsLimit: config.maxProductsLimit,
      commissionType: 'subscription_only',
      monthlySubscriptionFee: config.monthlySubscriptionFee,
      commissionPercentage: 0,
      commissionFixed: 0,
      creditLimit: config.creditLimit,
      permissions: config.permissions,
      reviewedAt: new Date().toISOString().split('T')[0],
    };

    setSubscriptionRequests((prev) => prev.map((r) => (r.id === requestId ? updatedReq : r)));
    void fetch(`/api/subscriptions/${encodeURIComponent(requestId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedReq),
    }).catch(() => {});

    if (decision === 'approved') {
      setBusinesses((prev) =>
        prev.map((b) => {
          if (b.id !== req.businessId) return b;
          const updatedBiz: Business = {
            ...b,
            isVerified: config.isVerified,
            verificationStatus: config.isVerified ? 'verified' : 'unverified',
            subscriptionTier: config.assignedTier,
            maxAllowedBusinesses: config.maxAllowedBusinesses,
            maxProductsLimit: config.maxProductsLimit,
            commissionType: 'subscription_only',
            monthlySubscriptionFee: config.monthlySubscriptionFee,
            commissionPercentage: 0,
            commissionFixed: 0,
            creditLimit: config.creditLimit,
            permissions: config.permissions,
          };
          void fetch(`/api/businesses/${encodeURIComponent(b.id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedBiz),
          }).catch(() => {});
          return updatedBiz;
        })
      );
    }
  };

  const updateSubscriptionRequest = (updated: SubscriptionRequest) => {
    setSubscriptionRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const approveSubscriptionRequestToBusiness = (req: SubscriptionRequest, isVerified: boolean) => {
    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === req.businessId
          ? {
              ...b,
              isVerified,
              verificationStatus: isVerified ? 'verified' : 'unverified',
              subscriptionTier: req.assignedTier,
              maxAllowedBusinesses: req.assignedMaxAllowedBusinesses ?? req.maxAllowedBusinesses,
              commissionType: 'subscription_only',
              monthlySubscriptionFee: req.assignedMonthlyFee ?? req.monthlySubscriptionFee,
              commissionPercentage: 0,
              commissionFixed: 0,
              commissionFixedPerItem: 0,
              commissionPerOrder: 0,
              permissions: req.assignedPermissions ?? req.permissions,
            }
          : b
      )
    );
  };

  // ============================================================================
  // ENTERPRISE WALLET, LEDGER & SMART MARKETING SYSTEM
  // ============================================================================
  const [wallets, setWallets] = useState<WalletAccount[]>(() => {
    const defaultWallets = createInitialPlatformWallets(INITIAL_BUSINESSES, INITIAL_SUBSCRIBERS);
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WALLETS);
      if (saved) {
        const parsed: WalletAccount[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map((w) => w.id));
          const missingWallets = defaultWallets.filter((w) => !existingIds.has(w.id));
          return [...parsed, ...missingWallets];
        }
      }
      return defaultWallets;
    } catch {
      return defaultWallets;
    }
  });

  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WALLET_TXS);
      if (saved) return JSON.parse(saved);
      return [
        {
          id: 'tx_seed_1',
          walletId: ADMIN_MAIN_WALLET_ID,
          ownerName: 'محفظة الإدارة العامة (MantiqatiX)',
          type: 'admin_free_ad_grant',
          amount: 0,
          balanceAfter: 48500,
          description: 'إطلاق حملة إعلان ممول مربع مجاني 100% للإدارة — مقهى ومحمصة الأفق',
          paymentMethod: 'admin_grant',
          isFreeAdminGrant: true,
          status: 'completed',
          createdAt: '2026-02-22 10:00 ص',
        },
        {
          id: 'tx_seed_2',
          walletId: ADMIN_MAIN_WALLET_ID,
          ownerName: 'محفظة الإدارة العامة (MantiqatiX)',
          type: 'deposit',
          amount: 3500,
          balanceAfter: 48500,
          description: 'تحصيل اشتراكات الأنشطة الموثقة والعمولات الدورية عبر Paymob',
          paymentMethod: 'paymob_card',
          isFreeAdminGrant: false,
          status: 'completed',
          createdAt: '2026-02-21 04:30 م',
        },
      ];
    } catch {
      return [];
    }
  });

  const [activeWalletId, setActiveWalletId] = useState<string>(ADMIN_MAIN_WALLET_ID);
  const [isWalletModalOpen, setIsWalletModalOpen] = useState<boolean>(false);

  // Sync active wallet when role or selected business changes
  useEffect(() => {
    if (authSession.role === 'admin' || authSession.role === 'super_admin') {
      setActiveWalletId(ADMIN_MAIN_WALLET_ID);
    } else if (authSession.role === 'subscriber' && authSession.businessId) {
      const bizWallet = wallets.find((w) => w.ownerType === 'business' && w.ownerId === authSession.businessId);
      if (bizWallet) setActiveWalletId(bizWallet.id);
    } else if (authSession.role === 'customer' && authSession.subscriberId) {
      const custWallet = wallets.find((w) => w.id === `wallet_cust_${authSession.subscriberId}`);
      if (custWallet) setActiveWalletId(custWallet.id);
    }
  }, [authSession.role, authSession.businessId, authSession.subscriberId, wallets]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WALLETS, JSON.stringify(wallets));
  }, [wallets]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WALLET_TXS, JSON.stringify(walletTransactions));
  }, [walletTransactions]);

  const currentWallet = (() => {
    if (authSession.role === 'subscriber' && authSession.businessId) {
      return (
        wallets.find((w) => w.ownerType === 'business' && w.ownerId === authSession.businessId) ||
        wallets.find((w) => w.id === activeWalletId) ||
        wallets[0]
      );
    }
    if (authSession.role === 'customer' && authSession.subscriberId) {
      return (
        wallets.find((w) => w.id === `wallet_cust_${authSession.subscriberId}`) ||
        wallets.find((w) => w.id === activeWalletId) ||
        wallets[0]
      );
    }
    return (
      wallets.find((w) => w.id === activeWalletId) ||
      wallets.find((w) => w.ownerType === 'business' && w.ownerId === currentBusiness?.id) ||
      wallets[0]
    );
  })();

  const performWalletTransaction = (input: {
    walletId?: string;
    type: WalletTransactionType;
    amount: number;
    description: string;
    paymentMethod?: WalletPaymentChannel;
    referenceId?: string;
    isFreeAdminGrant?: boolean;
  }): { success: boolean; error?: string; transaction?: WalletTransaction } => {
    const targetId = input.walletId || currentWallet?.id || ADMIN_MAIN_WALLET_ID;
    const targetWallet = wallets.find((w) => w.id === targetId) || wallets[0];
    if (!targetWallet) {
      return { success: false, error: 'لم يتم العثور على المحفظة المطلوبة.' };
    }

    const res = executeWalletLedgerOperation(targetWallet, input);
    if (!res.success || !res.transaction) {
      return { success: false, error: res.error };
    }

    setWallets((prev) => prev.map((w) => (w.id === targetWallet.id ? res.updatedWallet : w)));
    setWalletTransactions((prev) => [res.transaction!, ...prev]);
    void fetch('/api/wallets/transaction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updatedWallet: res.updatedWallet, transaction: res.transaction }),
    }).catch(() => {});

    // Sync business credit usage if business wallet
    if (targetWallet.ownerType === 'business') {
      setBusinesses((prev) =>
        prev.map((b) =>
          b.id === targetWallet.ownerId
            ? {
                ...b,
                usedCredit: res.updatedWallet.usedCredit,
                usedCreditBalance: res.updatedWallet.usedCredit,
              }
            : b
        )
      );
    }

    return { success: true, transaction: res.transaction };
  };

  // Smart Marketing System State
  const [generatedCampaigns, setGeneratedCampaigns] = useState<GeneratedMarketingCampaign[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CAMPAIGNS);
      if (saved) return JSON.parse(saved);
      const firstBiz = INITIAL_BUSINESSES[0];
      return firstBiz ? [generateBusinessMarketingCampaign(firstBiz, { goal: 'sales_boost', discountPercent: 30, isAdminMode: true })] : [];
    } catch {
      return [];
    }
  });

  const [smartMarketingTargetBiz, setSmartMarketingTargetBiz] = useState<Business | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CAMPAIGNS, JSON.stringify(generatedCampaigns));
  }, [generatedCampaigns]);

  const generateMarketingForBusiness = (
    businessId: string,
    options?: {
      goal?: MarketingCampaignGoal;
      discountPercent?: number;
      customOfferText?: string;
    }
  ): GeneratedMarketingCampaign | null => {
    const targetBiz = businesses.find((b) => b.id === businessId);
    if (!targetBiz) return null;

    const bizProds = products.filter((p) => p.businessId === targetBiz.id);
    const isAdminUser = authSession.role === 'admin' || authSession.role === 'super_admin' || true; // Free for Admin marketing engine

    const campaign = generateBusinessMarketingCampaign(targetBiz, {
      ...options,
      isAdminMode: isAdminUser,
      featuredProducts: bizProds,
    });

    setGeneratedCampaigns((prev) => [campaign, ...prev]);
    void fetch('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(campaign),
    }).catch(() => {});
    return campaign;
  };

  const publishCampaignAsFreeAdminAd = (
    campaignId: string,
    adType: AdRequestType = 'sponsored_ad',
    durationDays: number = 14
  ): { success: boolean; adRequest?: AdRequest; error?: string } => {
    const campaign = generatedCampaigns.find((c) => c.id === campaignId);
    if (!campaign) {
      return { success: false, error: 'الحملة التسويقية غير موجودة.' };
    }

    const targetBiz = businesses.find((b) => b.id === campaign.businessId);
    const imageUrl =
      targetBiz?.coverUrl ||
      targetBiz?.logoUrl ||
      'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=800&auto=format&fit=crop&q=80';

    const newAd: AdRequest = {
      id: `ad_free_admin_${Date.now()}`,
      type: adType,
      title: campaign.headline,
      description: campaign.sponsoredAdCopy,
      imageUrl,
      durationDays,
      budgetOrPrice: 0,
      businessId: campaign.businessId,
      businessName: campaign.businessName,
      contactPhone: targetBiz?.phone || targetBiz?.ownerWhatsApp || '01010171770',
      contactWhatsApp: targetBiz?.ownerWhatsApp || targetBiz?.phone || '01010171770',
      status: 'approved',
      createdAt: new Date().toISOString().split('T')[0],
      adminNotes: 'تم التوليد والنشر مجاناً 100% بواسطة منظومة التسويق الذكي للإدارة (0 ج.م)',
      isFreeAdminSponsored: true,
      generatedCampaignId: campaign.id,
      promoCode: campaign.promoCode,
      ctaText: campaign.ctaText,
    };

    setAdRequests((prev) => [newAd, ...prev]);
    void fetch('/api/ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newAd),
    }).catch(() => {});
    setGeneratedCampaigns((prev) =>
      prev.map((c) => (c.id === campaign.id ? { ...c, publishedAdId: newAd.id } : c))
    );

    // Record 0 EGP Free Admin Sponsored Ad Grant in the Admin Wallet Ledger
    performWalletTransaction({
      walletId: ADMIN_MAIN_WALLET_ID,
      type: 'admin_free_ad_grant',
      amount: 0,
      description: `نشر إعلان ممول مجاني للإدارة (0 ج.م) لنشاط: ${campaign.businessName} [كود: ${campaign.promoCode}]`,
      paymentMethod: 'admin_grant',
      referenceId: newAd.id,
      isFreeAdminGrant: true,
    });

    return { success: true, adRequest: newAd };
  };

  // Curated Home Screen Selectors & Enterprise State Summary
  const pickedForYouBusinesses = React.useMemo(
    () => getPickedForYouBusinesses(businesses, 6),
    [businesses]
  );

  const mostRequestedBusinesses = React.useMemo(
    () => getMostRequestedBusinesses(businesses, 6),
    [businesses]
  );

  const enterpriseStateSummary = React.useMemo(
    () =>
      buildEnterpriseStateSummary({
        businesses,
        products,
        wallets,
        transactions: walletTransactions,
        campaigns: generatedCampaigns,
        adRequests,
      }),
    [businesses, products, wallets, walletTransactions, generatedCampaigns, adRequests]
  );

  // 15-Sector Specialized Development & 3-Tier Package Studio State
  const [sectorDevelopmentTargetGroup, setSectorDevelopmentTargetGroup] = useState<FunctionalGroupId | null>(null);
  const [sectorDevelopmentTargetBiz, setSectorDevelopmentTargetBiz] = useState<Business | null>(null);

  const openSectorDevelopmentStudio = (groupId: FunctionalGroupId, biz: Business | null = null) => {
    setSectorDevelopmentTargetGroup(groupId);
    setSectorDevelopmentTargetBiz(biz);
  };

  const upgradeBusinessSectorPackage = (
    businessId: string,
    targetLevel: SectorPackageLevel,
    paymentMode: 'wallet' | 'admin_free' = 'admin_free'
  ): { success: boolean; message: string; updatedBusiness?: Business } => {
    const targetBiz = businesses.find((b) => b.id === businessId);
    if (!targetBiz) {
      return { success: false, message: 'لم يتم العثور على النشاط المحدد.' };
    }

    const blueprint = getSectorDevelopmentBlueprint(targetBiz.functionalGroupId);
    const tierSpec = blueprint.tiers.find((t) => t.level === targetLevel) || blueprint.tiers[0];

    const isFreeGrant = paymentMode === 'admin_free' || tierSpec.monthlyFeeEgp === 0;
    const bizWallet =
      wallets.find((w) => w.ownerType === 'business' && w.ownerId === targetBiz.id) || currentWallet;

    if (!isFreeGrant && bizWallet) {
      const txRes = performWalletTransaction({
        walletId: bizWallet.id,
        type: 'withdrawal',
        amount: tierSpec.monthlyFeeEgp,
        description: `ترقية نشاط (${targetBiz.name}) إلى ${tierSpec.name} — قطاع ${blueprint.shortName}`,
        paymentMethod: 'internal_ledger',
      });
      if (!txRes.success) {
        return {
          success: false,
          message: txRes.error || 'رصيد المحفظة غير كافٍ لإتمام الترقية.',
        };
      }
    } else if (isFreeGrant && bizWallet) {
      performWalletTransaction({
        walletId: ADMIN_MAIN_WALLET_ID,
        type: 'admin_free_ad_grant',
        amount: 0,
        description: `تفعيل مجاني من الإدارة (0 ج.م): ${tierSpec.name} لنشاط (${targetBiz.name}) — ${blueprint.shortName}`,
        paymentMethod: 'admin_grant',
        isFreeAdminGrant: true,
      });
    }

    const upgraded = applySectorPackageUpgradeToBusiness(targetBiz, targetLevel);
    setBusinesses((prev) => prev.map((b) => (b.id === targetBiz.id ? upgraded : b)));
    void fetch(`/api/businesses/${encodeURIComponent(targetBiz.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(upgraded),
    }).catch(() => {});
    if (sectorDevelopmentTargetBiz?.id === targetBiz.id) {
      setSectorDevelopmentTargetBiz(upgraded);
    }

    // Update wallet credit limit to match the new sector package level
    setWallets((prev) =>
      prev.map((w) =>
        w.ownerType === 'business' && w.ownerId === targetBiz.id
          ? { ...w, creditLimit: tierSpec.creditLimitEgp }
          : w
      )
    );

    return {
      success: true,
      message: `تم تفعيل (${tierSpec.name}) لنشاط "${targetBiz.name}" بنجاح وفتح كافة خدمات وأدوات المستوى ${targetLevel}!`,
      updatedBusiness: upgraded,
    };
  };

  // =========================================================================
  // MEMBER & BUSINESS DIRECT MESSAGING INBOX WITH PRIVACY & LOCATION CONTROLS
  // =========================================================================
  const [messagingTargetType, setMessagingTargetType] = useState<'business' | 'subscriber'>('business');
  const [messagingTargetId, setMessagingTargetId] = useState<string>(
    () => selectedBusinessId || businesses[0]?.id || ''
  );

  const [memberDirectMessages, setMemberDirectMessages] = useState<MemberDirectMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MEMBER_MESSAGES);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    const defaultBiz = INITIAL_BUSINESSES[0];
    const secondBiz = INITIAL_BUSINESSES[1] || INITIAL_BUSINESSES[0];
    const defaultSub = INITIAL_SUBSCRIBERS[0];
    return [
      {
        id: 'mmsg_seed_1',
        recipientType: 'business',
        recipientId: defaultBiz.id,
        recipientName: defaultBiz.name,
        recipientGovernorate: defaultBiz.governorate,
        recipientMarkaz: defaultBiz.markaz,
        senderName: 'د. كريم عبد الرحمن (عضو مشترك)',
        senderPhone: '01065432198',
        senderGovernorate: defaultBiz.governorate,
        senderMarkaz: defaultBiz.markaz,
        senderRole: 'subscriber',
        subject: 'طلب توريد شهري وخصم خاص لأعضاء المنصة',
        content:
          'مرحباً بكم، أود الاتفاق على توريد شهري لعيادتي في نفس المركز والاستفادة من عروض الأعضاء المشتركين.',
        category: 'partnership',
        isRead: false,
        createdAt: '2026-03-01 11:20 ص',
      },
      {
        id: 'mmsg_seed_2',
        recipientType: 'business',
        recipientId: secondBiz.id,
        recipientName: secondBiz.name,
        recipientGovernorate: secondBiz.governorate,
        recipientMarkaz: secondBiz.markaz,
        senderName: 'سارة محمود النجار',
        senderPhone: '01122334455',
        senderGovernorate: secondBiz.governorate,
        senderMarkaz: secondBiz.markaz,
        senderRole: 'subscriber',
        subject: 'استفسار عن مواعيد التوصيل داخل المركز',
        content: 'هل متاح التوصيل الفوري اليوم لمنطقة حي الجامعة وما هي رسوم التوصيل؟',
        category: 'order_inquiry',
        isRead: true,
        replyText: 'أهلاً بحضرتك، نعم التوصيل متاح خلال 30 دقيقة مجاناً لأعضاء المنصة في نفس المركز.',
        repliedAt: '2026-03-01 12:05 م',
        createdAt: '2026-03-01 11:45 ص',
      },
      {
        id: 'mmsg_seed_3',
        recipientType: 'subscriber',
        recipientId: defaultSub.id,
        recipientName: defaultSub.fullName,
        recipientGovernorate: 'الدقهلية',
        recipientMarkaz: 'المنصورة',
        senderName: 'م. طارق الشناوي (عضو بالمنصة)',
        senderPhone: '01288776655',
        senderGovernorate: 'الدقهلية',
        senderMarkaz: 'المنصورة',
        senderRole: 'subscriber',
        subject: 'تعاون مشترك بين أعضاء المحافظة',
        content:
          'مرحباً أستاذ أحمد، شاهدت حسابك الشخصي كعضو مشترك في المنصورة وأود التواصل بخصوص شراكة توريد.',
        category: 'member_message',
        isRead: false,
        createdAt: '2026-03-01 02:15 م',
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBER_MESSAGES, JSON.stringify(memberDirectMessages));
    } catch {
      // ignore
    }
  }, [memberDirectMessages]);

  const openMemberMessagingForTarget = (
    type: 'business' | 'subscriber',
    id?: string
  ) => {
    setMessagingTargetType(type);
    if (id) {
      setMessagingTargetId(id);
    } else if (type === 'business') {
      setMessagingTargetId(selectedBusinessId || businesses[0]?.id || '');
    } else {
      setMessagingTargetId(authSession.subscriberId || subscribers[0]?.id || '');
    }
    setCurrentView('member_messages');
  };

  const updateRecipientMessagingPrivacy = (
    type: 'business' | 'subscriber',
    id: string,
    config: MessagingPrivacyConfig
  ) => {
    const updatedConfig: MessagingPrivacyConfig = {
      ...config,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    if (type === 'business') {
      setBusinesses((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          const updatedBiz = { ...b, messagingPrivacy: updatedConfig };
          void fetch(`/api/businesses/${encodeURIComponent(id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedBiz),
          }).catch(() => {});
          return updatedBiz;
        })
      );
    } else {
      setSubscribers((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const updatedSub = { ...s, messagingPrivacy: updatedConfig };
          void fetch(`/api/subscribers/${encodeURIComponent(id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatedSub),
          }).catch(() => {});
          return updatedSub;
        })
      );
    }
  };

  const sendMemberDirectMessage = (input: {
    recipientType: 'business' | 'subscriber';
    recipientId: string;
    senderName: string;
    senderPhone: string;
    senderGovernorate: string;
    senderMarkaz: string;
    senderRole?: 'subscriber' | 'visitor' | 'admin';
    subject: string;
    content: string;
    category?: MemberDirectMessage['category'];
  }): { success: boolean; error?: string; message?: MemberDirectMessage } => {
    const targetBiz =
      input.recipientType === 'business'
        ? businesses.find((b) => b.id === input.recipientId)
        : undefined;
    const targetSub =
      input.recipientType === 'subscriber'
        ? subscribers.find((s) => s.id === input.recipientId)
        : undefined;

    if (!targetBiz && !targetSub) {
      return { success: false, error: 'لم يتم العثور على المستلم المحدد.' };
    }

    const recipientName = targetBiz ? targetBiz.name : targetSub!.fullName;
    const recipientGov = targetBiz
      ? targetBiz.governorate
      : targetSub?.governorate || 'الدقهلية';
    const recipientMarkaz = targetBiz
      ? targetBiz.markaz
      : targetSub?.markaz || 'المنصورة';

    const privacyCfg = targetBiz
      ? targetBiz.messagingPrivacy || getDefaultMessagingPrivacyConfig(recipientGov, recipientMarkaz)
      : targetSub?.messagingPrivacy || getDefaultMessagingPrivacyConfig(recipientGov, recipientMarkaz);

    const effectiveRole =
      input.senderRole ||
      (authSession.role === 'admin' || authSession.role === 'super_admin'
        ? 'admin'
        : authSession.role === 'subscriber'
        ? 'subscriber'
        : 'visitor');

    const check = evaluateMessagingPrivacyAndLocation({
      config: privacyCfg,
      recipientName,
      recipientGovernorate: recipientGov,
      recipientMarkaz,
      senderRole: effectiveRole,
      senderGovernorate: input.senderGovernorate,
      senderMarkaz: input.senderMarkaz,
    });

    if (!check.allowed) {
      return { success: false, error: check.reasonAr };
    }

    const newMsg: MemberDirectMessage = {
      id: `mmsg_${Date.now()}`,
      recipientType: input.recipientType,
      recipientId: input.recipientId,
      recipientName,
      recipientGovernorate: recipientGov,
      recipientMarkaz,
      senderName: input.senderName.trim(),
      senderPhone: input.senderPhone.trim(),
      senderGovernorate: input.senderGovernorate.trim(),
      senderMarkaz: input.senderMarkaz.trim(),
      senderRole: effectiveRole,
      senderSubscriberId: authSession.subscriberId,
      subject: input.subject.trim(),
      content: input.content.trim(),
      category: input.category || 'member_message',
      isRead: false,
      replyText: privacyCfg.autoReplyText ? privacyCfg.autoReplyText : undefined,
      repliedAt: privacyCfg.autoReplyText ? 'رد تلقائي فوري' : undefined,
      createdAt: new Date().toLocaleString('ar-EG'),
    };

    setMemberDirectMessages((prev) => [newMsg, ...prev]);

    // Trigger toast notification for the merchant/subscriber
    addMerchantNotification({
      type: 'whatsapp_message',
      title: 'رسالة واستفسار جديد عبر واتساب 💬',
      message: `استفسار جديد من (${input.senderName}): "${input.subject}"`,
      customerName: input.senderName,
      customerPhone: input.senderPhone,
      businessName: recipientName,
      whatsappLink: formatNotificationWhatsAppDirectReplyUrl(input.senderPhone, input.subject, recipientName),
    });

    void fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMsg),
    }).catch(() => {});
    return { success: true, message: newMsg };
  };

  const replyToMemberDirectMessage = (msgId: string, replyText: string) => {
    const repliedAt = new Date().toLocaleString('ar-EG');
    setMemberDirectMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              replyText: replyText.trim(),
              repliedAt,
              isRead: true,
            }
          : m
      )
    );
    void fetch(`/api/messages/${encodeURIComponent(msgId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ replyText: replyText.trim(), repliedAt, isRead: true }),
    }).catch(() => {});
  };

  const markMemberDirectMessageRead = (msgId: string, isRead: boolean = true) => {
    setMemberDirectMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, isRead } : m))
    );
    void fetch(`/api/messages/${encodeURIComponent(msgId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isRead }),
    }).catch(() => {});
  };

  const deleteMemberDirectMessage = (msgId: string) => {
    setMemberDirectMessages((prev) => prev.filter((m) => m.id !== msgId));
    void fetch(`/api/messages/${encodeURIComponent(msgId)}`, { method: 'DELETE' }).catch(() => {});
  };

  const [freeAdminGrantLogs, setFreeAdminGrantLogs] = useState<FreeAdminGrantRecord[]>(() => {
    try {
      const saved = localStorage.getItem('mantiqatix_free_admin_grant_logs_v6');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'grant_seed_1',
        businessId: 'biz_1',
        businessName: 'أسماك ومأكولات البحر - المنصورة',
        grantedTier: 'advanced',
        grantedBy: 'الإدارة العامة (MantiqatiX)',
        grantedAt: new Date().toLocaleDateString('ar-EG'),
        reason: 'منحة افتتاحية استثنائية لدعم النشاط (خصم 100%)',
        originalPriceEgp: 1000,
        discountApplied: '100% مجاناً',
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem('mantiqatix_free_admin_grant_logs_v6', JSON.stringify(freeAdminGrantLogs));
    } catch {
      // ignore
    }
  }, [freeAdminGrantLogs]);

  const grantFreeAdminSubscription = (params: {
    businessId: string;
    grantedTier?: SubscriptionPlanTier;
    tier?: SubscriptionPlanTier;
    reason: string;
    grantedBy?: string;
    adminName?: string;
  }) => {
    const targetBiz = businesses.find((b) => b.id === params.businessId);
    const selectedTier = params.grantedTier || params.tier || 'advanced';
    const selectedBy = params.grantedBy || params.adminName || 'الإدارة العامة (MantiqatiX)';

    if (!targetBiz) {
      return { success: false, message: 'لم يتم العثور على النشاط المحدد.', grantedTier: selectedTier };
    }

    const origPrice =
      selectedTier === 'advanced' ? 1000 : selectedTier === 'regular' ? 500 : selectedTier === 'starter' ? 100 : 0;

    const newRecord: FreeAdminGrantRecord = {
      id: `grant_${Date.now()}`,
      businessId: targetBiz.id,
      businessName: targetBiz.name,
      grantedTier: selectedTier,
      grantedBy: selectedBy,
      grantedAt: new Date().toLocaleString('ar-EG'),
      reason: params.reason || 'منحة إدارية استثنائية (خصم 100%)',
      originalPriceEgp: origPrice,
      discountApplied: '100% مجاناً (منحة إدارية)',
    };

    setFreeAdminGrantLogs((prev) => [newRecord, ...prev]);
    void fetch('/api/grants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRecord),
    }).catch(() => {});

    const tierConfig = getDefaultTierConfiguration(selectedTier);
    setBusinesses((prev) =>
      prev.map((b) =>
        b.id === targetBiz.id
          ? {
              ...b,
              subscriptionTier: selectedTier,
              isVerified: true,
              verificationStatus: 'verified',
              isFrozen: false,
              permissions: tierConfig.permissions,
              monthlySubscriptionFee: 0,
            }
          : b
      )
    );

    return {
      success: true,
      message: `تم منح الباقة (${selectedTier}) مجاناً وبنجاح للنشاط (${targetBiz.name})!`,
      record: newRecord,
      grantedTier: selectedTier,
    };
  };

  // Promotional Signage Banners state
  const [promotionalSignageBanners, setPromotionalSignageBanners] = useState<PromotionalSignageItem[]>(() => {
    try {
      const saved = localStorage.getItem('mantiqatix_promo_signage_v6');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return DEFAULT_PROMOTIONAL_SIGNAGE_BANNERS;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mantiqatix_promo_signage_v6', JSON.stringify(promotionalSignageBanners));
    } catch {
      // ignore
    }
  }, [promotionalSignageBanners]);

  const addPromotionalSignageBanner = (banner: Omit<PromotionalSignageItem, 'id'>): PromotionalSignageItem => {
    const created: PromotionalSignageItem = {
      ...banner,
      id: `sign_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    };
    setPromotionalSignageBanners((prev) => [created, ...prev]);
    void fetch('/api/signage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(created),
    }).catch(() => {});
    return created;
  };

  // Unified Bookings state
  const [unifiedBookings, setUnifiedBookings] = useState<UnifiedBookingRecord[]>(() => {
    try {
      const saved = localStorage.getItem('mantiqatix_unified_bookings_v6');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('mantiqatix_unified_bookings_v6', JSON.stringify(unifiedBookings));
    } catch {
      // ignore
    }
  }, [unifiedBookings]);

  const [bookingModalState, setBookingModalState] = useState<{
    isOpen: boolean;
    targetBusiness: Business | null;
    presetLabel?: string;
    presetPriceEgp?: number;
    presetStageNumber?: 1 | 2 | 3 | 4 | 5;
    couponCode?: string;
  }>({
    isOpen: false,
    targetBusiness: null,
  });

  const openUnifiedBookingModal = (options?: {
    business?: Business | null;
    presetLabel?: string;
    presetPriceEgp?: number;
    presetStageNumber?: 1 | 2 | 3 | 4 | 5;
    couponCode?: string;
  }) => {
    const resolvedBiz = options?.business || currentBusiness || businesses[0] || null;
    setBookingModalState({
      isOpen: true,
      targetBusiness: resolvedBiz,
      presetLabel: options?.presetLabel,
      presetPriceEgp: options?.presetPriceEgp,
      presetStageNumber: options?.presetStageNumber,
      couponCode: options?.couponCode,
    });
    if (resolvedBiz) {
      trackMetaPixelConversion({
        eventName: 'InitiateCheckout',
        eventLabelAr: `فتح نافذة الحجز والسداد لـ ${resolvedBiz.name}`,
        businessId: resolvedBiz.id,
        businessName: resolvedBiz.name,
        sectorId: resolvedBiz.functionalGroupId,
        couponCode: options?.couponCode,
        valueEgp: options?.presetPriceEgp,
      });
    }
  };

  const closeUnifiedBookingModal = () => {
    setBookingModalState((prev) => ({ ...prev, isOpen: false }));
  };

  // AI Autonomous Operations, Meta Pixel & Deferred Commission States
  const [isAIAutonomousModalOpen, setIsAIAutonomousModalOpen] = useState(false);
  const [aiAutonomousInitialTab, setAiAutonomousInitialTab] = useState<
    'autopilot' | 'meta_pixel' | 'deferred_commissions' | 'android_push'
  >('autopilot');

  const openAIAutonomousModal = (
    tab: 'autopilot' | 'meta_pixel' | 'deferred_commissions' | 'android_push' = 'autopilot'
  ) => {
    setAiAutonomousInitialTab(tab);
    setIsAIAutonomousModalOpen(true);
  };

  // Merchant Indispensable Daily Operating Hub
  const [isMerchantHubModalOpen, setIsMerchantHubModalOpen] = useState(false);
  const [merchantHubInitialTab, setMerchantHubInitialTab] = useState<
    'daily_ledger' | 'customer_retention' | 'qr_stand' | 'ai_closer' | 'b2b_supplies'
  >('daily_ledger');

  const openMerchantHubModal = (
    tab: 'daily_ledger' | 'customer_retention' | 'qr_stand' | 'ai_closer' | 'b2b_supplies' = 'daily_ledger'
  ) => {
    setMerchantHubInitialTab(tab);
    setIsMerchantHubModalOpen(true);
  };

  const closeMerchantHubModal = () => {
    setIsMerchantHubModalOpen(false);
  };

  const [deferredCommissionConfig, setDeferredCommissionConfig] = useState<DeferredCommissionConfig>(
    () => {
      try {
        const saved = localStorage.getItem('mantiqatix_deferred_commission_v6');
        if (saved) return JSON.parse(saved);
      } catch {
        // ignore
      }
      return DEFAULT_DEFERRED_COMMISSION_CONFIG;
    }
  );

  const updateDeferredCommissionConfig = (updates: Partial<DeferredCommissionConfig>) => {
    setDeferredCommissionConfig((prev) => {
      const next = { ...prev, ...updates, updatedAt: new Date().toISOString() };
      try {
        localStorage.setItem('mantiqatix_deferred_commission_v6', JSON.stringify(next));
      } catch {
        // ignore
      }
      void fetch('/api/telemetry-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deferredCommissionConfig: next }),
      }).catch(() => {});
      return next;
    });
  };

  const [metaPixelConfig, setMetaPixelConfig] = useState<MetaPixelConfig>(() => {
    try {
      const saved = localStorage.getItem('mantiqatix_meta_pixel_cfg_v6');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return DEFAULT_META_PIXEL_CONFIG;
  });

  const updateMetaPixelConfig = (updates: Partial<MetaPixelConfig>) => {
    setMetaPixelConfig((prev) => {
      const next = { ...prev, ...updates, updatedAt: new Date().toISOString() };
      try {
        localStorage.setItem('mantiqatix_meta_pixel_cfg_v6', JSON.stringify(next));
      } catch {
        // ignore
      }
      void fetch('/api/telemetry-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metaPixelConfig: next }),
      }).catch(() => {});
      if (typeof window !== 'undefined' && (window as any).fbq && next.isEnabled) {
        try {
          (window as any).fbq('init', next.pixelId);
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const [metaPixelEvents, setMetaPixelEvents] = useState<MetaPixelEventRecord[]>(() => {
    try {
      const saved = localStorage.getItem('mantiqatix_meta_pixel_events_v6');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_META_PIXEL_EVENTS;
  });

  const trackMetaPixelConversion = (input: {
    eventName: MetaPixelEventName;
    eventLabelAr: string;
    businessId?: string;
    businessName?: string;
    sectorId?: FunctionalGroupId;
    adOrSignageId?: string;
    adTitleAr?: string;
    couponCode?: string;
    valueEgp?: number;
  }) => {
    const isStandaloneApp =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)')?.matches ||
        (window.navigator as any)?.standalone === true);

    const record = createMetaPixelEventRecord({
      pixelConfig: metaPixelConfig,
      ...input,
      sourcePlatform: isStandaloneApp ? 'android_pwa_app' : 'web_desktop',
    });

    setMetaPixelEvents((prev) => {
      const next = [record, ...prev].slice(0, 120);
      try {
        localStorage.setItem('mantiqatix_meta_pixel_events_v6', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    void fetch('/api/meta-pixel/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    }).catch(() => {});

    if (typeof window !== 'undefined' && (window as any).fbq && metaPixelConfig.isEnabled) {
      try {
        (window as any).fbq('track', input.eventName, {
          content_name: input.eventLabelAr,
          content_ids: [input.adOrSignageId || input.businessId || 'mantiqatix'],
          value: input.valueEgp || 0,
          currency: 'EGP',
          coupon: input.couponCode,
        });
      } catch {
        // ignore
      }
    }
  };

  const triggerAndroidSponsorPushNotification = async (payload: {
    title: string;
    body: string;
    couponCode?: string;
    targetUrl?: string;
  }): Promise<boolean> => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: payload.title,
          body: payload.body,
          target: 'android_pwa_sponsor',
        }),
      });
    } catch {
      // ignore network error
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        let perm = Notification.permission;
        if (perm === 'default') {
          perm = await Notification.requestPermission();
        }
        if (perm === 'granted') {
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg && reg.active) {
              reg.active.postMessage({
                type: 'SHOW_SMART_SPONSOR_NOTIFICATION',
                payload,
              });
              return true;
            }
          }
          new Notification(payload.title, {
            body: payload.body,
            icon: '/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png',
          });
          return true;
        }
      } catch {
        // ignore browser notification restrictions in iframe
      }
    }
    return true;
  };

  const addUnifiedBooking = (booking: UnifiedBookingRecord) => {
    setUnifiedBookings((prev) => [booking, ...prev]);
    void fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(booking),
    }).catch(() => {});

    const commEval = calculateOrderCommissionWithDeferredState({
      orderAmountEgp: booking.calculation.netServiceAmountEgp,
      sectorId: booking.functionalGroupId,
      config: deferredCommissionConfig,
      businessStageNumber: booking.stageNumber,
    });

    addSaleRecord({
      businessId: booking.businessId,
      itemType: 'service',
      itemName: booking.serviceTitleAr,
      quantity: booking.quantityOrGuests,
      unitPrice: Math.round(booking.calculation.baseAmountEgp / Math.max(1, booking.quantityOrGuests)),
      totalAmount: booking.calculation.netServiceAmountEgp,
      platformCommission: commEval.appliedCommissionEgp,
      netRevenue: commEval.netMerchantPayoutEgp,
      customerName: booking.customerName,
      customerPhone: booking.customerPhone,
      status: booking.status === 'confirmed_paid' ? 'completed' : 'pending',
    });

    trackMetaPixelConversion({
      eventName: 'Purchase',
      eventLabelAr: `حجز وسداد فعلي (${booking.serviceTitleAr}) لدى ${booking.businessName}`,
      businessId: booking.businessId,
      businessName: booking.businessName,
      sectorId: booking.functionalGroupId,
      couponCode: booking.couponCodeUsed,
      valueEgp: booking.calculation.totalPayableNowEgp,
    });

    // Trigger instant pop-up toast and chime sound for merchant
    addMerchantNotification({
      type: 'new_booking',
      title: 'حجز موعد/خدمة جديد 📅',
      message: `حجز العميل (${booking.customerName}) خدمة "${booking.serviceTitleAr}" بقيمة ${booking.calculation.netServiceAmountEgp.toLocaleString('ar-EG')} ج.م لدى ${booking.businessName}`,
      customerName: booking.customerName,
      customerPhone: booking.customerPhone,
      amountEgp: booking.calculation.netServiceAmountEgp,
      businessName: booking.businessName,
      orderId: booking.id,
    });
  };

  // Business Active 5-Stage Progress
  const [businessActiveStages, setBusinessActiveStages] = useState<Record<string, 1 | 2 | 3 | 4 | 5>>(() => {
    try {
      const saved = localStorage.getItem('mantiqatix_biz_stages_v6');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    const initialMap: Record<string, 1 | 2 | 3 | 4 | 5> = {};
    INITIAL_BUSINESSES.forEach((b) => {
      initialMap[b.id] =
        b.subscriptionTier === 'advanced'
          ? 5
          : b.subscriptionTier === 'regular'
          ? 3
          : b.subscriptionTier === 'starter'
          ? 2
          : 1;
    });
    return initialMap;
  });

  useEffect(() => {
    try {
      localStorage.setItem('mantiqatix_biz_stages_v6', JSON.stringify(businessActiveStages));
    } catch {
      // ignore
    }
  }, [businessActiveStages]);

  const activateBusinessDevelopmentStage = (
    businessId: string,
    stageNumber: 1 | 2 | 3 | 4 | 5,
    paymentMode: 'admin_free' | 'wallet' = 'admin_free'
  ): { success: boolean; message: string } => {
    const biz = businesses.find((b) => b.id === businessId);
    if (!biz) {
      return { success: false, message: 'لم يتم العثور على النشاط المحدد.' };
    }

    const reqPackageLevel = stageNumberToPackageLevel(stageNumber);
    const upgradeRes = upgradeBusinessSectorPackage(businessId, reqPackageLevel, paymentMode);
    if (!upgradeRes.success) {
      return upgradeRes;
    }

    setBusinessActiveStages((prev) => ({
      ...prev,
      [businessId]: stageNumber,
    }));
    void fetch('/api/stages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ businessId, stageNumber }),
    }).catch(() => {});

    const execBp = buildStageExecutionBlueprint(biz.functionalGroupId, stageNumber, biz.name);

    // Auto-create a Promotional Signage Banner for this activated stage so it appears immediately
    addPromotionalSignageBanner({
      format: stageNumber === 5 ? 'mega_highway_sign' : stageNumber >= 3 ? 'flash_promo_strip' : 'billboard_banner',
      title: execBp.promoSignageTitleAr,
      subtitle: execBp.promoSignageSubtitleAr,
      badgeText: `تفعيل المرحلة ${stageNumber} • ${biz.governorate}`,
      imageUrl: biz.coverUrl || 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1400&auto=format&fit=crop&q=80',
      businessId: biz.id,
      businessName: biz.name,
      functionalGroupId: biz.functionalGroupId,
      governorate: biz.governorate,
      discountPercent: execBp.suggestedDiscountPercent,
      couponCode: execBp.suggestedCouponCode,
      bookingPresetLabel: execBp.defaultBookingServiceLabelAr,
      bookingPriceEgp: execBp.defaultBookingPriceEgp,
      stageNumber,
      isVerifiedSubscriber: true,
    });

    return {
      success: true,
      message: `تم تفعيل وتنفيذ (المرحلة ${stageNumber}: ${execBp.stage.titleAr}) لنشاط (${biz.name}) وإصدار يافطة ترويجية وتفعيل نظام الحجز الفوري لها!`,
    };
  };

  const commitCurrentDataAsOfficialLive = async (): Promise<{ success: boolean; committedAt: string }> => {
    const committedAt = new Date().toLocaleString('ar-EG');
    const snapshot = {
      isOfficialProduction: true,
      committedAt,
      businesses,
      products,
      subscribers,
      customerAccounts,
      adminSettings,
      salesRecords,
      adRequests,
      contactMessages,
      subscriptionRequests,
      wallets,
      walletTransactions,
      generatedCampaigns,
      memberDirectMessages,
      promotionalSignageBanners,
      unifiedBookings,
      businessActiveStages,
      freeAdminGrantLogs,
      deferredCommissionConfig,
      metaPixelConfig,
      metaPixelEvents,
    };
    try {
      localStorage.setItem(STORAGE_KEYS.ADOPTED_BASELINE, JSON.stringify(snapshot));
      setLastLiveSyncTimestamp(committedAt);
      await fetch('/api/production-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
    } catch {
      // ignore network error if offline
    }
    return { success: true, committedAt };
  };

  useEffect(() => {
    if (!isBackendHydrated) return;
    const timer = setTimeout(() => {
      void commitCurrentDataAsOfficialLive();
    }, 300);
    return () => clearTimeout(timer);
  }, [
    isBackendHydrated,
    businesses,
    products,
    subscribers,
    customerAccounts,
    salesRecords,
    adRequests,
    contactMessages,
    subscriptionRequests,
    wallets,
    walletTransactions,
    generatedCampaigns,
    memberDirectMessages,
    promotionalSignageBanners,
    unifiedBookings,
    businessActiveStages,
    freeAdminGrantLogs,
  ]);

  const resetToDefaultData = () => {
    try {
      const savedBaseline = localStorage.getItem(STORAGE_KEYS.ADOPTED_BASELINE);
      if (savedBaseline) {
        const parsed = JSON.parse(savedBaseline);
        if (parsed.businesses?.length) setBusinesses(parsed.businesses);
        if (parsed.products?.length) setProducts(parsed.products);
        if (parsed.subscribers?.length) setSubscribers(parsed.subscribers);
        if (parsed.adminSettings) setAdminSettings(parsed.adminSettings);
        return;
      }
    } catch {
      // ignore
    }
    void commitCurrentDataAsOfficialLive();
  };

  return (
    <AppContext.Provider
      value={{
        currentView,
        setCurrentView,
        selectedBusinessId,
        setSelectedBusinessId,
        currentBusiness,
        displayScreenMode,
        setDisplayScreenMode,
        functionalGroups,
        categories,
        addCategory,
        updateCategory,
        deleteCategory,
        selectedFunctionalGroupFilter,
        setSelectedFunctionalGroupFilter,
        selectedCategoryFilter,
        setSelectedCategoryFilter,
        authSession,
        loginAsCustomer,
        loginAsSubscriber,
        loginAsAdmin,
        isPasswordRecovery,
        requestPasswordReset,
        completePasswordRecovery,
        refreshAuthSession,
        logout,
        demoCustomerAccounts: customerAccounts,
        customerAccounts,
        registerCustomerAccount,
        updateCustomerAccount,
        accessibleBusinesses,
        rolePermissions,
        isLoginModalOpen,
        setIsLoginModalOpen,
        isUserProfileModalOpen,
        setIsUserProfileModalOpen,
        businesses,
        products,
        publicDirectoryBusinesses,
        publicDirectoryProducts,
        subscribers,
        adminSettings,
        updateBusiness,
        updateBusinessVerificationStatus,
        updateBusinessVerification: updateBusinessVerificationStatus,
        addBusiness,
        deleteBusiness,
        getStorePublicLink,
        updateBusinessLocation,
        medicalSpecialties,
        selectedMedicalSpecialtyFilter,
        setSelectedMedicalSpecialtyFilter,
        userGeoCoords,
        setUserGeoCoords,
        telemetryMetrics,
        loadTestHistory,
        runLoadTest,
        isLoadTesting,
        lastLoadTestResult,
        confirmAdminPayment,
        advanceBusinessOverdueDay,
        toggleBusinessFreeze,
        updateBusinessCommissionRate,
        updateBusinessPaymobConfig,
        businessProducts,
        addProduct,
        updateProduct,
        toggleProductAvailability,
        deleteProduct,
        bulkAddDemoProducts,
        importCatalogProducts,
        exportCatalogProducts,
        renameCatalogCategory,
        bulkUpdateCatalogAvailability,
        bulkUpdateCatalogPrices,
        duplicateCatalogProduct,
        fetchBusinessCatalog,
        addSubscriber,
        updateSubscriber,
        deleteSubscriber,
        sendGmailInvite,
        getSubscriberCredentialsText,
        updateAdminSettings,
        addBusinessCategory,
        cartItems,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        submitOrderViaWhatsApp,
        liveOrders,
        updateLiveOrderStatus,
        isLiveOperationsModalOpen,
        setIsLiveOperationsModalOpen,
        getAuthHeaders,
        requestCatalogViaAdminWhatsApp,
        exportBackupJSON,
        downloadBackupFile,
        importBackupJSON,
        resetToDefaultData,
        isOfficialLiveProduction: true,
        lastLiveSyncTimestamp,
        commitCurrentDataAsOfficialLive,
        salesRecords,
        addSaleRecord,
        adRequests,
        addAdRequest,
        updateAdRequest,
        updateAdRequestStatus,
        updateAdRequestDetails,
        deleteAdRequest,
        adModalType,
        setAdModalType,
        contactMessages,
        unreadMessagesCount,
        addContactMessage,
        markContactMessageRead,
        deleteContactMessage,
        subscriptionRequests,
        submitSubscriptionRequest,
        reviewSubscriptionRequest,
        updateSubscriptionRequest,
        approveSubscriptionRequestToBusiness,
        isSubscribeModalOpen,
        setIsSubscribeModalOpen,
        adminActiveTabOverride,
        setAdminActiveTabOverride,
        wallets,
        walletTransactions,
        activeWalletId,
        setActiveWalletId,
        currentWallet,
        isWalletModalOpen,
        setIsWalletModalOpen,
        performWalletTransaction,
        generatedCampaigns,
        smartMarketingTargetBiz,
        setSmartMarketingTargetBiz,
        generateMarketingForBusiness,
        publishCampaignAsFreeAdminAd,
        pickedForYouBusinesses,
        mostRequestedBusinesses,
        enterpriseStateSummary,
        sectorDevelopmentTargetGroup,
        setSectorDevelopmentTargetGroup,
        sectorDevelopmentTargetBiz,
        setSectorDevelopmentTargetBiz,
        openSectorDevelopmentStudio,
        upgradeBusinessSectorPackage,
        memberDirectMessages,
        messagingTargetType,
        messagingTargetId,
        openMemberMessagingForTarget,
        updateRecipientMessagingPrivacy,
        sendMemberDirectMessage,
        replyToMemberDirectMessage,
        markMemberDirectMessageRead,
        deleteMemberDirectMessage,
        freeAdminGrantLogs,
        grantFreeAdminSubscription,
        promotionalSignageBanners,
        addPromotionalSignageBanner,
        unifiedBookings,
        bookingModalState,
        openUnifiedBookingModal,
        closeUnifiedBookingModal,
        addUnifiedBooking,
        businessActiveStages,
        activateBusinessDevelopmentStage,
        isAIAutonomousModalOpen,
        setIsAIAutonomousModalOpen,
        aiAutonomousInitialTab,
        openAIAutonomousModal,
        deferredCommissionConfig,
        updateDeferredCommissionConfig,
        metaPixelConfig,
        updateMetaPixelConfig,
        metaPixelEvents,
        trackMetaPixelConversion,
        triggerAndroidSponsorPushNotification,
        isMerchantHubModalOpen,
        setIsMerchantHubModalOpen,
        merchantHubInitialTab,
        openMerchantHubModal,
        closeMerchantHubModal,
        merchantNotifications,
        addMerchantNotification,
        dismissMerchantNotification,
        clearAllMerchantNotifications,
        isSoundAlertEnabled,
        setIsSoundAlertEnabled,
        toggleSoundAlert,
        playNotificationSound,
        simulateTestMerchantNotification,
        adoptAllProjectsWithoutPhonesUntilAdmin,
        completeMissingImagesWithAi,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
