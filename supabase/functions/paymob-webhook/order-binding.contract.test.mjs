import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const webhook = await readFile(new URL("./index.ts", import.meta.url), "utf8");
const paymentIntent = await readFile(new URL("../payment-intent/index.ts", import.meta.url), "utf8");
const subscriptionIntent = await readFile(new URL("../subscription-payment-intent/index.ts", import.meta.url), "utf8");
const digitalPageIntent = await readFile(new URL("../digital-page-payment-intent/index.ts", import.meta.url), "utf8");
const mantigoIntent = await readFile(new URL("../mantigo-payment-intent/index.ts", import.meta.url), "utf8");

test("webhook bounds input, verifies query/body HMAC, and classifies before mutation", () => {
  assert.ok(webhook.includes("readBoundedPaymobJson(req)"));
  assert.ok(webhook.includes("extractPaymobHmac(req.url,raw,obj)"));
  assert.ok(webhook.includes("validatePaymobTransaction(obj,order)"));
  assert.ok(webhook.includes("classifyPaymobTransaction(obj)"));
  assert.ok(webhook.includes("buildPaymobAuditPayload(raw,obj,order)"));
  assert.ok(webhook.includes("status:disposition"));
  assert.ok(webhook.includes("p_raw_payload:auditPayload"));
  assert.ok(webhook.includes("raw_payload:auditPayload"));
  assert.ok(!webhook.includes("p_raw_payload:raw"));
  assert.ok(!webhook.includes("raw_payload:raw"));
});

test("webhook requires the signed order ID before any payment lookup", () => {
  assert.match(webhook, /if\(!eventId\|\|!paymobOrderId\|\|amount<=0\|\|!currency\)/);
  assert.ok(webhook.includes('eq("provider_order_id",paymobOrderId)'));
  assert.equal((webhook.match(/validatePaymobOrderBinding\(/g) || []).length, 4);
});

test("subscription, digital-page, and payment-intent lookups are order-ID first", () => {
  assert.ok(webhook.includes('from("subscription_payment_intents").select("id,business_id,amount,currency,status,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId)'));
  assert.ok(webhook.includes('from("digital_page_orders").select("id,user_id,amount,currency,payment_status,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId)'));
  assert.ok(webhook.includes('from("payment_intents").select("id,tenant_id,order_id,amount,currency,status,pricing_version,pricing_hash,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId)'));
  assert.doesNotMatch(webhook, /subByRef|digitalByRef|intentByRef/);
});

test("ordinary Paymob failure callbacks use the atomic database transition", () => {
  assert.ok(webhook.includes('admin.rpc("process_failed_provider_payment"'));
  assert.ok(webhook.includes("p_provider_order_id:paymobOrderId"));
  assert.ok(webhook.includes("p_raw_payload:auditPayload"));
  assert.ok(!webhook.includes('from("payment_provider_events").insert'));
  assert.ok(!webhook.includes('from("payment_intents").update({status:"FAILED"'));
});

test("MantiGO callback cross-checks the ledger's persisted Paymob order ID", () => {
  assert.ok(webhook.includes('settlement_status,metadata").filter("metadata->>paymob_intention_order_id","eq",paymobOrderId)'));
  assert.ok(webhook.includes("mantigoMetadata.paymob_intention_order_id"));
  assert.ok(webhook.includes("expectedMerchantReference:mantigo.id"));
});

test("every intention-creation path persists the Paymob order ID", () => {
  assert.ok(paymentIntent.includes("provider_order_id: providerOrderId"));
  assert.ok(subscriptionIntent.includes("provider_order_id:providerOrderId"));
  assert.ok(digitalPageIntent.includes("p_provider_order_id:providerOrderId"));
  assert.ok(mantigoIntent.includes("paymob_intention_order_id:providerOrderId"));
});

test("payment intent retries cannot create a second unbound Paymob intention", () => {
  assert.ok(paymentIntent.includes("intent.idempotent === true"));
  assert.ok(paymentIntent.includes("PAYMENT_INTENT_RETRY_REQUIRES_RECONCILIATION"));
  assert.ok(paymentIntent.includes('.is("provider_order_id", null)'));
  assert.ok(paymentIntent.includes('.is("provider_intent_id", null)'));
  assert.ok(subscriptionIntent.includes("SUBSCRIPTION_PAYMENT_RECONCILIATION_REQUIRED"));
  assert.ok(mantigoIntent.includes("PAYMENT_INTENT_RECONCILIATION_REQUIRED"));
  assert.ok(mantigoIntent.includes("extractPaymobOrderId(providerPayload)"));
  assert.ok(mantigoIntent.includes("paymob_intent_request_id: requestId"));
  assert.ok(mantigoIntent.includes("if (completionError || !completed)"));
  const reservation = mantigoIntent.indexOf('payment_status: "PENDING"');
  const providerCall = mantigoIntent.indexOf('fetch("https://accept.paymob.com/v1/intention/"');
  const persistence = mantigoIntent.indexOf("paymob_client_secret: clientSecret");
  assert.ok(reservation >= 0 && providerCall > reservation, "MantiGO must reserve before calling Paymob");
  assert.ok(persistence > providerCall, "MantiGO must persist the provider response before returning a client secret");
});

test("browser-facing recovered payment functions use the canonical Pages origin", () => {
  assert.ok(digitalPageIntent.includes('const origin="https://mantiqatix.github.io"'));
  assert.doesNotMatch(digitalPageIntent, /islamnagy2022-eng\.github\.io/);
  assert.ok(subscriptionIntent.includes('const origin="https://mantiqatix.github.io"'));
});
