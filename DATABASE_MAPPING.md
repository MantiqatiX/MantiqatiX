# MANTIQATIX ENTERPRISE R7 — DATABASE MAPPING DIRECTORY
**Full-Platform React UI Components to Cloud/Server PostgreSQL Tables Mapping**
*Version: R7 Production | Harmonization: 100% Complete*

---

## 1. Public & Customer Experience

| UI Component | File Path | Linked Database Tables | Operations | Security Enforcement |
|---|---|---|---|---|
| **Public Catalog** | `src/components/public/PublicCatalog.tsx` | `businesses`, `products` | `SELECT` | Public read access, filtered by verified status (`is_verified = true`) |
| **Storefront Profile** | `src/components/merchant/StoreFrontView.tsx` | `businesses`, `products` | `SELECT` | Public read access, isolated by slug/ID |
| **Cart & Checkout Drawer** | `src/components/customer/CartDrawer.tsx` | `live_orders`, `live_order_items` | `INSERT` | Server-calculated totals, rate limited per IP, WhatsApp message generation |
| **Customer Portal** | `src/components/customer/CustomerPortal.tsx` | `customer_accounts`, `live_orders` | `SELECT`, `UPDATE` | Self-access token verification |
| **Inbound Inquiry Form** | `src/components/public/ContactModal.tsx` | `crm_leads` | `INSERT` | Public rate-limited submission, reCAPTCHA / Honeypot protected |

---

## 2. Merchant & Business Management

| UI Component | File Path | Linked Database Tables | Operations | Security Enforcement |
|---|---|---|---|---|
| **Merchant Dashboard** | `src/components/merchant/MerchantDashboard.tsx` | `businesses`, `products`, `wallets` | `SELECT`, `UPDATE` | Owner authentication, isolated tenant data (IDOR prevention) |
| **Catalog Management** | `src/components/merchant/MerchantProductsTab.tsx` | `products` | `INSERT`, `UPDATE`, `DELETE` | Business owner verification, 150 item max ceiling enforced server-side |
| **Store Orders Ledger** | `src/components/merchant/MerchantOrdersTab.tsx` | `live_orders`, `live_order_items` | `SELECT`, `UPDATE` | Status update authorized only for owning business ID |
| **Merchant Wallet & Billing** | `src/components/merchant/MerchantWalletTab.tsx` | `wallets`, `wallet_transactions` | `SELECT` | Read-only ledger view; balances altered strictly via server mutations |
| **Marketing Plan Generator** | `src/components/merchant/MerchantMarketingTab.tsx` | `businesses` | `SELECT` | Gemini AI call proxied via server endpoint `/api/ai/marketing-plan` |

---

## 3. Super Admin & Governance Operations

| UI Component | File Path | Linked Database Tables | Operations | Security Enforcement |
|---|---|---|---|---|
| **Unified Enterprise Dashboard** | `src/components/admin/UnifiedEnterpriseDashboard.tsx` | All 11 Tables | `SELECT`, `UPDATE`, `AUDIT` | Master `super_admin` token verification (HMAC-SHA256) |
| **Business Directory Admin** | `src/components/admin/BusinessAdminTab.tsx` | `businesses`, `subscribers` | `SELECT`, `UPDATE`, `INSERT` | Verification status toggle, freeze/unfreeze account |
| **Commission Rules Engine** | `src/components/admin/AdminCommissionRulesScreen.tsx` | `businesses` | `SELECT`, `UPDATE` | Single and bulk commission override, audit logged in `security_audit_logs` |
| **Supabase Cloud Sync & Backup** | `src/components/admin/AdminSupabaseBackupScreen.tsx` | All 11 Tables | `SYNC`, `PULL`, `BACKUP` | Admin-only two-way sync, probe latency testing, schema export |
| **Security & Operational Audit** | `src/components/admin/AuditLogsTab.tsx` | `security_audit_logs`, `data_modification_logs` | `SELECT` | Read-only tamper-evident logs |
| **Financial Ledger & Billing** | `src/components/admin/FinancialLedgerTab.tsx` | `wallets`, `wallet_transactions` | `SELECT`, `INSERT` | Double-entry validation, manual balance adjustments with required admin reason |

---

## 4. API Endpoints to Database Table Routing

```
Endpoint: POST /api/orders
  -> INSERT INTO live_orders
  -> INSERT INTO live_order_items
  -> UPDATE businesses (increment order count & sales volume)
  -> UPDATE wallets (apply commission calculation if non-zero)

Endpoint: POST /api/finance/audited-transaction
  -> SELECT FROM wallets (validate balance / credit limit)
  -> UPDATE wallets (atomic debit / credit)
  -> INSERT INTO wallet_transactions (idempotency key required)
  -> INSERT INTO security_audit_logs

Endpoint: POST /api/admin/commission/bulk-update
  -> UPDATE businesses (batch apply commission policies)
  -> INSERT INTO data_modification_logs
  -> INSERT INTO security_audit_logs

Endpoint: POST /api/supabase/sync
  -> UPSERT INTO businesses
  -> UPSERT INTO products
  -> UPSERT INTO wallets
  -> UPSERT INTO security_audit_logs
```
