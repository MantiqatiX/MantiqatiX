import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseProjectRef, resolveSupabaseUrl } from '../utils/supabaseRuntimeConfig';

// Official Production Supabase Project Reference: moyhiluyhjsujhwlyeuu
export const OFFICIAL_SUPABASE_PROJECT_REF = 'moyhiluyhjsujhwlyeuu';
export const OFFICIAL_SUPABASE_URL = 'https://moyhiluyhjsujhwlyeuu.supabase.co';
// Public publishable key for the official Production project; never used by DEMO runtime.
export const OFFICIAL_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_uHibkJqWmePR8IHF7EFPYA_JJaXpFQM';

const runtimeEnv = (typeof import.meta !== 'undefined' ? (import.meta as any).env : {}) || {};
const runtimeMode = String(runtimeEnv.VITE_MANTIQATIX_RUNTIME || '').trim().toLowerCase();
const configuredSupabaseUrl = runtimeMode === 'demo'
  ? runtimeEnv.VITE_SUPABASE_URL
  : (
      (typeof process !== 'undefined' && (process.env?.SUPABASE_URL || process.env?.VITE_SUPABASE_URL)) ||
      runtimeEnv.VITE_SUPABASE_URL
    );

// The DEMO runtime is pinned to the isolated MantiqatiX-DEMO project. A missing
// or unexpected DEMO URL disables Supabase instead of falling back to Production.
const supabaseUrl = resolveSupabaseUrl({
  runtimeMode,
  configuredUrl: configuredSupabaseUrl,
  fallbackUrl: OFFICIAL_SUPABASE_URL,
});

// Privileged service-role credentials must never be read by this browser module.
// DEMO builds accept only the explicitly configured public anon key.
const supabaseKey = runtimeMode === 'demo'
  ? String(runtimeEnv.VITE_SUPABASE_ANON_KEY || '')
  : (
      runtimeEnv.VITE_SUPABASE_ANON_KEY ||
      (typeof process !== 'undefined' &&
        (process.env?.VITE_SUPABASE_ANON_KEY || process.env?.SUPABASE_ANON_KEY)) ||
      OFFICIAL_SUPABASE_PUBLISHABLE_KEY
    );

// Explicitly expose only the project URL and public anon key used by browser requests.
// Never export or bundle a service-role credential.
export const supabasePublicApiUrl = supabaseUrl;
export const supabaseAnonKey = supabaseKey;

export const isDemoSupabaseRuntime = runtimeMode === 'demo';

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
 * Returns connection status and diagnostic details without hardcoding the
 * Production project reference when a Preview build uses the DEMO backend.
 */
export function getSupabaseConnectionStatus(): {
  configured: boolean;
  urlProvided: boolean;
  keyProvided: boolean;
  projectHost: string;
  projectRef: string;
} {
  let projectHost = '';
  try {
    projectHost = supabaseUrl ? new URL(supabaseUrl).host : '';
  } catch {
    projectHost = '';
  }
  return {
    configured: isSupabaseConfigured,
    urlProvided: Boolean(supabaseUrl),
    keyProvided: Boolean(supabaseKey),
    projectHost,
    projectRef: getSupabaseProjectRef(supabaseUrl),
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
