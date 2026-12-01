-- ============================================================================
-- MantiqaTix Enterprise Platform — Official Production Database Schema & RLS
-- Version: production-v19-flexible-commission
-- Reference: MANTIQATIX — MASTER FINAL PRODUCTION DEVELOPMENT DIRECTIVE
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Businesses Table (الأنشطة التجارية والخدمية across 15 Functional Sectors)
CREATE TABLE IF NOT EXISTS public.businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  functional_group_id TEXT NOT NULL,
  category TEXT NOT NULL,
  category_id TEXT,
  logo_url TEXT NOT NULL,
  cover_url TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  owner_whatsapp TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  admin_approved_phone BOOLEAN NOT NULL DEFAULT FALSE,
  email TEXT,
  owner_subscriber_id TEXT,
  country TEXT NOT NULL DEFAULT 'مصر',
  country_code TEXT NOT NULL DEFAULT 'EG',
  governorate TEXT NOT NULL,
  markaz TEXT NOT NULL,
  village TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  working_hours TEXT NOT NULL DEFAULT 'يومياً',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  subscription_tier TEXT NOT NULL DEFAULT 'free',
  sector_package_level INTEGER NOT NULL DEFAULT 1,
  -- Default for everyone is ALL ZERO (0 commission and 0 subscription) until Admin configures it
  commission_type TEXT NOT NULL DEFAULT 'subscription_only',
  monthly_subscription_fee NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  commission_per_order NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  commission_fixed NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  commission_fixed_per_item NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  commission_percentage NUMERIC(6,2) NOT NULL DEFAULT 0.00,
  commission_percentage_per_item NUMERIC(6,2) NOT NULL DEFAULT 0.00,
  admin_configured_pricing BOOLEAN NOT NULL DEFAULT FALSE,
  credit_limit NUMERIC(12,2) NOT NULL DEFAULT 500.00,
  used_credit NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  is_frozen BOOLEAN NOT NULL DEFAULT FALSE,
  payment_status TEXT NOT NULL DEFAULT 'paid',
  total_orders_count INTEGER NOT NULL DEFAULT 0,
  total_sales_amount NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_businesses_sector ON public.businesses(functional_group_id);
CREATE INDEX IF NOT EXISTS idx_businesses_geo ON public.businesses(governorate, markaz);
CREATE INDEX IF NOT EXISTS idx_businesses_owner ON public.businesses(owner_subscriber_id);

-- 2. Products & Services Table (المنتجات والخدمات)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  compare_price NUMERIC(12,2),
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  item_type TEXT NOT NULL DEFAULT 'product',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_business ON public.products(business_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);

-- 3. Wallets & Financial Ledger Tables (المحافظ وسجل المعاملات المالية المدققة)
CREATE TABLE IF NOT EXISTS public.wallets (
  id TEXT PRIMARY KEY,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('admin', 'business', 'subscriber')),
  owner_id TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  available_balance NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  pending_balance NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  credit_limit NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  used_credit NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  currency TEXT NOT NULL DEFAULT 'ج.م',
  status TEXT NOT NULL DEFAULT 'active',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id TEXT PRIMARY KEY,
  wallet_id TEXT NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdrawal', 'commission_deduction', 'ad_payment', 'admin_free_ad_grant', 'cashback', 'credit_settlement')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  balance_after NUMERIC(14,2) NOT NULL,
  description TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  reference_id TEXT,
  idempotency_key TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_wallet ON public.wallet_transactions(wallet_id);

-- 4. Live Orders & Invoices Table (الطلبات الحية والفواتير الإلكترونية)
CREATE TABLE IF NOT EXISTS public.live_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  business_id TEXT NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  sector_id TEXT NOT NULL,
  governorate TEXT NOT NULL,
  markaz TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_egp NUMERIC(14,2) NOT NULL,
  paymob_fee_egp NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  total_paid_egp NUMERIC(14,2) NOT NULL,
  platform_commission_egp NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  commission_type TEXT NOT NULL DEFAULT 'subscription_only',
  commission_formula_ar TEXT,
  merchant_net_revenue_egp NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  wallet_commission_deducted BOOLEAN NOT NULL DEFAULT FALSE,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  payment_status TEXT NOT NULL DEFAULT 'cod_pending',
  fulfillment_status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_business ON public.live_orders(business_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON public.live_orders(customer_phone);

-- 5. Security & Financial Audit Logs (سجلات التدقيق الأمني والمالي)
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id TEXT PRIMARY KEY,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action_type TEXT NOT NULL,
  severity TEXT NOT NULL,
  details TEXT NOT NULL,
  signature_hmac TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.financial_audit_logs (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE NOT NULL,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  business_id TEXT,
  wallet_id TEXT,
  operation_type TEXT NOT NULL,
  amount_egp NUMERIC(14,2) NOT NULL,
  platform_commission_egp NUMERIC(14,2) NOT NULL DEFAULT 0.00,
  balance_before_egp NUMERIC(14,2) NOT NULL,
  balance_after_egp NUMERIC(14,2) NOT NULL,
  audit_hash_sha256 TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — STRICT TENANT ISOLATION & IDOR PREVENTION
-- ============================================================================

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public Catalog Read Access for Verified Unfrozen Businesses
CREATE POLICY "Public can view verified businesses" ON public.businesses
  FOR SELECT USING (is_verified = TRUE AND is_frozen = FALSE);

-- Merchant can update only their own assigned business; Super Admin can manage all
CREATE POLICY "Merchant isolated update own business" ON public.businesses
  FOR UPDATE USING (
    auth.jwt() ->> 'role' IN ('admin', 'super_admin')
    OR owner_subscriber_id = (auth.jwt() ->> 'sub')
  );

-- Products RLS: Public read, Merchant isolated write to own business_id only
CREATE POLICY "Public can view available products" ON public.products
  FOR SELECT USING (TRUE);

CREATE POLICY "Merchant isolated write own products" ON public.products
  FOR ALL USING (
    auth.jwt() ->> 'role' IN ('admin', 'super_admin')
    OR business_id IN (
      SELECT id FROM public.businesses WHERE owner_subscriber_id = (auth.jwt() ->> 'sub')
    )
  );

-- Wallets RLS: Strictly isolated to wallet owner or Super Admin
CREATE POLICY "Wallet owner or Admin read access" ON public.wallets
  FOR SELECT USING (
    auth.jwt() ->> 'role' IN ('admin', 'super_admin')
    OR owner_id = (auth.jwt() ->> 'sub')
  );

-- Audit Logs: Strictly Super Admin read-only, Server-only insert
CREATE POLICY "Super Admin only audit log access" ON public.security_audit_logs
  FOR SELECT USING (auth.jwt() ->> 'role' = 'super_admin');

CREATE POLICY "Super Admin only financial audit access" ON public.financial_audit_logs
  FOR SELECT USING (auth.jwt() ->> 'role' = 'super_admin');
