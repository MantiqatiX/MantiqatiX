import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
  computeBackupSnapshotChecksum,
  verifyBackupSnapshotChecksum,
  encryptBackupPayloadAes256Gcm,
  decryptBackupPayloadAes256Gcm,
  isSafeBackupId,
  writeJsonFileAtomically,
  writeEncryptedBackupAtomically,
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
  const secret = 'test_enterprise_secret';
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
  assert.equal(verifySignedSessionToken(token, 'wrong_secret', now).valid, false);

  // Deterministic SHA-256 credential hash
  const hash1 = hashCredentialSha256('admin123');
  const hash2 = hashCredentialSha256('admin123');
  assert.equal(hash1, hash2);
  assert.equal(hash1.length, 64);
});

test('Phase 4 & 5: createSecurityAuditEntry, createDatabaseBackupRecord, and evaluateAllProductionPhasesStatus return 100% readiness across all 5 phases', () => {
  const audit = createSecurityAuditEntry({
    actorName: 'إدارة MantiqatiX',
    actorRole: 'super_admin',
    actionType: 'backup_snapshot',
    details: 'إنشاء نسخة احتياطية رسمية لقاعدة البيانات',
  });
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




test('P13: AES-256-GCM uses a 96-bit nonce, round-trips payloads, and rejects tampered or plaintext artifacts', () => {
  const secret = 'P13-test-backup-secret-with-more-than-32-bytes';
  const payload = {
    schemaVersion: 'production-v19-flexible-commission',
    businesses: [{ id: 'biz_1', name: 'Original' }],
    products: [{ id: 'prod_1', price: 125 }],
  };
  const envelope = JSON.parse(encryptBackupPayloadAes256Gcm(payload, secret));
  assert.equal(envelope.alg, 'aes-256-gcm');
  assert.equal(Buffer.from(envelope.iv, 'hex').length, 12);
  assert.equal(Buffer.from(envelope.salt, 'hex').length, 16);
  assert.equal(Buffer.from(envelope.authTag, 'hex').length, 16);
  assert.deepEqual(decryptBackupPayloadAes256Gcm(JSON.stringify(envelope), secret), payload);

  const tampered = {
    ...envelope,
    authTag: `${envelope.authTag.startsWith('00') ? '01' : '00'}${envelope.authTag.slice(2)}`,
  };
  assert.throws(() => decryptBackupPayloadAes256Gcm(JSON.stringify(tampered), secret));
  assert.throws(() => decryptBackupPayloadAes256Gcm(JSON.stringify(payload), secret));
  assert.throws(() => encryptBackupPayloadAes256Gcm(payload, 'too-short'));
});

test('P13: full SHA-256 detects changed values even when collection counts are unchanged', () => {
  const snapshot = {
    schemaVersion: 'production-v19-flexible-commission',
    committedAt: '2026-12-04T10:00:00.000Z',
    businesses: [{ id: 'biz_1', displayName: 'Original' }],
    products: [{ id: 'prod_1', price: 100 }],
    subscribers: [],
    wallets: [],
    mantygoRequests: [],
    paymentIntents: [],
  };
  const checksum = computeBackupSnapshotChecksum(snapshot);
  assert.match(checksum, /^sha256_[a-f0-9]{64}$/);
  assert.equal(verifyBackupSnapshotChecksum(snapshot, checksum).strength, 'full');
  assert.equal(verifyBackupSnapshotChecksum(snapshot, checksum).verified, true);

  const altered = {
    ...snapshot,
    businesses: [{ ...snapshot.businesses[0], displayName: 'Tampered' }],
  };
  const verification = verifyBackupSnapshotChecksum(altered, checksum);
  assert.equal(verification.verified, false);
  assert.equal(verification.strength, 'invalid');

  const firstRecord = createDatabaseBackupRecord(snapshot);
  const secondRecord = createDatabaseBackupRecord(snapshot);
  assert.match(firstRecord.checksumSha256, /^sha256_[a-f0-9]{64}$/);
  assert.notEqual(firstRecord.id, secondRecord.id);
  assert.equal(isSafeBackupId(firstRecord.id), true);
  assert.equal(isSafeBackupId('../production-live-db'), false);
  assert.equal(isSafeBackupId('bk_/../../secrets'), false);
});

test('P13: atomic JSON and encrypted backup writes verify read-back, use private permissions, and refuse overwrite', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mantiqatix-p13-'));
  const secret = 'P13-test-backup-secret-with-more-than-32-bytes';
  const payload = {
    schemaVersion: 'production-v19-flexible-commission',
    businesses: [{ id: 'biz_1', value: 'before' }],
    products: [{ id: 'prod_1', value: 10 }],
    subscribers: [],
    wallets: [],
    walletTransactions: [],
    paymentIntents: [],
    securityAuditLogs: [],
  };
  try {
    const jsonPath = path.join(root, 'state.json');
    writeJsonFileAtomically(jsonPath, JSON.stringify(payload));
    assert.deepEqual(JSON.parse(fs.readFileSync(jsonPath, 'utf8')), payload);
    assert.equal(fs.statSync(jsonPath).mode & 0o777, 0o600);

    const backupPath = path.join(root, 'backups', 'bk_test_123.enc');
    const checksum = computeBackupSnapshotChecksum(payload);
    const written = writeEncryptedBackupAtomically(backupPath, payload, secret, checksum);
    assert.ok(written.bytes > 0);
    assert.equal(written.checksumSha256, checksum);
    assert.equal(fs.statSync(backupPath).mode & 0o777, 0o600);
    const readBack = decryptBackupPayloadAes256Gcm(fs.readFileSync(backupPath, 'utf8'), secret);
    assert.deepEqual(readBack, payload);
    assert.throws(() => writeEncryptedBackupAtomically(backupPath, payload, secret, checksum));

    const failedPath = path.join(root, 'backups', 'bk_bad_checksum.enc');
    const wrongChecksum = `sha256_${'0'.repeat(64)}`;
    assert.throws(() => writeEncryptedBackupAtomically(failedPath, payload, secret, wrongChecksum));
    assert.equal(fs.existsSync(failedPath), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
