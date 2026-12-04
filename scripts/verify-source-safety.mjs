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
assert.ok(loginUi.includes("supabase.auth.signInWithOAuth") && loginUi.includes("provider: 'google'"),
  'Google sign-in must use the real Supabase OAuth flow');
assert.ok(loginUi.includes('supabase.auth.signInWithOtp') && loginUi.includes('supabase.auth.verifyOtp'),
  'Email sign-in must use Supabase one-time-password verification');
assert.ok(loginUi.includes('shouldCreateUser: true'),
  'Email registration must create Auth users through Supabase, not local accounts');
assert.ok(loginUi.includes('authSession.supabaseMembershipRoles'),
  'The login UI must display the membership snapshot returned for the authenticated user');
assert.ok(loginUi.includes('تم التحقق من صلاحية مدير المنصة') &&
  loginUi.includes('لن نعرض بيانات DEMO') &&
  !loginUi.includes("setCurrentView('super_admin')"),
  'Registry verification must not open local/DEMO-backed admin operations before production data integration');

assert.ok(appContext.includes("supabaseClient.auth.onAuthStateChange") &&
  appContext.includes("supabaseClient.rpc('mnty_active_membership'") &&
  appContext.includes("supabaseClient.rpc('mnty_platform_admin_list_custom_roles'") &&
  appContext.includes("isRegisteredPlatformAdminResult") &&
  appContext.includes("supabasePlatformAdminVerified: isPlatformAdmin") &&
  appContext.includes("role: 'guest'") &&
  appContext.includes("supabaseMembershipRoles: roles"),
  'AppContext must record private-registry verification without unlocking local admin routes');
assert.ok(appContext.includes("role: 'guest'") &&
  appContext.includes('never inherit an old browser role'),
  'Supabase identity must reset browser workspace roles to guest before server-side registry verification');
const appRoutes = read('src/App.tsx');
assert.ok(appRoutes.includes("if (isDashboardView && !canViewMerchantTools && !hasVerifiedPlatformAdminConsole)") &&
  appRoutes.includes("currentView === 'super_admin' && authSession.supabasePlatformAdminVerified === true") &&
  appRoutes.includes("hasVerifiedPlatformAdminConsole ? <PlatformAdminConsole /> : <UnifiedEnterpriseDashboard />"),
  'Only a session verified by the private platform-admin registry may open the isolated Super Admin console');
const navbar = read('src/components/Navbar.tsx');
assert.ok(navbar.includes('authSession.supabasePlatformAdminVerified === true') &&
  navbar.includes('(canViewMerchantTools || isPlatformRoot)') &&
  navbar.includes('(isAdmin || isPlatformRoot)'),
  'The Super Admin navigation entry must require verified platform-root state');
const publicLanding = read('src/components/public/PublicDirectoryLanding.tsx');
assert.ok(publicLanding.includes("client.rpc('mnty_platform_admin_list_custom_roles'") &&
  publicLanding.includes('isPlatformAdminConsoleOpen && isPlatformAdminVerified') &&
  publicLanding.includes('{isPlatformAdminVerified && <button'),
  'The deployed public Pages entrypoint must expose the console only after private-registry verification');

const contextLogin = appContext.slice(
  appContext.indexOf('const loginAsAdmin = async'),
  appContext.indexOf('const logout', appContext.indexOf('const loginAsAdmin = async'))
);
assert.ok(contextLogin.includes('await fetch') || contextLogin.includes('await response.json'),
  'Admin UI state must only follow a server-verified login response');
assert.ok(contextLogin.includes('!response.ok || !result?.success || !result?.token'),
  'Admin login must reject unsuccessful or tokenless server responses');
const customerLogin = appContext.slice(
  appContext.indexOf('const loginAsCustomer ='),
  appContext.indexOf('const loginAsAdmin = async')
);
assert.ok(customerLogin.includes('تسجيل دخول العملاء المحلي متوقف') &&
  customerLogin.includes('تسجيل دخول أصحاب الأنشطة المحلي متوقف') &&
  !customerLogin.includes('setAuthSession('),
  'Customer/subscriber preview login must not grant roles before Supabase Auth verification');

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
