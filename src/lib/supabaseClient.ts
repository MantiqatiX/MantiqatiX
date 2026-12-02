import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Official Production Supabase Project Reference: moyhiluyhjsujhwlyeuu
export const OFFICIAL_SUPABASE_PROJECT_REF = 'moyhiluyhjsujhwlyeuu';
export const OFFICIAL_SUPABASE_URL = 'https://moyhiluyhjsujhwlyeuu.supabase.co';
// Public browser key: safe for client use; row access is still controlled by RLS and Edge Functions.
export const OFFICIAL_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_uHibkJqWmePR8IHF7EFPYA_JJaXpFQM';

// Read from environment or fallback to official URL
const supabaseUrl =
  (typeof process !== 'undefined' && (process.env?.SUPABASE_URL || process.env?.VITE_SUPABASE_URL)) ||
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SUPABASE_URL) ||
  OFFICIAL_SUPABASE_URL;

// This shared client is safe for browser use: privileged service-role credentials
// are server-only and must never be read by a browser-importable module.
const supabaseKey =
  (typeof import.meta !== 'undefined' &&
    (import.meta as any).env?.VITE_SUPABASE_ANON_KEY) ||
  (typeof process !== 'undefined' &&
    (process.env?.VITE_SUPABASE_ANON_KEY || process.env?.SUPABASE_ANON_KEY)) ||
  OFFICIAL_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Returns connection status and diagnostic details
 */
export function getSupabaseConnectionStatus(): {
  configured: boolean;
  urlProvided: boolean;
  keyProvided: boolean;
  projectHost: string;
  projectRef: string;
} {
  return {
    configured: isSupabaseConfigured,
    urlProvided: Boolean(supabaseUrl),
    keyProvided: Boolean(supabaseKey),
    projectHost: supabaseUrl ? new URL(supabaseUrl).host : '',
    projectRef: OFFICIAL_SUPABASE_PROJECT_REF,
  };
}

/**
 * Production Supabase Schema Mapping
 * Details all 11 enterprise tables, primary keys, and foreign relations
 */
export const SUPABASE_PRODUCTION_SCHEMA_MAPPING = {
  projectRef: OFFICIAL_SUPABASE_PROJECT_REF,
  projectUrl: OFFICIAL_SUPABASE_URL,
  tables: [
    {
      tableName: 'businesses',
      description: 'الأنشطة التجارية والخدمية عبر 15 قطاعاً وظيفياً',
      primaryKey: 'id',
      foreignKeys: [{ column: 'owner_subscriber_id', references: 'subscribers.id' }],
      rlsPolicy: 'SELECT public; INSERT/UPDATE/DELETE authenticated owner or admin',
      defaultCommission: 'All-Zero (0 EGP commission and 0 EGP monthly fee by default)',
    },
    {
      tableName: 'products',
      description: 'المنتجات والخدمات (حتى 150 صنفاً لكل نشاط)',
      primaryKey: 'id',
      foreignKeys: [{ column: 'business_id', references: 'businesses.id' }],
      rlsPolicy: 'SELECT public; INSERT/UPDATE/DELETE business owner or admin',
    },
    {
      tableName: 'wallets',
      description: 'محافظ المنصة والأنشطة والأدمن وسجل الأرصدة',
      primaryKey: 'id',
      foreignKeys: [],
      rlsPolicy: 'SELECT owner or admin; UPDATE restricted to financial ledger',
    },
    {
      tableName: 'wallet_transactions',
      description: 'سجل العمليات المالية المدققة (Double-Entry Financial Ledger)',
      primaryKey: 'id',
      foreignKeys: [{ column: 'wallet_id', references: 'wallets.id' }],
      rlsPolicy: 'SELECT wallet owner or admin; INSERT restricted to server transactions',
    },
    {
      tableName: 'live_orders',
      description: 'طلبات الشراء والخدمات المباشرة وتتبع الطلب',
      primaryKey: 'id',
      foreignKeys: [{ column: 'business_id', references: 'businesses.id' }],
      rlsPolicy: 'SELECT customer or merchant owner; INSERT public customer order',
    },
    {
      tableName: 'live_order_items',
      description: 'أصناف وتفاصيل الطلب المباشر',
      primaryKey: 'id',
      foreignKeys: [
        { column: 'order_id', references: 'live_orders.id' },
        { column: 'product_id', references: 'products.id' },
      ],
      rlsPolicy: 'SELECT order participants; INSERT order creation',
    },
    {
      tableName: 'subscribers',
      description: 'حسابات أصحاب الأعمال والتجار والمشرفين',
      primaryKey: 'id',
      foreignKeys: [],
      rlsPolicy: 'SELECT own profile or admin; UPDATE own credentials',
    },
    {
      tableName: 'customer_accounts',
      description: 'حسابات العملاء والمتسوقين',
      primaryKey: 'id',
      foreignKeys: [],
      rlsPolicy: 'SELECT own account; INSERT customer registration',
    },
    {
      tableName: 'crm_leads',
      description: 'إدارة العملاء المحتملين وطلبات الاستفسار',
      primaryKey: 'id',
      foreignKeys: [{ column: 'business_id', references: 'businesses.id' }],
      rlsPolicy: 'SELECT business owner or admin; INSERT public inquiry',
    },
    {
      tableName: 'security_audit_logs',
      description: 'سجلات التدقيق الأمني ومراقبة العمليات الحساسة',
      primaryKey: 'id',
      foreignKeys: [],
      rlsPolicy: 'SELECT admin only; INSERT server-side audit engine only',
    },
    {
      tableName: 'data_modification_logs',
      description: 'سجل التعديلات على البيانات وتتبع التغييرات',
      primaryKey: 'id',
      foreignKeys: [],
      rlsPolicy: 'SELECT admin only; INSERT server-side logger only',
    },
  ],
};
