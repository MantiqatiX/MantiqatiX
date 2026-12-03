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

const publicOrderStart = appContext.indexOf('if (currentBusiness.isPublicReadOnly && !isDemoSupabaseRuntime)');
const demoOrderStart = appContext.indexOf('if (currentBusiness.isPublicReadOnly) {', publicOrderStart + 1);
const publicOrderHandoff = appContext.slice(publicOrderStart, demoOrderStart);
const cartUi = read('src/components/cart/CartDrawer.tsx');
assert.ok(publicOrderHandoff.includes('publicContactEnabled !== true') &&
  publicOrderHandoff.includes('generateWhatsAppOrderUrl') &&
  publicOrderHandoff.includes("source: 'whatsapp_handoff'") &&
  publicOrderHandoff.includes("customer.paymentMethod === 'paymob'") &&
  !publicOrderHandoff.includes("supabase.functions.invoke"),
  'Production public catalogue checkout may only create an explicit WhatsApp handoff after audited public contact consent; it must not claim a stored order or payment');
assert.ok(cartUi.includes("source: 'demo' | 'legacy' | 'whatsapp_handoff'") &&
  cartUi.includes('لم يتم تسجيل طلب في قاعدة البيانات أو إنشاء فاتورة') &&
  cartUi.includes("completedOrderDetails.source === 'legacy'"),
  'Manual WhatsApp handoff must not display a fake invoice or live order tracker');

const adminQuickActions = read('src/components/admin/AdminQuickActionModal.tsx');
for (const [handlerName, boundaryName, expectedMessage] of [
  ['handleSaveEdit', 'handleSaveOwner', 'catalog-admin'],
  ['handleSaveOwner', 'handleResetToZeroDefault', 'تغيير العضويات من الواجهة'],
  ['handleSaveCommission', 'handleSaveAd', 'دفتر مالي وإدارة اشتراكات خادميين'],
]) {
  const start = adminQuickActions.indexOf('const ' + handlerName + ' =');
  const end = adminQuickActions.indexOf('const ' + boundaryName + ' =', start);
  const handler = start >= 0 && end > start ? adminQuickActions.slice(start, end) : '';
  assert.ok(handler.includes(expectedMessage) &&
    !handler.includes('updateBusiness(') &&
    !handler.includes('setSuccessMsg('),
    handlerName + ' must fail closed without local mutation or false success messaging');
}

const storefrontHeader = read('src/components/storefront/BusinessProfileHeader.tsx');
assert.ok(storefrontHeader.includes("currentBusiness.countryCode === 'EG'") &&
  storefrontHeader.includes("cleanOwnerPhone = '20' + cleanOwnerPhone.slice(1)") &&
  storefrontHeader.includes('cleanOwnerPhone.length >= 8 && cleanOwnerPhone.length <= 15') &&
  storefrontHeader.includes('{cleanOwnerPhone && ('),
  'Public business WhatsApp actions must normalize Egyptian local numbers and reject invalid destinations');
assert.ok(storefrontHeader.includes('إطلاق إعلانات الغلاف وخصم تكلفتها متوقفان') &&
  !storefrontHeader.includes('performWalletTransaction(') &&
  !storefrontHeader.includes('addAdRequest(') &&
  !storefrontHeader.includes('setAdSuccessMsg(`تم بنجاح تسجيل وتفعيل إعلان الغلاف'),
  'Public storefront cover-ad controls must not debit local wallet state or claim a campaign was activated');

const walletUi = read('src/components/common/WalletModal.tsx');
const walletHandlerStart = walletUi.indexOf('const handleExecuteOperation');
const walletHandlerEnd = walletUi.indexOf('\n  };', walletHandlerStart) + 5;
const walletHandler = walletUi.slice(walletHandlerStart, walletHandlerEnd);
assert.ok(walletHandler.includes('دفتر Supabase المالي لم يُربط') &&
  !walletHandler.includes('performWalletTransaction(') &&
  !walletHandler.includes("type: 'success'"),
  'Wallet UI must not mutate local balances or claim successful financial writes before the production ledger is connected');

const quickActionUi = read('src/components/admin/AdminQuickActionModal.tsx');
const adSaveStart = quickActionUi.indexOf('const handleSaveAd');
const adSaveEnd = quickActionUi.indexOf('\n  };', adSaveStart) + 5;
const adSaveHandler = quickActionUi.slice(adSaveStart, adSaveEnd);
assert.ok(adSaveHandler.includes('يلزم عقد خادمي موثوق') &&
  !adSaveHandler.includes('updateSubscriber(') &&
  !adSaveHandler.includes('updateBusiness('),
  'Ad publishing and wallet deduction must not run as client-side mutations');

const resetStart = appContext.indexOf('const requestPasswordReset = async');
const resetEnd = appContext.indexOf('const completePasswordRecovery', resetStart);
const passwordResetFlow = appContext.slice(resetStart, resetEnd);
assert.ok(passwordResetFlow.includes('window.location.origin') &&
  passwordResetFlow.includes('window.location.pathname') &&
  !passwordResetFlow.includes('redirectTo: window.location.origin'),
  'Password recovery must redirect back to the GitHub Pages repository path, not the hosting-domain root');

const publicDirectoryClient = read('src/lib/publicCatalogClient.ts');
const directoryUi = read('src/components/DirectoryView.tsx');
const currentBusinessStart = appContext.indexOf('const currentBusiness =');
const currentBusinessEnd = appContext.indexOf('const accessibleBusinesses', currentBusinessStart);
const currentBusinessResolver = appContext.slice(currentBusinessStart, currentBusinessEnd);
assert.ok(publicDirectoryClient.includes('if (!isSupabaseConfigured || !supabase)') &&
  !publicDirectoryClient.includes('!isDemoSupabaseRuntime'),
  'Public directory must load from the configured Production or isolated DEMO Supabase project, not only DEMO');
assert.ok(currentBusinessResolver.includes('if (isSupabaseConfigured)') &&
  currentBusinessResolver.includes('publicDirectoryBusinesses[0]'),
  'Server-backed storefront resolution must use the authoritative public directory');
const serverResolverIndex = currentBusinessResolver.indexOf('if (isSupabaseConfigured)');
const offlineResolverIndex = currentBusinessResolver.indexOf('return businesses.find', serverResolverIndex);
assert.ok(serverResolverIndex >= 0 && offlineResolverIndex > serverResolverIndex &&
  !currentBusinessResolver.slice(serverResolverIndex, offlineResolverIndex).includes('businesses[0]'),
  'Server-backed storefronts must not fall back to local seed businesses');
assert.ok(directoryUi.includes('if (!isSupabaseConfigured)') &&
  directoryUi.includes('isSupabaseConfigured && publicDirectoryHasMore'),
  'Directory cards and pagination must use server data in all configured Supabase environments');

const productionOrderStart = appContext.indexOf("if (currentBusiness.isPublicReadOnly && !isDemoSupabaseRuntime && authSession.role === 'customer')");
const productionOrderEnd = appContext.indexOf('// Published Production storefronts allow an explicit customer-to-business WhatsApp handoff.', productionOrderStart);
const productionOrderFlow = appContext.slice(productionOrderStart, productionOrderEnd);
assert.ok(productionOrderFlow.includes("supabase.functions.invoke('order-create'") &&
  productionOrderFlow.includes('authSession.supabaseUserId') &&
  productionOrderFlow.includes('clientIdempotencyKey') &&
  productionOrderFlow.includes("currency: 'EGP'") &&
  productionOrderFlow.includes('catalogItemId: item.product.id') &&
  !productionOrderFlow.includes('tenantId,'),
  'Authenticated Production customers must save orders through order-create with user JWT, idempotency, and catalog item ids');
assert.ok(productionOrderFlow.includes("customer.paymentMethod === 'paymob'") &&
  productionOrderFlow.includes('order-create'),
  'Production public customer checkout must remain cash-on-delivery until Paymob E2E verification');
const productionCartUi = read('src/components/cart/CartDrawer.tsx');
assert.ok(productionCartUi.includes("source: 'demo' | 'legacy' | 'whatsapp_handoff' | 'production'") &&
  productionCartUi.includes("completedOrderDetails.source === 'production'") &&
  productionCartUi.includes('تم حفظ الطلب في قاعدة بيانات المنصة'),
  'Cart confirmation must distinguish a saved Production order from a manual WhatsApp handoff');

const loginUi = read('src/components/auth/LoginModal.tsx');
for (const value of ['karim_customer', 'customer123', 'ahmed_horizon', 'horizon123', "loginAsAdmin('admin')"]) {
  assert.ok(!loginUi.includes(value), `Login UI must not contain demo credential ${value}`);
}
assert.ok(!loginUi.includes('أدخل بريد Google GMAIL الخاص بك للتسجيل الفوري'),
  'Google sign-in must not be simulated from an email prompt');
assert.ok(loginUi.includes('المتابعة باستخدام Google') &&
  loginUi.includes('إنشاء الحساب') &&
  loginUi.includes('تسجيل الدخول') &&
  loginUi.includes('لا يمنح صلاحيات إدارة أو ملكية نشاط تلقائيًا'),
  'Unified login UI must use real account flows and clearly avoid client-side privilege grants');

const authBootstrapStart = appContext.indexOf('async function resolveAuthenticatedUserSession');
const authBootstrapEnd = appContext.indexOf('export type ViewMode', authBootstrapStart);
const authBootstrap = appContext.slice(authBootstrapStart, authBootstrapEnd);
assert.ok(authBootstrap.includes("role: 'guest'") &&
  authBootstrap.includes(".eq('role', 'CUSTOMER')") &&
  authBootstrap.includes('findActiveCustomerMembership') &&
  authBootstrap.includes('if (error) return guestSession'),
  'Auth bootstrap must grant only one server-read CUSTOMER membership and otherwise remain guest');

const emailLoginStart = appContext.indexOf('const loginWithEmail = async');
const googleLoginStart = appContext.indexOf('const loginWithGoogle = async', emailLoginStart);
const registrationStart = appContext.indexOf('const registerWithEmail = async', googleLoginStart);
const customerLoginBoundary = appContext.indexOf('const loginAsCustomer = async', registrationStart);
const emailLoginFlow = appContext.slice(emailLoginStart, googleLoginStart);
const googleLoginFlow = appContext.slice(googleLoginStart, registrationStart);
const registrationFlow = appContext.slice(registrationStart, customerLoginBoundary);
assert.ok(emailLoginFlow.includes('supabase.auth.signInWithPassword') &&
  emailLoginFlow.includes('resolveAuthenticatedUserSession'),
  'Unified email login must authenticate through Supabase and resolve permissions from membership data');
assert.ok(googleLoginFlow.includes("provider: 'google'") &&
  googleLoginFlow.includes('supabase.auth.signInWithOAuth'),
  'Google login must use the real Supabase OAuth provider flow');
assert.ok(registrationFlow.includes('supabase.auth.signUp') &&
  registrationFlow.includes('emailRedirectTo') &&
  !registrationFlow.includes(".from('user_memberships')") &&
  !registrationFlow.includes('role:'),
  'Signup must create an Auth account only and never assign membership or roles in the browser');

const appShell = read('src/App.tsx');
const ownerPortal = read('src/components/public/PublicOwnerPortal.tsx');
const ownerPortalClient = read('src/lib/catalogAdminClient.ts');
assert.ok(loginUi.includes('open-owner-catalog-portal-btn') &&
  loginUi.includes('setIsOwnerPortalOpen(true)'),
  'Unified login must expose the independent verified owner catalog portal');
assert.ok(appShell.includes("import { PublicOwnerPortal } from './components/public/PublicOwnerPortal'") &&
  appShell.includes('<PublicOwnerPortal isOpen={isOwnerPortalOpen}'),
  'The verified owner catalog portal must be mounted from the main application shell');
assert.ok(ownerPortal.includes('requestOwnerPortalOtp') &&
  ownerPortal.includes('verifyOwnerPortalOtp') &&
  ownerPortal.includes('loadOwnerCatalogWorkspaces'),
  'Owner portal must require existing-account email OTP and load server-scoped workspaces');
assert.ok(ownerPortalClient.includes('shouldCreateUser: false') &&
  ownerPortalClient.includes("supabase.rpc('mnty_can_platform_admin')") &&
  ownerPortalClient.includes("action: 'CATALOG_READ'") &&
  ownerPortalClient.includes("credentials: 'omit'"),
  'Owner portal must prohibit implicit signup, verify platform authority server-side and use authenticated catalog reads without cookies');



const adminLoginStart = appContext.indexOf('const loginAsAdmin = async');
const contextLogin = appContext.slice(
  adminLoginStart,
  appContext.indexOf('const requestPasswordReset', adminLoginStart)
);
assert.ok(contextLogin.includes('success: false') &&
  contextLogin.includes('دخول إدارة المنصة غير متاح عبر كلمة مرور محلية') &&
  !contextLogin.includes('setAuthSession('),
  'Platform-admin login must remain fail-closed until an independent server-verified admin registry is wired');
const customerLoginStart = appContext.indexOf('const loginAsCustomer = async');
const subscriberLoginStart = appContext.indexOf('const loginAsSubscriber =', customerLoginStart);
const adminLoginBoundary = appContext.indexOf('const loginAsAdmin = async', subscriberLoginStart);
const customerLogin = appContext.slice(customerLoginStart, subscriberLoginStart);
const subscriberLogin = appContext.slice(subscriberLoginStart, adminLoginBoundary);
assert.ok(customerLogin.includes('supabase.auth.signInWithPassword') &&
  customerLogin.includes('findActiveCustomerMembership') &&
  customerLogin.includes("setAuthSession({\n      role: 'customer'"),
  'Customer login must grant the customer role only after Supabase Auth and one active customer membership are verified');
assert.ok(subscriberLogin.includes('success: false') &&
  subscriberLogin.includes('دخول صاحب النشاط متوقف مؤقتًا') &&
  !subscriberLogin.includes('setAuthSession('),
  'Merchant login must remain fail-closed until private business catalog reads and writes are fully wired');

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

console.log('SOURCE_SAFETY=PASS');
