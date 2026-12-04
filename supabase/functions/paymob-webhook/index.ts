import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0"
import { validatePaymobOrderBinding } from "../_shared/paymob-order-binding.mjs"
import { buildPaymobAuditPayload, classifyPaymobTransaction, extractPaymobHmac, readBoundedPaymobJson, validatePaymobTransaction } from "./_shared/transaction-disposition.mjs"
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")??""
const SERVICE_ROLE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??""
const HMAC_SECRET=Deno.env.get("PAYMOB_HMAC_SECRET")??""
const admin=createClient(SUPABASE_URL,SERVICE_ROLE,{auth:{persistSession:false,autoRefreshToken:false}})
const json=(body:unknown,status=200,requestId="")=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Request-Id":requestId}})
const value=(v:unknown)=>v===null||v===undefined?"":typeof v==="boolean"?(v?"true":"false"):String(v)
async function hmacSha512Hex(secret:string,input:string){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-512"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(input));return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,"0")).join("")}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
async function verify(obj:Record<string,unknown>,order:Record<string,unknown>,source:Record<string,unknown>,supplied:string){if(!HMAC_SECRET||!supplied)return false;const plain=[obj.amount_cents,obj.created_at,obj.currency,obj.error_occured,obj.has_parent_transaction,obj.id,obj.integration_id,obj.is_3d_secure,obj.is_auth,obj.is_capture,obj.is_refunded,obj.is_standalone_payment,obj.is_voided,order.id,obj.owner,obj.pending,source.pan,source.sub_type,source.type,obj.success].map(value).join("");return safeEqual((await hmacSha512Hex(HMAC_SECRET,plain)).toLowerCase(),supplied.toLowerCase())}
Deno.serve(async req=>{const requestId=req.headers.get("x-request-id")||crypto.randomUUID();try{
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED",requestId},405,requestId);if(!HMAC_SECRET)return json({error:"PAYMENT_CALLBACK_NOT_CONFIGURED",requestId},503,requestId)
 let raw:Record<string,unknown>;
 try{raw=await readBoundedPaymobJson(req) as Record<string,unknown>}catch(error){const reason=error instanceof Error?error.message:"INVALID_PROVIDER_BODY";const status=reason==="PAYMOB_BODY_TOO_LARGE"?413:400;return json({error:reason,requestId},status,requestId)}
 const obj=(raw.obj&&typeof raw.obj==="object"?raw.obj:raw) as Record<string,unknown>;const order=(obj.order&&typeof obj.order==="object"?obj.order:{}) as Record<string,unknown>;const source=(obj.source_data&&typeof obj.source_data==="object"?obj.source_data:{}) as Record<string,unknown>
 const suppliedHmac=extractPaymobHmac(req.url,raw,obj);
 if(!(await verify(obj,order,source,suppliedHmac)))return json({error:"INVALID_PROVIDER_SIGNATURE",requestId},401,requestId)
 if(!validatePaymobTransaction(obj,order))return json({error:"INVALID_PROVIDER_TRANSACTION",requestId},400,requestId)
 const auditPayload=buildPaymobAuditPayload(raw,obj,order);
 const disposition=classifyPaymobTransaction(obj);
 if(disposition==="INVALID"||disposition==="UNCONFIRMED"){console.error(JSON.stringify({requestId,stage:"paymob_disposition_rejected",disposition,auditPayload}));return json({error:"INVALID_PROVIDER_TRANSACTION",requestId},400,requestId)}
 if(disposition!=="SUCCEEDED"&&disposition!=="FAILED"){console.warn(JSON.stringify({requestId,stage:"paymob_reconciliation_required",disposition,auditPayload}));return json({ok:true,ignored:true,status:disposition,requestId},200,requestId)}
 const eventId=`paymob:${value(obj.id)}`;const merchantRef=value(order.merchant_order_id);const paymobOrderId=value(order.id);const amount=Number(obj.amount_cents??0)/100;const currency=value(obj.currency).toUpperCase();const success=disposition==="SUCCEEDED"
 if(!value(obj.id)||!paymobOrderId||amount<=0||!currency)return json({error:"INVALID_PROVIDER_EVENT",requestId},400,requestId)
 const {data:sub}=await admin.from("subscription_payment_intents").select("id,business_id,amount,currency,status,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId).maybeSingle()
 if(sub){
   const binding=validatePaymobOrderBinding({merchantReference:merchantRef,paymobOrderId,persistedOrderId:sub.provider_order_id,expectedMerchantReference:`MANTIQATIX-SUB-${sub.id}`})
   if(!binding.ok){console.error(JSON.stringify({requestId,stage:"paymob_order_binding",reason:binding.reason,flow:"subscription"}));return json({error:"PAYMOB_ORDER_BINDING_MISMATCH",requestId},409,requestId)}
   if(Math.abs(Number(sub.amount)-amount)>0.01||String(sub.currency).toUpperCase()!==currency)return json({error:"SUBSCRIPTION_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId)
   const {data:existing}=await admin.from("payment_provider_events").select("id").eq("provider","PAYMOB").eq("external_event_id",eventId).maybeSingle();if(existing)return json({ok:true,idempotent:true,requestId},200,requestId)
   if(!success){const {error:e}=await admin.from("subscription_payment_intents").update({status:"FAILED",provider_transaction_id:value(obj.id),updated_at:new Date().toISOString()}).eq("id",sub.id).eq("status","PENDING");if(e)return json({error:"SUBSCRIPTION_FAILURE_PERSISTENCE",requestId},500,requestId);return json({ok:true,status:"FAILED",requestId},200,requestId)}
   const {data:processed,error:e}=await admin.rpc("process_verified_subscription_payment",{p_event_id:`paymob-sub:${value(obj.id)}`,p_external_event_id:eventId,p_subscription_payment_intent_id:sub.id,p_provider_transaction_id:value(obj.id),p_provider_confirmed_amount:amount,p_provider_confirmed_currency:currency,p_signature_verified:true});if(e)return json({error:"SUBSCRIPTION_PAYMENT_PROCESSING_FAILED",requestId},500,requestId);return json({ok:true,status:String(processed?.status??"ACTIVE"),result:processed,requestId},200,requestId)
 }
 const {data:digital}=await admin.from("digital_page_orders").select("id,user_id,amount,currency,payment_status,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId).maybeSingle()
 if(digital){
   const binding=validatePaymobOrderBinding({merchantReference:merchantRef,paymobOrderId,persistedOrderId:digital.provider_order_id,expectedMerchantReference:digital.id})
   if(!binding.ok){console.error(JSON.stringify({requestId,stage:"paymob_order_binding",reason:binding.reason,flow:"digital_page"}));return json({error:"PAYMOB_ORDER_BINDING_MISMATCH",requestId},409,requestId)}
   if(Math.abs(Number(digital.amount)-amount)>0.01||String(digital.currency).toUpperCase()!==currency)return json({error:"DIGITAL_PAGE_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId)
   const {data:processedDigital,error:processError}=await admin.rpc("process_verified_digital_page_payment_backend",{
     p_order_id:digital.id,
     p_external_event_id:eventId,
     p_event_type:"TRANSACTION",
     p_status:success?"SUCCEEDED":"FAILED",
     p_signature_verified:true,
     p_amount:amount,
     p_currency:currency,
     p_provider_transaction_id:value(obj.id),
     p_provider_order_id:paymobOrderId,
     p_raw_payload:auditPayload
   })
   if(processError){
     const message=String(processError.message??"")
     if(message.includes("DIGITAL_PAGE_AMOUNT_CURRENCY_MISMATCH"))return json({error:"DIGITAL_PAGE_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId)
     if(message.includes("DIGITAL_PAGE_ORDER_NOT_FOUND"))return json({error:"DIGITAL_PAGE_ORDER_NOT_FOUND",requestId},404,requestId)
     if(message.includes("DIGITAL_PAGE_EVENT_ORDER_MISMATCH"))return json({error:"DIGITAL_PAGE_EVENT_ORDER_MISMATCH",requestId},409,requestId)
     return json({error:"DIGITAL_PAGE_PAYMENT_PROCESSING_FAILED",requestId},500,requestId)
   }
   const result=processedDigital&&typeof processedDigital==="object"?processedDigital as Record<string,unknown>:{}
   if(result.idempotent===true)return json({ok:true,idempotent:true,status:value(result.payment_status),requestId},200,requestId)
   if(result.already_final!==true){
     const paid=value(result.payment_status)==="PAID"
     const {error:ne}=await admin.from("notifications").insert({id:crypto.randomUUID(),tenant_id:"MNTY-PLATFORM",user_id:digital.user_id,type:"DIGITAL_PAGE_PAYMENT",title:paid?"تم تأكيد الدفع":"تعذر تأكيد الدفع",body:paid?"تم تأكيد طلب الصفحة الرقمية وسيبدأ فريق المنصة مراجعته.":"تعذر تأكيد عملية الدفع لطلب الصفحة الرقمية.",entity_type:"digital_page_order",entity_id:digital.id})
     if(ne)console.error("DIGITAL_PAGE_PAYMENT_NOTIFICATION_FAILED",requestId,ne.message)
   }
   return json({ok:true,status:value(result.payment_status),fulfillmentStatus:value(result.fulfillment_status),requestId},200,requestId)
 }
 const {data:mantigo}=await admin.from("mantigo_financial_ledger").select("id,ride_id,customer_id,currency,gross_amount,payment_status,settlement_status,metadata").filter("metadata->>paymob_intention_order_id","eq",paymobOrderId).maybeSingle();
 if(mantigo){
   const mantigoMetadata=(mantigo.metadata&&typeof mantigo.metadata==="object"?mantigo.metadata:{}) as Record<string,unknown>;
   const binding=validatePaymobOrderBinding({merchantReference:merchantRef,paymobOrderId,persistedOrderId:mantigoMetadata.paymob_intention_order_id,expectedMerchantReference:mantigo.id});
   if(!binding.ok){console.error(JSON.stringify({requestId,stage:"paymob_order_binding",reason:binding.reason,flow:"mantigo"}));return json({error:"PAYMOB_ORDER_BINDING_MISMATCH",requestId},409,requestId);}
   if(Math.abs(Number(mantigo.gross_amount)-amount)>0.01||String(mantigo.currency).toUpperCase()!==currency)return json({error:"MANTIGO_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId);
   const {data:processedMantigo,error:mantigoError}=await admin.rpc("process_verified_mantigo_payment_backend",{
     p_event_id:crypto.randomUUID(),
     p_ledger_id:mantigo.id,
     p_external_event_id:eventId,
     p_status:success?"PAID":"FAILED",
     p_signature_verified:true,
     p_amount:amount,
     p_currency:currency,
     p_provider_transaction_id:value(obj.id),
     p_raw_payload:auditPayload
   });
   if(mantigoError){
     const message=String(mantigoError.message??"");
     if(message.includes("MANTIGO_AMOUNT_CURRENCY_MISMATCH"))return json({error:"MANTIGO_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId);
     if(message.includes("MANTIGO_PAYMENT_EVENT_REPLAY_MISMATCH"))return json({error:"MANTIGO_PAYMENT_EVENT_REPLAY_MISMATCH",requestId},409,requestId);
     if(message.includes("MANTIGO_LEDGER_NOT_FOUND"))return json({error:"MANTIGO_LEDGER_NOT_FOUND",requestId},404,requestId);
     console.error("MANTIGO_PAYMENT_ATOMIC_PROCESSING_FAILED",requestId,mantigoError.code);
     return json({error:"MANTIGO_PAYMENT_PROCESSING_FAILED",requestId},500,requestId);
   }
   const result=processedMantigo&&typeof processedMantigo==="object"?processedMantigo as Record<string,unknown>:{};
   const status=value(result.payment_status);
   if(result.idempotent===true)return json({ok:true,idempotent:true,status,requestId},200,requestId);
   if(result.already_final===true)return json({ok:true,already_final:true,status,requestId},200,requestId);
   if(status==="PAID"){
     const {error:ne}=await admin.from("notifications").insert({id:crypto.randomUUID(),tenant_id:"MNTY-PLATFORM",user_id:mantigo.customer_id,type:"MANTIGO_PAYMENT",title:"تم تأكيد الدفع",body:"تم تأكيد الدفع الإلكتروني للرحلة.",entity_type:"MANTIGO_RIDE",entity_id:mantigo.ride_id});
     if(ne)console.error("MANTIGO_PAYMENT_NOTIFICATION_FAILED",requestId,ne.message);
   }
   return json({ok:true,status,requestId},200,requestId);
 }
const {data:intent}=await admin.from("payment_intents").select("id,tenant_id,order_id,amount,currency,status,pricing_version,pricing_hash,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId).maybeSingle()
 if(!intent)return json({error:"PAYMENT_INTENT_NOT_FOUND",requestId},404,requestId)
 const binding=validatePaymobOrderBinding({merchantReference:merchantRef,paymobOrderId,persistedOrderId:intent.provider_order_id,expectedMerchantReference:intent.id})
 if(!binding.ok){console.error(JSON.stringify({requestId,stage:"paymob_order_binding",reason:binding.reason,flow:"payment_intent"}));return json({error:"PAYMOB_ORDER_BINDING_MISMATCH",requestId},409,requestId);}
 if(Math.abs(Number(intent.amount)-amount)>0.01||String(intent.currency).toUpperCase()!==currency)return json({error:"PAYMENT_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId)
 const {data:existing}=await admin.from("payment_provider_events").select("id,payment_intent_id").eq("provider","PAYMOB").eq("external_event_id",eventId).maybeSingle();if(existing)return json({ok:true,idempotent:true,requestId},200,requestId)
 if(!success){const {error:e}=await admin.from("payment_provider_events").insert({id:crypto.randomUUID(),tenant_id:intent.tenant_id,provider:"PAYMOB",event_type:"TRANSACTION",payment_intent_id:intent.id,external_event_id:eventId,status:"FAILED",signature_verified:true,raw_payload:auditPayload,processed_at:new Date().toISOString()});if(e)return json({error:"PAYMENT_FAILURE_PERSISTENCE",requestId},500,requestId);await admin.from("payment_intents").update({status:"FAILED",updated_at:new Date().toISOString()}).eq("id",intent.id);return json({ok:true,status:"FAILED",requestId},200,requestId)}
 const {data:processed,error:e}=await admin.rpc("process_verified_provider_payment",{p_event_id:eventId,p_tenant_id:intent.tenant_id,p_provider:"PAYMOB",p_external_event_id:eventId,p_payment_intent_id:intent.id,p_event_type:"TRANSACTION",p_signature_verified:true,p_provider_confirmed_amount:amount,p_provider_confirmed_currency:currency,p_platform_received_amount:amount});if(e)return json({error:"PAYMENT_PROCESSING_FAILED",requestId},500,requestId);return json({ok:true,status:"SUCCEEDED",result:processed,requestId},200,requestId)
}catch(e){return json({error:"CALLBACK_FAILED",requestId},500,requestId)}})