import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { findCurrentPublicDemoPrice, isPublicDemoPurchaseItem } from "./guards.ts";
import { getExplicitPublicContact } from "./contact-visibility.mjs";

const allowedOrigins = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "https://mnti-demo.vercel.app",
]);
const isAllowedOrigin = (origin: string | null) =>
  origin === null ||
  allowedOrigins.has(origin) ||
  /^https:\/\/mnti-demo-[a-z0-9-]+-islamnagy2022-6503\.vercel\.app$/i.test(origin);
const headers = (origin: string | null) => ({
  ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
});
const reply = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: headers(origin) });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !isAllowedOrigin(origin)) return reply({ error: "ORIGIN_NOT_ALLOWED" }, 403, origin);
    return new Response("ok", { status: 200, headers: headers(origin) });
  }
  if (origin && !isAllowedOrigin(origin)) return reply({ error: "ORIGIN_NOT_ALLOWED" }, 403, origin);
  if (req.method !== "POST") return reply({ error: "METHOD_NOT_ALLOWED" }, 405, origin);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply({ error: "INVALID_BODY" }, 400, origin);
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ error: "INVALID_JSON" }, 400, origin);
  }
  const businessId = String(body.businessId || "");
  const requestedBranchId = body.branchId == null ? "" : String(body.branchId);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(businessId)) return reply({ error: "INVALID_BUSINESS_ID" }, 400, origin);
  if (requestedBranchId && !/^[0-9a-f-]{36}$/i.test(requestedBranchId)) return reply({ error: "INVALID_BRANCH_ID" }, 400, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) return reply({ error: "SERVER_MISCONFIGURED" }, 500, origin);
  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });

  const { data: business, error: businessError } = await admin.from("businesses")
    .select("id,tenant_id,name,status,settings")
    .eq("id", businessId).eq("tenant_id", "MNTY-PLATFORM").eq("status", "ACTIVE").maybeSingle();
  if (businessError) return reply({ error: "PUBLIC_CATALOG_LOOKUP_FAILED" }, 500, origin);
  const sectorCode = String(business?.settings?.sector_code || "").toUpperCase();
  if (!business || business.settings?.environment !== "DEMO" || !["FOOD", "PHARMACY", "DOCTOR", "STORE"].includes(sectorCode)) {
    return reply({ error: "DEMO_BUSINESS_NOT_FOUND" }, 404, origin);
  }

  // Being a DEMO business is not publication consent. Require the same explicit
  // business-level publish switch used by the catalog management API.
  if (business.settings?.catalog_public_enabled !== true) {
    return reply({ error: "CATALOG_NOT_PUBLISHED" }, 404, origin);
  }

  let branchQuery = admin.from("branches")
    .select("id,name,phone,address,status,settings,created_at")
    .eq("business_id", businessId).eq("tenant_id", "MNTY-PLATFORM").eq("status", "ACTIVE")
    .order("created_at", { ascending: true }).limit(50);
  if (requestedBranchId) branchQuery = branchQuery.eq("id", requestedBranchId);
  const { data: branches, error: branchError } = await branchQuery;
  if (branchError) return reply({ error: "PUBLIC_CATALOG_BRANCH_LOOKUP_FAILED" }, 500, origin);
  const branch = (branches || []).find((row: any) => row.settings?.environment === "DEMO");
  if (!branch) return reply({ error: "DEMO_BRANCH_NOT_FOUND" }, 404, origin);

  const { data: rawItems, error: itemsError } = await admin.from("catalog_items")
    .select("id,tenant_id,business_id,name_ar,description,item_type,branch_id,metadata,status,created_at")
    .eq("tenant_id", "MNTY-PLATFORM").eq("business_id", businessId).eq("status", "ACTIVE")
    .order("created_at", { ascending: false }).limit(500);
  if (itemsError) return reply({ error: "PUBLIC_CATALOG_ITEMS_FAILED" }, 500, origin);
  const publicScope = { tenantId: "MNTY-PLATFORM", businessId, branchId: String(branch.id) };
  const items = (rawItems || []).filter((item: any) => isPublicDemoPurchaseItem(item, publicScope));
  const itemIds = items.map((item: any) => item.id);
  let rawPrices: any[] = [];
  if (itemIds.length) {
    const { data: prices, error: pricesError } = await admin.from("catalog_item_prices")
      .select("catalog_item_id,branch_id,currency,unit_price,version,status,effective_from,effective_to")
      .eq("tenant_id", "MNTY-PLATFORM").eq("status", "ACTIVE").in("catalog_item_id", itemIds)
      .lte("effective_from", new Date().toISOString()).limit(1000);
    if (pricesError) return reply({ error: "PUBLIC_CATALOG_PRICES_FAILED" }, 500, origin);
    rawPrices = prices || [];
  }
  const nowIso = new Date().toISOString();
  const publicItems = items.flatMap((item: any) => {
    const price = findCurrentPublicDemoPrice(rawPrices, String(item.id), String(branch.id), nowIso);
    if (!price) return [];
    return [{
      id: item.id,
      name: String(item.name_ar || ""),
      description: String(item.description || ""),
      itemType: String(item.item_type || "PRODUCT").toUpperCase(),
      stock: Number(item.metadata?.demo_stock ?? 0),
      price: Number(price.unit_price),
      currency: String(price.currency || "EGP"),
    }];
  });

  // Catalog publication and public contact disclosure are separate permissions.
  // The helper returns empty contact fields unless both owner opt-in and the
  // server-written consent audit verification flag are present.
  const profile = business.settings?.catalog_profile && typeof business.settings.catalog_profile === "object"
    ? business.settings.catalog_profile : {};
  const publicContact = getExplicitPublicContact({
    ...profile,
    phone: profile.phone || business.settings?.phone,
  }, branch);

  // Public whitelist only: never return memberships, emails, orders, appointments,
  // internal provider IDs, raw settings, or Auth data.
  return reply({
    ok: true,
    environment: "DEMO",
    business: {
      id: business.id, name: String(business.name || ""), sectorCode,
      description: String(business.settings?.description || ""),
      phone: publicContact.phoneDisplay || publicContact.whatsappNumber,
      city: String(business.settings?.city || ""),
    },
    branch: {
      id: branch.id,
      name: String(branch.name || ""),
      phone: publicContact.phoneDisplay,
      address: publicContact.address,
    },
    items: publicItems,
    paymentsEnabled: false,
  }, 200, origin);
});
