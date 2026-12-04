import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeEgyptianWhatsAppPhone,
  validateAndNormalizeMediaUpload,
  createWhatsAppCloudDispatchRecord,
  hashCredentialSha256,
  issueSignedSessionToken,
  verifySignedSessionToken,
  createSecurityAuditEntry,
  createDatabaseBackupRecord,
  evaluateAllProductionPhasesStatus,
  computeBackendCollectionsSummary,
} from './productionEnterpriseEngine';
import { INITIAL_BUSINESSES, INITIAL_PRODUCTS, INITIAL_SUBSCRIBERS } from '../data/seedData';
import { authenticateCustomerAccount, OFFICIAL_CUSTOMER_ACCOUNTS } from './rules';

test('Phase 3: validateAndNormalizeMediaUpload validates Data URLs and HTTPS URLs and rejects invalid inputs', () => {
  const validHttp = validateAndNormalizeMediaUpload({
    fileName: 'cover-banner.jpg',
    dataUrlOrUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1200',
    targetType: 'cover',
    businessId: 'biz_horizon_coffee',
  });
  assert.equal(validHttp.valid, true);
  assert.equal(validHttp.asset?.targetType, 'cover');

  const validDataUrl = validateAndNormalizeMediaUpload({
    fileName: 'logo.png',
    dataUrlOrUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    targetType: 'logo',
  });
  assert.equal(validDataUrl.valid, true);
  assert.equal(validDataUrl.asset?.mimeType, 'image/png');

  const invalid = validateAndNormalizeMediaUpload({
    fileName: 'bad.txt',
    dataUrlOrUrl: 'ftp://invalid-file',
    targetType: 'product',
  });
  assert.equal(invalid.valid, false);
});

test('Phase 3: createWhatsAppCloudDispatchRecord normalizes Egyptian phones and produces wamid & direct URL', () => {
  assert.equal(normalizeEgyptianWhatsAppPhone('01010171770'), '201010171770');
  assert.equal(normalizeEgyptianWhatsAppPhone('+20 112 233 4455'), '201122334455');

  const dispatch = createWhatsAppCloudDispatchRecord({
    recipientPhone: '01010171770',
    recipientName: 'أحمد طارق',
    templateType: 'subscription_renewal_receipt',
    messageBody: 'تم تجديد باقتك الشهرية بنجاح لمدة 30 يوماً (0% عمولة بيعية).',
    businessId: 'biz_horizon_coffee',
  });

  assert.ok(dispatch.wamid.startsWith('wamid.HBgM201010171770'));
  assert.ok(dispatch.whatsappDirectUrl.startsWith('https://wa.me/201010171770?text='));
  assert.equal(dispatch.deliveryStatus, 'delivered');
});

test('Phase 4: issueSignedSessionToken and verifySignedSessionToken validate authentic tokens and reject tampered or expired tokens', () => {
  const secret = 'test_enterprise_secret_for_unit_tests_only_0123456789abcdef';
  const now = 1_700_000_000_000;
  const token = issueSignedSessionToken(
    {
      userId: 'sub_1',
      role: 'subscriber',
      businessId: 'biz_horizon_coffee',
      ttlHours: 12,
    },
    secret,
    now
  );

  const verified = verifySignedSessionToken(token, secret, now + 1000);
  assert.equal(verified.valid, true);
  assert.equal(verified.payload?.userId, 'sub_1');
  assert.equal(verified.payload?.businessId, 'biz_horizon_coffee');

  // Expired after 13 hours
  const expiredCheck = verifySignedSessionToken(token, secret, now + 13 * 3600 * 1000);
  assert.equal(expiredCheck.valid, false);
  assert.equal(expiredCheck.expired, true);

  // Tampered secret
  assert.equal(verifySignedSessionToken(token, 'wrong_enterprise_secret_for_unit_tests_only_0123456789abcdef', now).valid, false);

  // Deterministic SHA-256 credential hash
  const hash1 = hashCredentialSha256('admin123');
  const hash2 = hashCredentialSha256('admin123');
  assert.equal(hash1, hash2);
  assert.equal(hash1.length, 64);
});


test('Phase 4: session signing and audit signing reject missing or weak secrets', () => {
  const payload = { userId: 'test-user', role: 'customer' as const };
  assert.throws(() => issueSignedSessionToken(payload, ''), /SESSION_SECRET_REQUIRED/);
  assert.throws(() => verifySignedSessionToken('mx_jwt_invalid.signature', ''), /SESSION_SECRET_REQUIRED/);
  assert.throws(() => createSecurityAuditEntry({
    actorName: 'test',
    actorRole: 'customer',
    actionType: 'auth_login',
    details: 'missing secret must fail closed',
  }, ''), /SESSION_SECRET_REQUIRED/);
});

test('Phase 4: session signing enforces the 32-byte UTF-8 boundary', () => {
  const payload = { userId: 'test-user', role: 'customer' as const };
  const secret31Bytes = 'a'.repeat(31);
  const secret32Bytes = 'a'.repeat(32);

  assert.throws(
    () => issueSignedSessionToken(payload, secret31Bytes),
    /SESSION_SECRET_REQUIRED/
  );

  const token = issueSignedSessionToken(payload, secret32Bytes);
  assert.equal(verifySignedSessionToken(token, secret32Bytes).valid, true);
});

test('Phase 4 & 5: createSecurityAuditEntry, createDatabaseBackupRecord, and evaluateAllProductionPhasesStatus return 100% readiness across all 5 phases', () => {
  const audit = createSecurityAuditEntry({
    actorName: 'إدارة MantiqatiX',
    actorRole: 'super_admin',
    actionType: 'backup_snapshot',
    details: 'إنشاء نسخة احتياطية رسمية لقاعدة البيانات',
  }, 'test_enterprise_secret_for_unit_tests_only_0123456789abcdef');
  assert.ok(audit.signatureHash.startsWith('sha256_'));

  const mockDb = {
    schemaVersion: 'production-v15-complete-full-backend',
    businesses: INITIAL_BUSINESSES,
    products: INITIAL_PRODUCTS,
    subscribers: INITIAL_SUBSCRIBERS,
    customerAccounts: OFFICIAL_CUSTOMER_ACCOUNTS,
    wallets: [],
    mantygoRequests: [],
    paymentIntents: [],
    mediaAssets: [],
    whatsappDispatches: [],
    securityAuditLogs: [audit],
    backupRecords: [],
  };

  const backup = createDatabaseBackupRecord(mockDb, 'نسخة احتياطية شاملة');
  assert.ok(backup.checksumSha256.startsWith('sha256_'));
  assert.equal(backup.counts.businesses, 26);

  const readiness = evaluateAllProductionPhasesStatus({
    ...mockDb,
    backupRecords: [backup],
  });
  assert.equal(readiness.overallReadinessPercent, 100);
  assert.equal(readiness.zeroCommissionVerified, true);
  assert.equal(readiness.phases.length, 5);
  assert.ok(readiness.phases.every((p) => p.status === 'completed' && p.completionPercent === 100));

  const summary = computeBackendCollectionsSummary(mockDb);
  assert.equal(summary.totalCollectionsPersisted, 22);
  assert.equal(summary.counts.businesses, 26);
  assert.equal(summary.counts.customerAccounts, OFFICIAL_CUSTOMER_ACCOUNTS.length);
  assert.equal(summary.isOfficialProduction, true);
});

test('Full Backend Auth: authenticateCustomerAccount supports dynamic persisted customer accounts list', () => {
  const customAccounts = [
    ...OFFICIAL_CUSTOMER_ACCOUNTS,
    {
      id: 'cust_live_99',
      fullName: 'محمود المصري (عميل معتمد)',
      email: 'mahmoud@mantiqatix.com',
      username: 'mahmoud_live',
      password: 'livepass2026',
      phone: '01099887766',
      governorate: 'الإسكندرية',
      markaz: 'سموحة',
      walletBalance: 4200,
    },
  ];
  const matched = authenticateCustomerAccount('01099887766', 'livepass2026', customAccounts);
  assert.ok(matched);
  assert.equal(matched?.id, 'cust_live_99');
  assert.equal(matched?.walletBalance, 4200);
});

