import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PAGE_LIMIT,
  paginateFilterAndSortRecords,
  sanitizeAndValidateInput,
  evaluateRlsAndIdorAccess,
  executeAuditedFinancialTransaction,
  validateAndParseBusinessCsvImport,
  createInitialCrmLeads,
  computeVerifiedMarketingFunnel,
  verifyBackupRestoreIntegrity,
  evaluateMasterProductionGate,
} from './masterProductionDirectiveEngine';
import { INITIAL_BUSINESSES, INITIAL_PRODUCTS, INITIAL_SUBSCRIBERS } from '../data/seedData';

test('paginateFilterAndSortRecords enforces 20-record default limit and computes hasMore and nextOffset', () => {
  const page1 = paginateFilterAndSortRecords(INITIAL_BUSINESSES, {});
  assert.equal(page1.limit, DEFAULT_PAGE_LIMIT);
  assert.equal(page1.items.length, 20);
  assert.equal(page1.total, INITIAL_BUSINESSES.length);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.nextOffset, 20);

  const page2 = paginateFilterAndSortRecords(INITIAL_BUSINESSES, { offset: 20, limit: 20 });
  assert.equal(page2.items.length, INITIAL_BUSINESSES.length - 20);
  assert.equal(page2.hasMore, false);
  assert.equal(page2.nextOffset, null);
});

test('sanitizeAndValidateInput strips XSS and SQL injection patterns and checks required fields', () => {
  const res = sanitizeAndValidateInput(
    {
      name: 'مطعم النيل <script>alert(1)</script> DROP TABLE users',
      category: 'مطاعم',
      extra: 'javascript:evil()',
    },
    ['name', 'category', 'governorate']
  );

  assert.equal(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('governorate')));
  assert.ok(!res.sanitized.name.includes('<script>'));
  assert.ok(!res.sanitized.name.includes('DROP TABLE'));
  assert.ok(!res.sanitized.extra.includes('javascript:'));
  assert.ok(res.securityFlags.includes('XSS_PATTERN_STRIPPED'));
  assert.ok(res.securityFlags.includes('SQLI_PATTERN_STRIPPED'));
});

test('evaluateRlsAndIdorAccess enforces strict RBAC, Least Privilege, and blocks cross-tenant IDOR', () => {
  // Merchant accessing own business -> ALLOWED
  const ownAccess = evaluateRlsAndIdorAccess({
    actorRole: 'subscriber',
    actorBusinessId: 'biz_1',
    targetResourceType: 'business',
    operation: 'UPDATE',
    targetBusinessId: 'biz_1',
  });
  assert.equal(ownAccess.allowed, true);

  // Merchant attempting to update another merchant's business -> BLOCKED (IDOR)
  const crossAccess = evaluateRlsAndIdorAccess({
    actorRole: 'subscriber',
    actorBusinessId: 'biz_1',
    targetResourceType: 'business',
    operation: 'UPDATE',
    targetBusinessId: 'biz_2',
  });
  assert.equal(crossAccess.allowed, false);
  assert.equal(crossAccess.policyCode, 'RLS_IDOR_CROSS_TENANT_BLOCKED');

  // Customer attempting to access Admin Settings -> BLOCKED
  const privEscalation = evaluateRlsAndIdorAccess({
    actorRole: 'customer',
    actorUserId: 'cust_1',
    targetResourceType: 'admin_settings',
    operation: 'UPDATE',
  });
  assert.equal(privEscalation.allowed, false);
  assert.equal(privEscalation.policyCode, 'RLS_DENY_NON_ADMIN');
});

test('executeAuditedFinancialTransaction enforces idempotency keys and blocks duplicate or overdraft operations', () => {
  const usedKeys = new Set<string>();
  const wallet = { id: 'w_1', balance: 1000, totalDeposited: 1000, totalWithdrawn: 0 };

  // 1. Valid deposit
  const tx1 = executeAuditedFinancialTransaction({
    idempotencyKey: 'idem_key_001',
    existingIdempotencyKeys: usedKeys,
    wallet,
    operationType: 'deposit',
    amountEgp: 500,
    actorId: 'admin',
    actorRole: 'super_admin',
  });
  assert.equal(tx1.success, true);
  assert.equal(tx1.updatedWallet?.balance, 1500);
  assert.equal(tx1.auditRecord?.platformCommissionEgp, 0);
  usedKeys.add('idem_key_001');

  // 2. Duplicate idempotency key -> BLOCKED
  const dupTx = executeAuditedFinancialTransaction({
    idempotencyKey: 'idem_key_001',
    existingIdempotencyKeys: usedKeys,
    wallet: tx1.updatedWallet!,
    operationType: 'deposit',
    amountEgp: 500,
    actorId: 'admin',
    actorRole: 'super_admin',
  });
  assert.equal(dupTx.success, false);
  assert.equal(dupTx.duplicateBlocked, true);

  // 3. Overdraft withdrawal -> BLOCKED
  const overdraftTx = executeAuditedFinancialTransaction({
    idempotencyKey: 'idem_key_002',
    existingIdempotencyKeys: usedKeys,
    wallet: tx1.updatedWallet!,
    operationType: 'withdrawal',
    amountEgp: 5000,
    actorId: 'admin',
    actorRole: 'super_admin',
  });
  assert.equal(overdraftTx.success, false);
});

test('validateAndParseBusinessCsvImport validates Activity -> Specialty hierarchy and separates valid/invalid rows', () => {
  const csvSample = [
    'اسم النشاط,Activity,Specialty,المحافظة,المركز,الوصف',
    'مطعم قصر الشام,dining,مطاعم ومشويات,الدقهلية,المنصورة,مشويات شامية فاخرة',
    'عيادة النخبة,healthcare,عيادات ومراكز طبية,القاهرة,مدينة نصر,رعاية طبية شاملة',
    'نشاط غير مكتمل,invalid_sector,,القاهرة,المعادي,وصف',
  ].join('\n');

  const res = validateAndParseBusinessCsvImport(csvSample);
  assert.equal(res.totalRows, 3);
  assert.equal(res.validCount, 2);
  assert.equal(res.invalidCount, 1);
  assert.equal(res.validBusinesses[0].functionalGroupId, 'dining');
  assert.equal(res.validBusinesses[1].functionalGroupId, 'healthcare');
});

test('computeVerifiedMarketingFunnel computes all 9 stages from Spend to Revenue', () => {
  const leads = createInitialCrmLeads();
  const funnel = computeVerifiedMarketingFunnel({
    businesses: INITIAL_BUSINESSES,
    subscribers: INITIAL_SUBSCRIBERS,
    crmLeads: leads,
    metaPixelEvents: [{ id: 'px_1' }],
    liveOrders: [{ id: 'ord_1', totalPaidEgp: 650 }],
    walletTransactions: [{ id: 'tx_1', type: 'deposit', amount: 3500, isFreeAdminGrant: false }],
  });

  assert.equal(funnel.length, 9);
  assert.deepEqual(
    funnel.map((s) => s.stageKey),
    [
      'spend',
      'reach',
      'click',
      'lead',
      'qualified',
      'registration',
      'activation',
      'conversion',
      'revenue',
    ]
  );
  assert.ok(funnel.every((s) => s.isVerifiedFromDatabase === true));
});

test('P13: JSON round-trip remains simulated and production gate blocks untested restore and rollback', () => {
  const sampleDb = {
    schemaVersion: 'production-v18-master-directive',
    businesses: INITIAL_BUSINESSES,
    products: INITIAL_PRODUCTS,
    subscribers: INITIAL_SUBSCRIBERS,
    liveOrders: [{ id: 'ord_1', totalPaidEgp: 450 }],
    backupRecords: [{ id: 'bk_1' }],
  };

  const restoreCheck = verifyBackupRestoreIntegrity(sampleDb);
  assert.equal(restoreCheck.verified, false);
  assert.equal(restoreCheck.restoreStatus, 'SIMULATED');
  assert.match(restoreCheck.checksumSha256, /^sha256_[a-f0-9]{64}$/);
  assert.equal(restoreCheck.businessesRestorableCount, INITIAL_BUSINESSES.length);
  assert.equal(restoreCheck.productsRestorableCount, INITIAL_PRODUCTS.length);
  assert.match(restoreCheck.detailsAr, /SIMULATED/);

  const gateReport = evaluateMasterProductionGate(sampleDb);
  assert.equal(gateReport.overallClassification, 'BLOCKED');
  assert.equal(gateReport.totalGatesCount, 23);
  assert.equal(gateReport.verifiedGatesCount, 21);
  assert.equal(gateReport.gates.find((gate) => gate.gateNumber === 17)?.status, 'BLOCKED');
  assert.equal(gateReport.gates.find((gate) => gate.gateNumber === 23)?.status, 'BLOCKED');
});
