import assert from "node:assert/strict";

const supabaseUrl = (process.env.SUPABASE_URL || "https://moyhiluyhjsujhwlyeuu.supabase.co").replace(/\/+$/, "");
const origin = "https://mantiqatix.github.io";
const endpoint = supabaseUrl + "/functions/v1/catalog-admin";

async function request(url, init) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

const preflight = await request(endpoint, {
  method: "OPTIONS",
  headers: {
    Origin: origin,
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": "authorization,content-type",
  },
});

assert.equal(preflight.status, 200, "catalog-admin preflight failed: HTTP " + preflight.status);
assert.equal(preflight.headers.get("access-control-allow-origin"), origin, "catalog-admin must allow the canonical GitHub Pages origin exactly");
assert.match(preflight.headers.get("access-control-allow-methods") || "", /POST/i, "catalog-admin must allow POST");
const allowedHeaders = (preflight.headers.get("access-control-allow-headers") || "").toLowerCase();
assert.match(allowedHeaders, /authorization/, "catalog-admin must allow Authorization");
assert.match(allowedHeaders, /content-type/, "catalog-admin must allow Content-Type");

const unauthenticated = await request(endpoint, {
  method: "POST",
  headers: { Origin: origin, "Content-Type": "application/json" },
  body: JSON.stringify({ action: "BUSINESS_LIST" }),
});
assert.equal(unauthenticated.status, 401, "Unauthenticated catalog-admin request must be rejected (HTTP " + unauthenticated.status + ")");
assert.equal(unauthenticated.headers.get("access-control-allow-origin"), origin, "401 response must remain readable to the canonical origin");
const body = await unauthenticated.json();
assert.equal(body?.error, "AUTH_REQUIRED", "catalog-admin must enforce its own bearer-token authentication");

const invalidBearer = await request(endpoint, {
  method: "POST",
  headers: {
    Origin: origin,
    "Content-Type": "application/json",
    Authorization: "Bearer invalid-smoke-token",
  },
  body: JSON.stringify({ action: "BUSINESS_LIST" }),
});
assert.equal(invalidBearer.status, 401, "Invalid bearer tokens must be rejected (HTTP " + invalidBearer.status + ")");
assert.equal(invalidBearer.headers.get("access-control-allow-origin"), origin, "401 invalid-token responses must remain readable to the canonical origin");
const invalidBearerBody = await invalidBearer.json();
assert.equal(invalidBearerBody?.error, "AUTH_REQUIRED", "catalog-admin must validate bearer tokens with Supabase Auth");

const hostile = await request(endpoint, {
  method: "OPTIONS",
  headers: {
    Origin: "https://not-allowed.invalid",
    "Access-Control-Request-Method": "POST",
  },
});
assert.equal(hostile.status, 403, "catalog-admin must reject an unknown Origin");

console.log("CATALOG_ADMIN_ORIGIN_SMOKE=PASS; canonical OPTIONS=200; no-token POST=401; invalid-bearer POST=401; unknown Origin=403; bearer verification enforced");
