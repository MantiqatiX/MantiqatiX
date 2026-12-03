import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const client = await readFile(new URL("../src/lib/catalogAdminClient.ts", import.meta.url), "utf8");
const runtime = await readFile(new URL("../src/lib/supabaseClient.ts", import.meta.url), "utf8");

assert.ok(client.includes("supabasePublicApiUrl"), "catalog-admin endpoint must follow the active Supabase project URL");
assert.ok(client.includes("supabaseAnonKey"), "catalog-admin must use the active project's public API key");
assert.ok(client.includes("const CATALOG_ADMIN_URL = supabasePublicApiUrl + '/functions/v1/catalog-admin'"));
assert.ok(client.includes("apikey: supabaseAnonKey"));
assert.ok(!client.includes("OFFICIAL_SUPABASE_URL"), "catalog-admin client must not hardcode Production URL");
assert.ok(!client.includes("OFFICIAL_SUPABASE_PUBLISHABLE_KEY"), "catalog-admin client must not hardcode Production key");
assert.ok(runtime.includes("runtimeMode === 'demo'"), "runtime must distinguish DEMO");
assert.ok(runtime.includes("configuredUrl: configuredSupabaseUrl"), "runtime must use the explicitly configured DEMO URL");
assert.ok(runtime.includes("fallbackUrl: OFFICIAL_SUPABASE_URL"), "Production fallback remains centralized in runtime resolver");
assert.ok(runtime.includes("runtimeMode === 'demo'\n  ? String(runtimeEnv.VITE_SUPABASE_ANON_KEY || '')"), "DEMO must fail closed without its own public key");

console.log("CATALOG_ADMIN_RUNTIME_ROUTING=PASS; endpoint and apikey follow the active Supabase runtime");
