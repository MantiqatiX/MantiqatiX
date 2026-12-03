import test from "node:test";
import assert from "node:assert/strict";
import { classifyPaymobTransaction, extractPaymobHmac, extractPaymobOrderId, validatePaymobTransaction } from "./transaction-disposition.mjs";
const callback=(overrides={})=>({id:12345,amount_cents:5000,currency:"EGP",pending:false,success:true,error_occured:false,is_auth:false,is_capture:false,is_standalone_payment:true,is_refunded:false,is_voided:false,...overrides});
test("accepts successful standalone payment without a capture flag",()=>assert.equal(classifyPaymobTransaction(callback()),"SUCCEEDED"));
test("accepts a captured authorization",()=>assert.equal(classifyPaymobTransaction(callback({is_auth:true,is_capture:true,is_standalone_payment:false})),"SUCCEEDED"));
test("does not settle a pending provider action",()=>assert.equal(classifyPaymobTransaction(callback({pending:true,success:false})),"PENDING"));
test("keeps authorization-only transaction unsettled until capture",()=>assert.equal(classifyPaymobTransaction(callback({is_auth:true,is_capture:false,is_standalone_payment:false})),"AUTHORIZED"));
test("classifies unsuccessful transaction as failed",()=>assert.equal(classifyPaymobTransaction(callback({success:false,error_occured:true})),"FAILED"));
test("blocks signed refunded and voided states",()=>{
 assert.equal(classifyPaymobTransaction(callback({is_refunded:true})),"REVERSAL_REQUIRES_RECONCILIATION");
 assert.equal(classifyPaymobTransaction(callback({is_voided:true})),"REVERSAL_REQUIRES_RECONCILIATION");
});
test("fails closed when signed state flags are missing or malformed",()=>{
 assert.equal(classifyPaymobTransaction({pending:false}),"INVALID");
 assert.equal(classifyPaymobTransaction(callback({is_refunded:"yes"})),"INVALID");
 assert.equal(classifyPaymobTransaction(null),"INVALID");
 assert.equal(classifyPaymobTransaction([]),"INVALID");
});
test("unsigned reversal metadata cannot override HMAC-signed transaction state",()=>{
 assert.equal(classifyPaymobTransaction(callback({is_refund:true})),"SUCCEEDED");
 assert.equal(classifyPaymobTransaction(callback({is_void:true})),"SUCCEEDED");
 assert.equal(classifyPaymobTransaction(callback({refunded_amount_cents:100})),"SUCCEEDED");
});
test("does not settle non-standalone, non-captured success",()=>assert.equal(classifyPaymobTransaction(callback({is_standalone_payment:false,is_capture:false})),"UNCONFIRMED"));
test("validates transaction id, signed order id, integer cents and currency",()=>{
 assert.equal(validatePaymobTransaction(callback(),{id:98765}),true);
 assert.equal(validatePaymobTransaction(callback({id:""}),{id:98765}),false);
 assert.equal(validatePaymobTransaction(callback(),{}),false);
 assert.equal(validatePaymobTransaction(callback({id:"not-numeric"}),{id:98765}),false);
 assert.equal(validatePaymobTransaction(callback({amount_cents:"NaN"}),{id:98765}),false);
 assert.equal(validatePaymobTransaction(callback({amount_cents:0}),{id:98765}),false);
 assert.equal(validatePaymobTransaction(callback({amount_cents:5.5}),{id:98765}),false);
 assert.equal(validatePaymobTransaction(callback({amount_cents:"5e3"}),{id:98765}),false);
 assert.equal(validatePaymobTransaction(callback({currency:"EG"}),{id:98765}),false);
});
test("extracts signed order.id and ignores unsigned merchant_order_id",()=>{
 assert.equal(extractPaymobOrderId({id:98765,merchant_order_id:"attacker-selected-ledger"}),"98765");
 assert.equal(extractPaymobOrderId({merchant_order_id:"some-ledger-id"}),"");
 assert.equal(extractPaymobOrderId({id:"not-numeric",merchant_order_id:"ledger"}),"");
});
test("reads Paymob HMAC from URL query",()=>assert.equal(extractPaymobHmac("https://example.test/paymob?hmac=signature",{},{}),"signature"));
test("URL HMAC takes precedence over body values",()=>assert.equal(extractPaymobHmac("https://example.test/paymob?hmac=url",{hmac:"body"},{hmac:"obj"}),"url"));
test("empty URL HMAC prevents body fallback",()=>assert.equal(extractPaymobHmac("https://example.test/paymob?hmac=",{hmac:"body"},{}),""));
test("legacy body HMAC fallback is used only without URL parameter",()=>{
 assert.equal(extractPaymobHmac("https://example.test/paymob",{hmac:"legacy"},{}),"legacy");
 assert.equal(extractPaymobHmac("https://example.test/paymob",{}, {hmac:"legacy-object"}),"legacy-object");
 assert.equal(extractPaymobHmac("https://example.test/paymob",{},{}),"");
});
