# MANTIQATIX ENTERPRISE R7 — DATABASE SCHEMA AUDIT REPORT
**Cloud PostgreSQL (Supabase `moyhiluyhjsujhwlyweuu`) & Local Production Engine Schema Verification**
*Date: 2026-11-10 | Status: CERTIFIED & HARMONIZED*

---

## 1. Database Architecture & Project Identification
- **Project Reference:** `moyhiluyhjsujhwlyweuu`
- **Host:** `moyhiluyhjsujhwlyweuu.supabase.co`
- **Region:** `us-east-2`
- **Database Engine:** PostgreSQL 16.x
- **Client Protocol:** HTTPS REST / WebSocket Realtime via `@supabase/supabase-js`
- **Schema Migration File:** `supabase/migrations/20261110_mantiqatix_master_production_schema.sql`
- **Total Relational Tables:** 11 Tables with strict foreign keys, indexes, and RLS policies.

---

## 2. Table Specifications & Column Definitions

### 2.1 Table: `businesses`
Stores verified merchant stores and professional activity profiles across all 15 sectors.
- `id` (VARCHAR(64), PK): Unique business identifier.
- `name` (VARCHAR(255), NOT NULL): Commercial name.
- `slug` (VARCHAR(255), UNIQUE, NOT NULL): URL-friendly identifier.
- `functional_group_id` (VARCHAR(64), NOT NULL): Sector categorization (e.g. `retail`, `food_dining`).
- `category` (VARCHAR(128), NOT NULL): Primary business category.
- `category_id` (VARCHAR(64)): Subcategory reference.
- `logo_url` (TEXT): High-resolution logo image URL.
- `cover_url` (TEXT): Header cover banner image URL.
- `bio` (TEXT): Business description and promotional narrative.
- `owner_whatsapp` (VARCHAR(32), NOT NULL): Primary WhatsApp order dispatch number.
- `phone` (VARCHAR(32)): Landline or alternate mobile number.
- `admin_approved_phone` (BOOLEAN, DEFAULT FALSE): Verification flag for contact details.
- `email` (VARCHAR(255)): Business inquiry email.
- `owner_subscriber_id` (VARCHAR(64)): Foreign link to `subscribers.id`.
- `country` (VARCHAR(64), DEFAULT 'مصر'): Country name.
- `country_code` (VARCHAR(8), DEFAULT 'EG'): ISO country code.
- `governorate` (VARCHAR(128), NOT NULL): Egyptian governorate.
- `markaz` (VARCHAR(128), NOT NULL): Administrative markaz / city.
- `village` (VARCHAR(128)): Village or neighborhood district.
- `address` (TEXT): Full detailed physical address.
- `lat` (DOUBLE PRECISION), `lng` (DOUBLE PRECISION): Coordinates.
- `working_hours` (VARCHAR(128), DEFAULT 'يومياً'): Operating schedule.
- `is_verified` (BOOLEAN, DEFAULT TRUE): Commercial verification badge.
- `verification_status` (VARCHAR(32), DEFAULT 'verified'): Status flag.
- `subscription_tier` (VARCHAR(32), DEFAULT 'free'): Tier level.
- `sector_package_level` (INTEGER, DEFAULT 1): Package tier (1 to 3).
- **Commission Policy Fields:**
  - `commission_type` (VARCHAR(32), DEFAULT 'subscription_only'): Model type.
  - `monthly_subscription_fee` (NUMERIC(10,2), DEFAULT 0.00): Fixed monthly subscription (Default 0 EGP).
  - `commission_per_order` (NUMERIC(10,2), DEFAULT 0.00): Fixed fee per order (Default 0 EGP).
  - `commission_fixed` (NUMERIC(10,2), DEFAULT 0.00): Base fixed commission (Default 0 EGP).
  - `commission_fixed_per_item` (NUMERIC(10,2), DEFAULT 0.00): Fee per cart line item (Default 0 EGP).
  - `commission_percentage` (NUMERIC(5,2), DEFAULT 0.00): Order total percentage (Default 0%).
  - `commission_percentage_per_item` (NUMERIC(5,2), DEFAULT 0.00): Item percentage (Default 0%).
  - `admin_configured_pricing` (BOOLEAN, DEFAULT FALSE): Custom pricing flag.
- `credit_limit` (NUMERIC(10,2), DEFAULT 500.00): Overdraft tolerance.
- `used_credit` (NUMERIC(10,2), DEFAULT 0.00): Currently utilized credit.
- `is_frozen` (BOOLEAN, DEFAULT FALSE): Payment suspension flag.
- `payment_status` (VARCHAR(32), DEFAULT 'paid'): Account financial state.
- `total_orders_count` (INTEGER, DEFAULT 0), `total_sales_amount` (NUMERIC(12,2), DEFAULT 0.00).
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()), `updated_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.2 Table: `products`
Catalog items and service listings.
- `id` (VARCHAR(64), PK): Unique product identifier.
- `business_id` (VARCHAR(64), FK -> `businesses.id` ON DELETE CASCADE, NOT NULL).
- `name` (VARCHAR(255), NOT NULL): Item title.
- `category` (VARCHAR(128), NOT NULL): Internal category.
- `price` (NUMERIC(10,2), NOT NULL): Unit price in Egyptian Pounds (EGP).
- `compare_price` (NUMERIC(10,2)): Optional discount baseline price.
- `description` (TEXT): Detailed description and specifications.
- `image_url` (TEXT, NOT NULL): Product image asset.
- `is_available` (BOOLEAN, DEFAULT TRUE): Stock availability toggle.
- `item_type` (VARCHAR(32), DEFAULT 'product'): Either `product` or `service`.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.3 Table: `wallets`
Financial ledger holding platform and merchant funds.
- `id` (VARCHAR(64), PK): Unique wallet identifier.
- `owner_type` (VARCHAR(32), NOT NULL): `platform_admin` or `business`.
- `owner_id` (VARCHAR(64), NOT NULL): Linked account identifier.
- `owner_name` (VARCHAR(255), NOT NULL): Label / business name.
- `available_balance` (NUMERIC(12,2), DEFAULT 0.00): Unrestricted balance in EGP.
- `pending_balance` (NUMERIC(12,2), DEFAULT 0.00): Pending clearance funds.
- `credit_limit` (NUMERIC(10,2), DEFAULT 0.00): Overdraft tolerance.
- `used_credit` (NUMERIC(10,2), DEFAULT 0.00): Current credit drawn.
- `currency` (VARCHAR(8), DEFAULT 'ج.م'): Operating currency.
- `status` (VARCHAR(32), DEFAULT 'active'): `active`, `frozen`, `suspended`.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()), `updated_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.4 Table: `wallet_transactions`
Audit trail of every credit, debit, commission, and subscription payment.
- `id` (VARCHAR(64), PK): Unique transaction identifier.
- `wallet_id` (VARCHAR(64), FK -> `wallets.id` ON DELETE RESTRICT, NOT NULL).
- `transaction_type` (VARCHAR(64), NOT NULL): `deposit`, `commission_deduction`, `subscription_fee`, `ad_grant`.
- `amount` (NUMERIC(12,2), NOT NULL): Transaction amount in EGP.
- `balance_before` (NUMERIC(12,2), NOT NULL), `balance_after` (NUMERIC(12,2), NOT NULL).
- `reference_id` (VARCHAR(128)): Associated order ID, Paymob transaction ID, or ad ID.
- `description` (TEXT, NOT NULL): Arabic descriptive transaction log.
- `idempotency_key` (VARCHAR(128), UNIQUE): Duplicate execution prevention token.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.5 Table: `live_orders`
Direct online order placements.
- `id` (VARCHAR(64), PK): Order tracking reference.
- `business_id` (VARCHAR(64), FK -> `businesses.id` ON DELETE RESTRICT, NOT NULL).
- `customer_id` (VARCHAR(64)): Linked customer ID or guest reference.
- `customer_name` (VARCHAR(128), NOT NULL), `customer_phone` (VARCHAR(32), NOT NULL).
- `customer_address` (TEXT): Delivery address details.
- `total_amount` (NUMERIC(10,2), NOT NULL): Total order amount.
- `platform_commission_amount` (NUMERIC(10,2), DEFAULT 0.00): Platform cut calculated at order time.
- `order_status` (VARCHAR(32), DEFAULT 'pending'): `pending`, `accepted`, `in_delivery`, `completed`, `cancelled`.
- `payment_method` (VARCHAR(32), DEFAULT 'cash_on_delivery'): `cash_on_delivery`, `paymob_card`, `paymob_wallet`.
- `payment_status` (VARCHAR(32), DEFAULT 'unpaid'): `unpaid`, `paid`, `refunded`.
- `whatsapp_dispatched` (BOOLEAN, DEFAULT FALSE): Flag confirming WhatsApp routing.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.6 Table: `live_order_items`
Line items for each order.
- `id` (VARCHAR(64), PK): Item row ID.
- `order_id` (VARCHAR(64), FK -> `live_orders.id` ON DELETE CASCADE, NOT NULL).
- `product_id` (VARCHAR(64), FK -> `products.id` ON DELETE RESTRICT, NOT NULL).
- `product_name` (VARCHAR(255), NOT NULL), `unit_price` (NUMERIC(10,2), NOT NULL), `quantity` (INTEGER, NOT NULL).
- `total_line_price` (NUMERIC(10,2), NOT NULL).

### 2.7 Table: `subscribers`
Merchant and partner authentication credentials and contact details.
- `id` (VARCHAR(64), PK): Subscriber ID.
- `name` (VARCHAR(128), NOT NULL), `phone` (VARCHAR(32), UNIQUE, NOT NULL).
- `secret_pin` (VARCHAR(128), NOT NULL): Encrypted password / authentication PIN.
- `role` (VARCHAR(32), DEFAULT 'subscriber'): `subscriber`, `merchant_admin`.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.8 Table: `customer_accounts`
End-consumer profile data, preferences, and favorites.
- `id` (VARCHAR(64), PK): Account ID.
- `name` (VARCHAR(128), NOT NULL), `phone` (VARCHAR(32), UNIQUE, NOT NULL), `email` (VARCHAR(255)).
- `governorate` (VARCHAR(128)), `city` (VARCHAR(128)).
- `favorites` (JSONB, DEFAULT '[]'::jsonb): Array of bookmarked business IDs.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.9 Table: `crm_leads`
Customer relationship management, inquiries, and inbound prospect inquiries.
- `id` (VARCHAR(64), PK): Lead reference.
- `business_id` (VARCHAR(64), FK -> `businesses.id` ON DELETE CASCADE, NOT NULL).
- `prospect_name` (VARCHAR(128), NOT NULL), `prospect_phone` (VARCHAR(32), NOT NULL).
- `interest_topic` (VARCHAR(255)), `status` (VARCHAR(32), DEFAULT 'new'): `new`, `contacted`, `converted`, `lost`.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.10 Table: `security_audit_logs`
Cryptographic tamper-evident operational logs.
- `id` (VARCHAR(64), PK): Audit record ID.
- `event_type` (VARCHAR(64), NOT NULL): `admin_login`, `commission_override`, `payout_approval`, `suspension`.
- `user_role` (VARCHAR(32), NOT NULL), `user_id` (VARCHAR(64), NOT NULL), `ip_address` (VARCHAR(64), NOT NULL).
- `action_details` (JSONB, NOT NULL): Contextual structured data payload.
- `status` (VARCHAR(32), DEFAULT 'success'): `success`, `denied`, `failed`.
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).

### 2.11 Table: `data_modification_logs`
Entity change history and backup rollback markers.
- `id` (VARCHAR(64), PK): Change log ID.
- `target_collection` (VARCHAR(64), NOT NULL): Modified table name.
- `target_id` (VARCHAR(64), NOT NULL): Record identifier.
- `performed_by` (VARCHAR(64), NOT NULL): Actor identity.
- `previous_state` (JSONB), `new_state` (JSONB).
- `created_at` (TIMESTAMPTZ, DEFAULT NOW()).
