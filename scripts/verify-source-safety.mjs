import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

const expectedProjectRef = 'moyhiluyhjsujhwlyeuu';
const wrongProjectRef = 'moyhiluyhjsujhwlyweuu';

for (const file of ['src/lib/supabaseClient.ts', '.env.example']) {
  const source = read(file);
  assert.ok(source.includes(expectedProjectRef), `${file} must reference the verified Supabase project`);
  assert.ok(!source.includes(wrongProjectRef), `${file} contains the obsolete Supabase project reference`);
}
const serverForRefCheck = read('server.ts');
assert.ok(!serverForRefCheck.includes(wrongProjectRef),
  'server.ts must not contain the obsolete Supabase project reference');

const sharedClient = read('src/lib/supabaseClient.ts');
assert.ok(!sharedClient.includes('SUPABASE_SERVICE_ROLE_KEY'),
  'A browser-importable shared client must never read a service-role key');
assert.ok(sharedClient.includes('VITE_SUPABASE_ANON_KEY'),
  'The shared client must use the public anon/publishable key');

const server = read('server.ts');
assert.ok(server.includes("if (process.env.NODE_ENV === 'production')"),
  'Production startup must validate server-side secrets');
assert.ok(server.includes('process.env.SESSION_JWT_SECRET.length < 64'),
  'Production sessions require a strong server-side signing secret');
assert.ok(!server.includes("req.headers['x-forwarded-for']"),
  'Rate limiting must not trust caller-supplied X-Forwarded-For without an explicit trusted-proxy configuration');
assert.ok(server.includes('process.env.BACKUP_ENCRYPTION_SALT.length < 64'),
  'Production backups require a strong encryption salt');
const productionGuardStart = server.indexOf("if (process.env.NODE_ENV === 'production')");
const productionGuardEnd = server.indexOf('function buildDefaultProductionDb', productionGuardStart);
const productionGuard = server.slice(productionGuardStart, productionGuardEnd);
assert.ok(productionGuard.includes('R7_LOCAL_JSON_RUNTIME_NOT_APPROVED') &&
  productionGuard.includes('throw new Error'),
  'The legacy R7 JSON-backed server must refuse Production startup until migration and API authorization review are complete');

for (const [route, errorCode] of [
  ['/api/supabase/sync', 'LEGACY_SYNC_DISABLED'],
  ['/api/supabase/pull', 'LEGACY_PULL_DISABLED'],
]) {
  const routeIndex = server.indexOf(`app.post('${route}'`);
  assert.notEqual(routeIndex, -1, `Missing explicit legacy route disposition: ${route}`);
  const routeBlock = server.slice(routeIndex, server.indexOf('});', routeIndex) + 3);
  assert.ok(routeBlock.includes('status(410)'), `${route} must remain disabled until migration`);
  assert.ok(routeBlock.includes(errorCode), `${route} must return an explicit disabled reason`);
}

const catalogSyncIndex = server.indexOf('function syncCatalogProductsToSupabase(');
assert.notEqual(catalogSyncIndex, -1, 'Expected legacy catalog sync wrapper');
const catalogSyncBlock = server.slice(catalogSyncIndex, server.indexOf('\n  }', catalogSyncIndex));
assert.ok(catalogSyncBlock.includes('return;'),
  'Legacy local JSON catalog sync must remain disabled');
assert.ok(!catalogSyncBlock.includes('createClient('),
  'Legacy local JSON catalog sync must not instantiate a privileged Supabase client');


const seedData = read('src/data/seedData.ts');
const secretFieldLines = seedData.split('\n').filter((line) => {
  const normalized = line.trim().replace(/[,;]$/, '');
  return ['merchantApiKey:', 'adminPassword:', 'aiStudioApiKey:', 'password:', 'direct_password:'].some((field) =>
    normalized.includes(field) && !normalized.endsWith("''") && !normalized.endsWith('""')
  );
});
assert.equal(secretFieldLines.length, 0,
  'Seed data must not contain literal passwords, API keys, or admin secrets');

const rules = read('src/utils/rules.ts');
assert.ok(rules.includes('if (passwordInput && found.password && found.password === passwordInput)'),
  'Empty demo customer passwords must never authenticate');

const appContext = read('src/context/AppContext.tsx');
assert.ok(appContext.includes("useState<AuthSession>({ role: 'guest' })"),
  'Client auth must initialize as guest');
assert.ok(appContext.includes('localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION)'),
  'Legacy client-selected roles must be cleared');
assert.ok(!appContext.includes('localStorage.getItem(STORAGE_KEYS.AUTH_SESSION)') &&
  !appContext.includes('localStorage.setItem(STORAGE_KEYS.AUTH_SESSION'),
  'Client-selected roles must not be restored or persisted');

const loginUi = read('src/components/auth/LoginModal.tsx');
for (const value of ['karim_customer', 'customer123', 'ahmed_horizon', 'horizon123', "loginAsAdmin('admin')"]) {
  assert.ok(!loginUi.includes(value), `Login UI must not contain demo credential ${value}`);
}
assert.ok(!loginUi.includes('أدخل بريد Google GMAIL الخاص بك للتسجيل الفوري'),
  'Google sign-in must not be simulated from an email prompt');
assert.ok(loginUi.includes('تسجيل الدخول والتسجيل متوقفان مؤقتًا'),
  'Local registration must stay closed until Supabase Auth is integrated');

assert.ok(loginUi.includes('تسجيل دخول صاحب النشاط غير متاح') &&
  loginUi.includes('التحقق المستقل من سجل مسؤولي المنصة') &&
  !loginUi.includes('الافتراضية للتجربة: admin') &&
  !loginUi.includes('placeholder="admin"') &&
  !loginUi.includes('دخول فوري كأدمن المنصة'),
  'Merchant and platform-admin UI must clearly remain closed without demo credentials');


const adminLogin = appContext.slice(
  appContext.indexOf('const loginAsAdmin = async'),
  appContext.indexOf('const requestPasswordReset', appContext.indexOf('const loginAsAdmin = async'))
);
assert.ok(adminLogin.includes('دخول إدارة المنصة غير متاح عبر كلمة مرور محلية') &&
  !adminLogin.includes('/api/auth/login') &&
  !adminLogin.includes("setAuthSession({ role: 'admin'"),
  'Admin role must remain closed until independent platform-admin verification is connected');

const customerLogin = appContext.slice(
  appContext.indexOf('const loginAsCustomer ='),
  appContext.indexOf('const loginAsSubscriber =')
);
assert.ok(customerLogin.includes('supabase.auth.signInWithPassword') &&
  customerLogin.includes(".from('user_memberships')") &&
  customerLogin.includes('findActiveCustomerMembership') &&
  customerLogin.includes("role: 'customer'"),
  'Customer login must require Supabase Auth and the caller-owned active customer membership');

const demoOrderStart = appContext.indexOf('if (currentBusiness.isPublicReadOnly)');
const demoOrderEnd = appContext.indexOf('const updateLiveOrderStatus', demoOrderStart);
assert.notEqual(demoOrderStart, -1, 'Public read-only storefront must have a dedicated order path');
assert.notEqual(demoOrderEnd, -1, 'DEMO order path must return before legacy order creation');
const demoOrderPath = appContext.slice(demoOrderStart, demoOrderEnd);
assert.ok(demoOrderPath.includes("supabase.functions.invoke('demo-order-create'") &&
  demoOrderPath.includes('buildDemoOrderRequest') &&
  demoOrderPath.includes('parseDemoOrderConfirmation') &&
  demoOrderPath.includes("authSession.role !== 'customer'") &&
  !demoOrderPath.includes('addSaleRecord') &&
  !demoOrderPath.includes('setWallets') &&
  !demoOrderPath.includes("fetch('/api/orders'"),
  'Public DEMO order submission must require customer auth and use only the server-priced Edge Function');

const directoryView = read('src/components/DirectoryView.tsx');
const directoryProjection = directoryView.slice(
  directoryView.indexOf('const businesses = React.useMemo'),
  directoryView.indexOf('const [searchQuery', directoryView.indexOf('const businesses = React.useMemo'))
);
assert.ok(directoryProjection.includes('if (!isDemoSupabaseRuntime)') &&
  directoryProjection.includes('publicDirectoryBusinesses') &&
  directoryProjection.includes('publicDirectoryProducts'),
  'DEMO directory and catalog must not fall back to local seed collections');

const currentBusinessBlock = appContext.slice(
  appContext.indexOf('const currentBusiness ='),
  appContext.indexOf('const accessibleBusinesses', appContext.indexOf('const currentBusiness ='))
);
const demoResolutionStart = currentBusinessBlock.indexOf('if (isDemoSupabaseRuntime)');
const demoResolutionEnd = currentBusinessBlock.indexOf('    }\n    return publicDirectoryBusinesses.find', demoResolutionStart);
const demoResolutionBlock = demoResolutionEnd > demoResolutionStart
  ? currentBusinessBlock.slice(demoResolutionStart, demoResolutionEnd)
  : '';
assert.ok(demoResolutionBlock.includes('publicDirectoryBusinesses[0]') &&
  !demoResolutionBlock.includes('businesses.find') &&
  !demoResolutionBlock.includes('businesses[0]'),
  'DEMO current-business resolution must never fall back to local business records');

const liveOperations = read('src/components/common/LiveOperationsAndOrdersModal.tsx');
assert.ok(!liveOperations.includes('handleInstantLiveOrderTest') &&
  !liveOperations.includes('submitOrderViaWhatsApp') &&
  liveOperations.includes('quick-order-not-available-panel') &&
  liveOperations.includes('إنشاء الطلبات المحلية'),
  'Live Operations must not create local quick orders or report a successful local order test');

const cartDrawer = read('src/components/cart/CartDrawer.tsx');
assert.ok(cartDrawer.includes('isPublicReadOnly') &&
  cartDrawer.includes('!currentBusiness?.isPublicReadOnly') &&
  cartDrawer.includes('await submitOrderViaWhatsApp') &&
  cartDrawer.includes('clientIdempotencyKey') &&
  cartDrawer.includes('disabled={isSubmittingOrder}') &&
  cartDrawer.includes('disabled={isSubmittingOrder}\n                            onClick={() => updateCartQuantity(product.id, quantity - 1)}') &&
  cartDrawer.includes('disabled={isSubmittingOrder}\n                            onClick={() => updateCartQuantity(product.id, quantity + 1)}') &&
  cartDrawer.includes('disabled={isSubmittingOrder}\n                        onClick={() => removeFromCart(product.id)}'),
  'Public DEMO checkout must be async, idempotent, locked during submission, and must not enable Paymob');

const demoOrderCreate = read('supabase/functions/demo-order-create/index.ts');
const demoOrderGuard = read('supabase/functions/demo-order-create/guards.ts');
assert.ok(demoOrderCreate.includes('hasExactlyOneActiveDemoCustomerMembership') &&
  demoOrderCreate.includes('isPubliclyOrderableDemoItem') &&
  demoOrderCreate.includes('catalog_public_enabled !== true') &&
  demoOrderGuard.includes('row.business_id == null') &&
  demoOrderGuard.includes('row.branch_id == null'),
  'DEMO order creation must require one unscoped active CUSTOMER membership and explicit public catalog/item consent');

const demoPublicCatalog = read('supabase/functions/demo-public-catalog/index.ts');
const demoPublicCatalogGuard = read('supabase/functions/demo-public-catalog/guards.ts');
assert.ok(demoPublicCatalog.includes('isPublicDemoPurchaseItem') &&
  demoPublicCatalog.includes('findCurrentPublicDemoPrice') &&
  demoPublicCatalogGuard.includes('publicMetadata.is_available === true') &&
  demoPublicCatalogGuard.includes('publicMetadata.show_price === true'),
  'Public DEMO purchase catalog must return only explicitly available and price-visible items with a current price');

const subscriberLogin = appContext.slice(
  appContext.indexOf('const loginAsSubscriber ='),
  appContext.indexOf('const loginAsAdmin = async')
);
assert.ok(subscriberLogin.includes('دخول صاحب النشاط متوقف مؤقتًا') &&
  !subscriberLogin.includes("setAuthSession({ role: 'subscriber'"),
  'Subscriber access must remain closed until backend-owned business data and writes are ready');

assert.ok(appContext.includes('supabase.auth.resetPasswordForEmail') &&
  appContext.includes('supabase.auth.updateUser({ password })') &&
  appContext.includes('supabase.auth.refreshSession'),
  'Recovery and refresh controls must use actual Supabase Auth operations');

const serverGuardStart = server.indexOf('const legacyRouteLocks');
const serverGuardEnd = server.indexOf('app.use((req, res, next)', serverGuardStart);
assert.notEqual(serverGuardStart, -1, 'Legacy API route denylist must exist');
const routeDenylist = server.slice(serverGuardStart, serverGuardEnd);
assert.ok((routeDenylist.match(/pattern:/g) || []).length >= 50,
  'Expected a broad denylist for unscoped legacy APIs');
const notificationRoutePatterns = [
  'pattern: /^\\/api\\/notifications$/',
];
for (const pattern of notificationRoutePatterns) {
  assert.ok(routeDenylist.includes(pattern), 'Missing notification route lock pattern: ' + pattern);
}

const mantyGoRoutePatterns = [
  'pattern: /^\\/api\\/mantygo\\/requests\\/[^/]+\\/bids$/',
  'pattern: /^\\/api\\/mantygo\\/requests\\/[^/]+\\/bids\\/[^/]+\\/counter$/',
  'pattern: /^\\/api\\/mantygo\\/requests\\/[^/]+\\/bids\\/[^/]+\\/respond$/',
  'pattern: /^\\/api\\/mantygo\\/requests\\/[^/]+\\/bids\\/[^/]+\\/accept$/',
  'pattern: /^\\/api\\/mantygo\\/requests\\/[^/]+\\/messages$/',
  'pattern: /^\\/api\\/mantygo\\/requests\\/[^/]+\\/status$/',
  'pattern: /^\\/api\\/mantygo\\/requests\\/[^/]+\\/review$/',
  'pattern: /^\\/api\\/mantygo\\/channels$/',
];
for (const pattern of mantyGoRoutePatterns) {
  assert.ok(routeDenylist.includes(pattern), 'Missing MantyGo route lock pattern: ' + pattern);
}

for (const errorCode of [
  'LEGACY_ORDER_DATA_DISABLED',
  'LEGACY_ORDER_MUTATION_DISABLED',
  'LEGACY_PAYMENT_INTENTION_DISABLED',
  'LEGACY_BILLING_MUTATION_DISABLED',
  'LEGACY_CUSTOMER_DATA_DISABLED',
  'LEGACY_PRIVATE_MESSAGES_DISABLED',
  'LEGACY_WHATSAPP_DISPATCH_DISABLED',
  'LEGACY_UPLOADS_DISABLED',
  'LEGACY_AI_AUTOPILOT_DISABLED',
  'LEGACY_ADMIN_SETTINGS_DISABLED',
  'LEGACY_BUSINESS_DELETE_DISABLED',
  'LEGACY_NOTIFICATIONS_DISABLED',
  'LEGACY_MANTYGO_PROVIDER_BIDS_DISABLED',
  'LEGACY_MANTYGO_COUNTER_DISABLED',
  'LEGACY_MANTYGO_BID_RESPONSE_DISABLED',
  'LEGACY_MANTYGO_ACCEPT_DISABLED',
  'LEGACY_MANTYGO_MESSAGES_DISABLED',
  'LEGACY_MANTYGO_STATUS_DISABLED',
  'LEGACY_MANTYGO_REVIEW_DISABLED',
  'LEGACY_MANTYGO_CHANNELS_DISABLED',
  'LEGACY_BOOKING_INTAKE_DISABLED',
]) {
  assert.ok(routeDenylist.includes(errorCode), `Missing legacy API lock: ${errorCode}`);
}
for (const errorCode of [
  'LEGACY_FULL_STATE_DISABLED',
  'LEGACY_FULL_STATE_COMMIT_DISABLED',
  'LEGACY_ROLE_TOKEN_MINT_DISABLED',
  'LEGACY_REGISTRATION_DISABLED',
  'LEGACY_EMAIL_VERIFICATION_DISABLED',
  'LEGACY_PASSWORD_RECOVERY_DISABLED',
  'LEGACY_WALLET_API_DISABLED',
  'LEGACY_FINANCIAL_MUTATION_DISABLED',
  'LEGACY_LOCAL_JSON_ROLLBACK_DISABLED',
]) {
  assert.ok(server.includes(errorCode), `Missing explicit P0 legacy route disposition: ${errorCode}`);
}
const contactIntakeStart = server.indexOf("app.post('/api/contact'");
const contactIntakeEnd = server.indexOf("\n  app.put('/api/contact/:id'", contactIntakeStart);
const contactIntakeRoute = server.slice(contactIntakeStart, contactIntakeEnd);
assert.ok(contactIntakeRoute.includes('INVALID_CONTACT_INTAKE') &&
  contactIntakeRoute.includes('senderRole: \'visitor\'') &&
  contactIntakeRoute.includes('cleanText(payload.content, 5000)') &&
  !contactIntakeRoute.includes('...req.body'),
  'Public contact intake must validate and allowlist fields, force unverified identity to visitor, and bound stored content');

const adIntakeStart = server.indexOf("app.post('/api/ads'");
const adIntakeEnd = server.indexOf("\n  app.put('/api/ads/:id'", adIntakeStart);
const adIntakeRoute = server.slice(adIntakeStart, adIntakeEnd);
assert.ok(adIntakeRoute.includes('INVALID_AD_INTAKE') &&
  adIntakeRoute.includes("status: 'pending'") &&
  adIntakeRoute.includes('durationDays > 365'),
  'Public ad intake must validate bounded fields and enforce server-owned pending status');
assert.ok(!adIntakeRoute.includes('...req.body'),
  'Public ad intake must never persist the caller-supplied object wholesale');

assert.ok(server.includes("process.env.ENABLE_LEGACY_DEMO_AUTH !== 'true'"),
  'Legacy demo login must be opt-in only for non-production preview');
assert.ok(server.includes('process.env.MANTIQATIX_PREVIEW_ADMIN_PASSWORD ||'),
  'Preview admin password must come from an environment variable');
assert.ok(!server.includes("trimmedPass !== 'admin'") && !server.includes("trimmedPass !== '01010171770'"),
  'Hard-coded admin password bypasses must be removed');


const productionContext = appContext.slice(
  appContext.indexOf('const commitCurrentDataAsOfficialLive = async'),
  appContext.indexOf('const resetToDefaultData =')
);
assert.ok(!appContext.includes('/api/production-state') &&
  !appContext.includes('STORAGE_KEYS.ADOPTED_BASELINE') &&
  !appContext.includes('isBackendHydrated'),
  'Frontend must not hydrate or persist full production-state snapshots through the retired R7 API or browser baseline');
assert.ok(appContext.includes('isOfficialLiveProduction: false'),
  'The app must not declare local preview data to be official Production data');
assert.ok(productionContext.includes('success: false') && productionContext.includes('error:'),
  'The legacy full-state commit action must fail closed until approved Supabase persistence exists');

const productionPhasesPanel = read('src/components/common/ProductionPhasesControlPanel.tsx');
assert.ok(!productionPhasesPanel.includes('/api/production/commit-all') &&
  !productionPhasesPanel.includes('/api/security/run-scan'),
  'The five-phase UI must not invoke retired full-state commit or unverified legacy scan endpoints');
assert.ok(productionPhasesPanel.includes('BLOCKED / NOT CERTIFIED') &&
  !productionPhasesPanel.includes('100% Production Ready'),
  'The five-phase UI must show the blocked release state instead of a false Production Ready claim');

const enterpriseDashboard = read('src/components/admin/UnifiedEnterpriseDashboard.tsx');
assert.ok(enterpriseDashboard.includes('غير معتمدة للإنتاج') &&
  !enterpriseDashboard.includes('بيانات فعلية 100%'),
  'The enterprise dashboard must label preview data accurately until Production persistence is verified');


const phasesPanel = read('src/components/common/ProductionPhasesControlPanel.tsx');
for (const legacyPath of [
  '/api/production/phases-status',
  '/api/realtime/stream',
  '/api/uploads',
  '/api/whatsapp/dispatch',
  '/api/backups/create',
  '/api/backups/restore',
  '/api/backups/import',
  '/api/backups/',
]) {
  assert.ok(!phasesPanel.includes(legacyPath),
    'Production phases panel must not call retired/unapproved R7 endpoint: ' + legacyPath);
}
for (const falseClaim of [
  'البث اللحظي المباشر نشط',
  'مكتملة 100%',
  '15 / 15 مهمة مكتملة 100%',
  'جميع المراحل (1 - 5) منتهية ومفعلة بالكامل',
  'محمي 100%',
  'PWA مفعل',
  '01010171770',
]) {
  assert.ok(!phasesPanel.includes(falseClaim),
    'Production phases panel must not show an unverified status or sample recipient: ' + falseClaim);
}
assert.ok(phasesPanel.includes('https://wa.me/') &&
  phasesPanel.includes('MANUAL HANDOFF — NOT SENT BY PLATFORM'),
  'WhatsApp panel must only provide an explicit manual handoff, not claim Cloud API dispatch or delivery');
assert.ok(phasesPanel.includes('BLOCKED / NOT CERTIFIED') &&
  phasesPanel.includes('لم يتم إنشاء نسخة احتياطية'),
  'Backup actions must fail closed and clearly state that no Production backup was created');


const submitOrderStart = appContext.indexOf('const submitOrderViaWhatsApp = async');
const submitOrderEnd = appContext.indexOf('const updateLiveOrderStatus', submitOrderStart);
assert.notEqual(submitOrderStart, -1, 'Customer order handler must exist');
assert.notEqual(submitOrderEnd, -1, 'Customer order handler boundary must exist');
const submitOrderHandler = appContext.slice(submitOrderStart, submitOrderEnd);
assert.ok(submitOrderHandler.includes("supabase.functions.invoke('demo-order-create'") &&
  submitOrderHandler.includes("source: 'demo'"),
  'Public DEMO customer checkout must use the server-authoritative demo-order-create function');
for (const legacyEffect of [
  'createLivePlatformOrder(',
  'fetch(',
  '/api/orders',
  '/api/wallets/transaction',
  'addSaleRecord(',
  'deductOrderCommissionFromMerchantWallet(',
]) {
  assert.ok(!submitOrderHandler.includes(legacyEffect),
    'Customer order handler must not run legacy client order/finance side effect: ' + legacyEffect);
}
assert.ok(submitOrderHandler.includes('إنشاء الطلبات لهذا النشاط غير متاح بعد'),
  'Non-DEMO orders must fail closed until the approved server order-create contract is integrated');


const walletStart = appContext.indexOf('const performWalletTransaction =');
const walletEnd = appContext.indexOf('// Smart Marketing System State', walletStart);
assert.notEqual(walletStart, -1, 'Wallet transaction handler must exist');
assert.notEqual(walletEnd, -1, 'Wallet transaction handler boundary must exist');
const walletHandler = appContext.slice(walletStart, walletEnd);
assert.ok(walletHandler.includes('success: false') &&
  walletHandler.includes('لم يتم تعديل الرصيد') &&
  !walletHandler.includes('executeWalletLedgerOperation(') &&
  !walletHandler.includes('setWallets(') &&
  !walletHandler.includes('fetch('),
  'Client wallet operations must fail closed until an authenticated Supabase journal/ledger contract exists');

const walletModal = read('src/components/common/WalletModal.tsx');
assert.ok(!walletModal.includes('/api/payments/paymob/intention') &&
  !walletModal.includes('01010171770') &&
  walletModal.includes('دفتر الإنتاج غير متصل') &&
  walletModal.includes('لن تُعتمد أي عملية مالية من المتصفح') &&
  walletModal.includes('if (!res.success)'),
  'Wallet UI must not call the retired browser Paymob intent route or claim local balances/transactions are Production-authoritative');


assert.ok(!appContext.includes('setWallets(') &&
  !appContext.includes('setWalletTransactions(') &&
  !appContext.includes('executeWalletLedgerOperation'),
  'AppContext must not mutate wallet balances/ledger rows from the browser');

const packageUpgradeStart = appContext.indexOf('const upgradeBusinessSectorPackage =');
const packageUpgradeEnd = appContext.indexOf('MEMBER & BUSINESS DIRECT MESSAGING', packageUpgradeStart);
assert.notEqual(packageUpgradeStart, -1, 'Sector package upgrade handler must exist');
assert.notEqual(packageUpgradeEnd, -1, 'Sector package upgrade handler boundary must exist');
const packageUpgradeHandler = appContext.slice(packageUpgradeStart, packageUpgradeEnd);
assert.ok(packageUpgradeHandler.includes('success: false') &&
  packageUpgradeHandler.includes('ترقية الباقات وتغيير حدود الائتمان متوقفان مؤقتًا') &&
  !packageUpgradeHandler.includes('setBusinesses(') &&
  !packageUpgradeHandler.includes('setWallets(') &&
  !packageUpgradeHandler.includes('fetch('),
  'Sector upgrade and credit-limit changes must fail closed until one server-authorized transaction is implemented');

const freeAdminAdStart = appContext.indexOf('const publishCampaignAsFreeAdminAd =');
const freeAdminAdEnd = appContext.indexOf('// Curated Home Screen Selectors', freeAdminAdStart);
assert.notEqual(freeAdminAdStart, -1, 'Free admin ad grant handler must exist');
assert.notEqual(freeAdminAdEnd, -1, 'Free admin ad grant handler boundary must exist');
const freeAdminAdHandler = appContext.slice(freeAdminAdStart, freeAdminAdEnd);
assert.ok(freeAdminAdHandler.includes('success: false') &&
  !freeAdminAdHandler.includes('setAdRequests(') &&
  !freeAdminAdHandler.includes('performWalletTransaction(') &&
  !freeAdminAdHandler.includes('fetch('),
  'Free admin ad grants must not publish locally without a successful server-authorized journal entry');


const adminQuickActions = read('src/components/admin/AdminQuickActionModal.tsx');
const adminAdStart = adminQuickActions.indexOf('const handleSaveAd =');
const adminAdEnd = adminQuickActions.indexOf('\n\n  return (', adminAdStart);
assert.notEqual(adminAdStart, -1, 'Admin quick-action ad handler must exist');
assert.notEqual(adminAdEnd, -1, 'Admin quick-action ad handler boundary must exist');
const adminAdHandler = adminQuickActions.slice(adminAdStart, adminAdEnd);
assert.ok(adminAdHandler.includes('e.preventDefault()') &&
  adminAdHandler.includes('لم يتم خصم أي مبلغ أو نشر الإعلان') &&
  !adminAdHandler.includes('updateSubscriber(') &&
  !adminAdHandler.includes('updateBusiness(') &&
  !adminAdHandler.includes('setSuccessMsg('),
  'Quick ad approval must not debit subscriber wallet or verify/publish an ad locally without the server-authorized finance/advertising contract');

const upgradeBlock = appContext.slice(
  appContext.indexOf('const upgradeBusinessSectorPackage ='),
  appContext.indexOf('MEMBER & BUSINESS DIRECT MESSAGING', appContext.indexOf('const upgradeBusinessSectorPackage ='))
);
assert.ok(upgradeBlock.includes('success: false') &&
  upgradeBlock.includes('ترقية الباقات وتغيير حدود الائتمان متوقفان مؤقتًا') &&
  !upgradeBlock.includes('setBusinesses(') &&
  !upgradeBlock.includes('fetch('),
  'Sector package upgrade and credit limit must be server-authorized rather than locally applied');
const freeAdminAdBlock = appContext.slice(
  appContext.indexOf('const publishCampaignAsFreeAdminAd ='),
  appContext.indexOf('// Curated Home Screen Selectors', appContext.indexOf('const publishCampaignAsFreeAdminAd ='))
);
assert.ok(freeAdminAdBlock.includes('success: false') &&
  !freeAdminAdBlock.includes('setAdRequests(') &&
  !freeAdminAdBlock.includes('performWalletTransaction(') &&
  !freeAdminAdBlock.includes('fetch('),
  'Free admin ad grant must not publish locally when its financial journal entry is unavailable');


const orderStatusStart = appContext.indexOf('const updateLiveOrderStatus =');
const orderStatusEnd = appContext.indexOf('const requestCatalogViaAdminWhatsApp', orderStatusStart);
assert.notEqual(orderStatusStart, -1, 'Order status updater must exist');
assert.notEqual(orderStatusEnd, -1, 'Order status updater boundary must exist');
const orderStatusHandler = appContext.slice(orderStatusStart, orderStatusEnd);
assert.ok(orderStatusHandler.includes('success: false') &&
  orderStatusHandler.includes('تحديث حالة الطلب متوقف مؤقتًا') &&
  !orderStatusHandler.includes('setLiveOrders(') &&
  !orderStatusHandler.includes('fetch(') &&
  !orderStatusHandler.includes('advanceOrderFulfillmentStatus('),
  'Order status updates must fail closed and must not optimistically change local order state or call the legacy R7 endpoint');

const liveOrderOperations = read('src/components/common/LiveOperationsAndOrdersModal.tsx');
assert.ok(!liveOrderOperations.includes('updateLiveOrderStatus') &&
  !liveOrderOperations.includes('mark-order-delivered-') &&
  liveOrderOperations.includes('تحديث حالة الطلب متوقف مؤقتًا'),
  'Live order panel must not expose status/delivery buttons until approved order-status-update authorization is connected');


const liveOperationsPanel = read('src/components/common/LiveOperationsAndOrdersModal.tsx');
assert.ok(!liveOperationsPanel.includes('/api/') &&
  !liveOperationsPanel.includes('fetch(') &&
  !liveOperationsPanel.includes('EventSource'),
  'Live Operations must not call legacy R7 API, master-gate, monitoring, CSV, backup or finance simulation endpoints');
for (const fabricatedEvidence of [
  "backupRecords: [{ id: 'bkp_1' }]",
  '100% OPERATIONAL READINESS REPORT',
  'شهادة الجاهزية التشغيلية (100%)',
  'Full Production Backend',
  'جميع الطلبات مسجلة في الخادم الخلفي',
  'مؤشر الجاهزية التشغيلية الشاملة:',
  'تم التحقق من سلامة النسخة الاحتياطية وتطابق السجلات 100%',
  'VERIFIED_COMMITTED',
  '300 req/min Rate Limit',
  '24 جدول إنتاجي',
]) {
  assert.ok(!liveOperationsPanel.includes(fabricatedEvidence),
    'Live Operations must not display unsupported Production readiness evidence: ' + fabricatedEvidence);
}
assert.ok(liveOperationsPanel.includes('لا توجد شهادة جاهزية إنتاجية موثقة') &&
  liveOperationsPanel.includes('لا يوجد تقرير بوابة إنتاج خادمي موثوق') &&
  liveOperationsPanel.includes('إنشاء الطلب الاختباري غير متاح') &&
  liveOperationsPanel.includes('السجلات المعروضة قد تتضمن بيانات معاينة محلية'),
  'Live Operations must label readiness, master gate and order listings as unverified/preview until backend contracts are proven');
assert.ok(!liveOperationsPanel.includes('handleInstantLiveOrderTest') &&
  !liveOperationsPanel.includes('submitOrderViaWhatsApp') &&
  !liveOperationsPanel.includes('quickOrderSuccessMsg'),
  'The legacy local quick-order test/success banner must not return to Live Operations');

console.log('SOURCE_SAFETY=PASS');
