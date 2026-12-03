import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0"
import { buildPaymobAuditPayload, classifyPaymobTransaction, extractPaymobHmac, isPaymobOrderBound, readBoundedPaymobJson, validatePaymobTransaction } from "./_shared/transaction-disposition.mjs"
const SUPABASE_URL=Deno.env.get("SUPABASE_URL")??""
const SERVICE_ROLE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??""
const HMAC_SECRET=Deno.env.get("PAYMOB_HMAC_SECRET")??""
const admin=createClient(SUPABASE_URL,SERVICE_ROLE,{auth:{persistSession:false,autoRefreshToken:false}})
const json=(body:unknown,status=200,requestId="")=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Request-Id":requestId}})
const value=(v:unknown)=>v===null||v===undefined?"":typeof v==="boolean"?(v?"true":"false"):String(v)
async function hmacSha512Hex(secret:string,input:string){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-512"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(input));return [...new Uint8Array(sig)].map(b=>b.toString(16).padStart(2,"0")).join("")}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
async function verify(obj:Record<string,unknown>,order:Record<string,unknown>,source:Record<string,unknown>,supplied:string){if(!HMAC_SECRET||!/^[0-9a-f]{128}$/i.test(supplied))return false;const plain=[obj.amount_cents,obj.created_at,obj.currency,obj.error_occured,obj.has_parent_transaction,obj.id,obj.integration_id,obj.is_3d_secure,obj.is_auth,obj.is_capture,obj.is_refunded,obj.is_standalone_payment,obj.is_voided,order.id,obj.owner,obj.pending,source.pan,source.sub_type,source.type,obj.success].map(value).join("");return safeEqual((await hmacSha512Hex(HMAC_SECRET,plain)).toLowerCase(),supplied.toLowerCase())}
Deno.serve(async req=>{const requestId=req.headers.get("x-request-id")||crypto.randomUUID();try{
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED",requestId},405,requestId);if(!HMAC_SECRET)return json({error:"PAYMENT_CALLBACK_NOT_CONFIGURED",requestId},503,requestId)
 const contentType=(req.headers.get("content-type")??"").split(";")[0].trim().toLowerCase();if(contentType&&contentType!=="application/json")return json({error:"UNSUPPORTED_CONTENT_TYPE",requestId},415,requestId)
 let parsed:unknown;try{parsed=await readBoundedPaymobJson(req)}catch(error){const code=String((error as Error)?.message??"");const status=code==="PAYMOB_BODY_TOO_LARGE"?413:400;return json({error:code||"INVALID_JSON",requestId},status,requestId)}
 const raw=(parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:null) as Record<string,unknown>|null;if(!raw)return json({error:"INVALID_JSON",requestId},400,requestId)
 if(raw.type!==undefined&&raw.type!=="TRANSACTION")return json({error:"UNSUPPORTED_CALLBACK_TYPE",requestId},422,requestId)
 const obj=(raw.obj&&typeof raw.obj==="object"?raw.obj:raw) as Record<string,unknown>;const order=(obj.order&&typeof obj.order==="object"?obj.order:{}) as Record<string,unknown>;const source=(obj.source_data&&typeof obj.source_data==="object"?obj.source_data:{}) as Record<string,unknown>;const auditPayload=buildPaymobAuditPayload(raw,obj,order)
 if(!(await verify(obj,order,source,extractPaymobHmac(req.url,raw,obj))))return json({error:"INVALID_PROVIDER_SIGNATURE",requestId},401,requestId)
 if(!validatePaymobTransaction(obj,order))return json({error:"INVALID_PROVIDER_TRANSACTION",requestId},400,requestId)
 const disposition=classifyPaymobTransaction(obj)
 const eventId=`paymob:${value(obj.id)}`
 if(disposition==="INVALID")return json({error:"INVALID_PROVIDER_TRANSACTION_STATE",requestId},400,requestId)
 if(disposition==="PENDING")return json({ok:true,settled:false,status:"PENDING",requestId},202,requestId)
 if(disposition==="AUTHORIZED")return json({ok:true,settled:false,status:"AUTHORIZED",requestId},202,requestId)
 if(disposition==="CAPTURE_REQUIRES_RECONCILIATION"){console.error("PAYMOB_CAPTURE_REQUIRES_RECONCILIATION",requestId,eventId);return json({error:"PAYMENT_CAPTURE_REQUIRES_RECONCILIATION",requestId},503,requestId)}
 if(disposition==="UNCONFIRMED")return json({ok:true,settled:false,status:"UNCONFIRMED",requestId},202,requestId)
 if(disposition==="REVERSAL_REQUIRES_RECONCILIATION"){
   console.error("PAYMOB_REVERSAL_REQUIRES_RECONCILIATION",requestId,eventId)
   return json({error:"PAYMENT_REVERSAL_REQUIRES_RECONCILIATION",requestId},503,requestId)
 }
 const merchantRef=value(order.merchant_order_id);const paymobOrderId=value(order.id);const amount=Number(obj.amount_cents??0)/100;const currency=value(obj.currency).toUpperCase();const success=obj.success===true||value(obj.success).toLowerCase()==="true"
 if(!eventId||amount<=0||!currency)return json({error:"INVALID_PROVIDER_EVENT",requestId},400,requestId)
 const {data:subByRef}=await admin.from("subscription_payment_intents").select("id,business_id,amount,currency,status,provider_order_id").eq("provider","PAYMOB").eq("id",merchantRef).maybeSingle()
 const {data:subByOrder}=subByRef?{data:null}:await admin.from("subscription_payment_intents").select("id,business_id,amount,currency,status,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId).maybeSingle()
 const sub=subByRef??subByOrder
 if(sub){
   if(!isPaymobOrderBound(sub.provider_order_id,paymobOrderId))return json({error:"SUBSCRIPTION_ORDER_REFERENCE_MISMATCH",requestId},409,requestId)
   if(Math.abs(Number(sub.amount)-amount)>0.01||String(sub.currency).toUpperCase()!==currency)return json({error:"SUBSCRIPTION_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId)
   const {data:existing}=await admin.from("payment_provider_events").select("id").eq("provider","PAYMOB").eq("external_event_id",eventId).maybeSingle();if(existing)return json({ok:true,idempotent:true,requestId},200,requestId)
   if(!success){
     const {data:failed,error:e}=await admin.from("subscription_payment_intents").update({status:"FAILED",provider_transaction_id:value(obj.id),updated_at:new Date().toISOString()}).eq("id",sub.id).eq("status","PENDING").select("id,status").maybeSingle()
     if(e)return json({error:"SUBSCRIPTION_FAILURE_PERSISTENCE",requestId},500,requestId)
     if(!failed){
       const {data:current,error:lookupError}=await admin.from("subscription_payment_intents").select("status").eq("id",sub.id).maybeSingle()
       if(lookupError)return json({error:"SUBSCRIPTION_STATE_LOOKUP_FAILED",requestId},500,requestId)
       if(String(current?.status??"").toUpperCase()!=="FAILED"){
         console.error("SUBSCRIPTION_FAILURE_STATE_CONFLICT_REQUIRES_RECONCILIATION",requestId,eventId)
         return json({error:"SUBSCRIPTION_STATE_CONFLICT_REQUIRES_RECONCILIATION",requestId},409,requestId)
       }
     }
     return json({ok:true,status:"FAILED",requestId},200,requestId)
   }
   const {data:processed,error:e}=await admin.rpc("process_verified_subscription_payment",{p_event_id:`paymob-sub:${value(obj.id)}`,p_external_event_id:eventId,p_subscription_payment_intent_id:sub.id,p_provider_transaction_id:value(obj.id),p_provider_confirmed_amount:amount,p_provider_confirmed_currency:currency,p_signature_verified:true});if(e)return json({error:"SUBSCRIPTION_PAYMENT_PROCESSING_FAILED",requestId},500,requestId);return json({ok:true,status:String(processed?.status??"ACTIVE"),result:processed,requestId},200,requestId)
 }
 const {data:digitalByRef}=await admin.from("digital_page_orders").select("id,user_id,amount,currency,payment_status,provider_order_id").eq("provider","PAYMOB").eq("id",merchantRef).maybeSingle()
 const {data:digitalByOrder}=digitalByRef?{data:null}:await admin.from("digital_page_orders").select("id,user_id,amount,currency,payment_status,provider_order_id").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId).maybeSingle()
 const digital=digitalByRef??digitalByOrder
 if(digital){
   if(!isPaymobOrderBound(digital.provider_order_id,paymobOrderId))return json({error:"DIGITAL_PAGE_ORDER_REFERENCE_MISMATCH",requestId},409,requestId)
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
 const {data:mantigoByRef,error:mantigoRefError}=await admin.from("mantigo_financial_ledger").select("id,ride_id,customer_id,currency,gross_amount,payment_status,settlement_status,metadata").eq("id",merchantRef).maybeSingle()
 if(mantigoRefError)return json({error:"MANTIGO_PAYMENT_LOOKUP_FAILED",requestId},500,requestId)
 const {data:mantigoByOrder,error:mantigoOrderError}=mantigoByRef?{data:null,error:null}:await admin.from("mantigo_financial_ledger").select("id,ride_id,customer_id,currency,gross_amount,payment_status,settlement_status,metadata").eq("metadata->>paymob_intention_order_id",paymobOrderId).maybeSingle()
 if(mantigoOrderError)return json({error:"MANTIGO_PAYMENT_LOOKUP_FAILED",requestId},500,requestId)
 const mantigo=mantigoByRef??mantigoByOrder
 if(mantigo){
   const storedOrderReference=(mantigo.metadata&&typeof mantigo.metadata==="object"?mantigo.metadata:{}) as Record<string,unknown>
   if(!isPaymobOrderBound(storedOrderReference.paymob_intention_order_id,paymobOrderId))return json({error:"MANTIGO_PROVIDER_ORDER_MISMATCH",requestId},409,requestId)
   if(Math.abs(Number(mantigo.gross_amount)-amount)>0.01||String(mantigo.currency).toUpperCase()!==currency)return json({error:"MANTIGO_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId);
   const {data:processedM,error:processMError}=await admin.rpc("process_verified_mantigo_paymob_callback",{
     p_ledger_id:mantigo.id,
     p_provider_order_id:paymobOrderId,
     p_provider_transaction_id:value(obj.id),
     p_external_event_id:eventId,
     p_amount:amount,
     p_currency:currency,
     p_success:success,
     p_signature_verified:true
   });
   if(processMError)return json({error:"MANTIGO_PAYMENT_PROCESSING_FAILED",requestId},500,requestId);
   const result=processedM&&typeof processedM==="object"?processedM as Record<string,unknown>:{};
   if(result.reconciliation_required===true){
     console.error("MANTIGO_PAYMENT_RECONCILIATION_REQUIRED",requestId,eventId);
     return json({ok:true,settled:false,status:"RECONCILIATION_REQUIRED",requestId},202,requestId);
   }
   const nextStatus=value(result.status);
   if(nextStatus!=="PAID"&&nextStatus!=="FAILED")return json({error:"MANTIGO_PAYMENT_RESULT_INVALID",requestId},500,requestId);
   if(result.idempotent!==true&&result.already_final!==true){
     const paid=nextStatus==="PAID";
     const {error:ne}=await admin.from("notifications").insert({id:crypto.randomUUID(),tenant_id:"MNTY-PLATFORM",user_id:mantigo.customer_id,type:"MANTIGO_PAYMENT",title:paid?"تم تأكيد الدفع":"تعذر تأكيد الدفع",body:paid?"تم تأكيد الدفع الإلكتروني للرحلة.":"تعذر تأكيد الدفع الإلكتروني للرحلة.",entity_type:"MANTIGO_RIDE",entity_id:mantigo.ride_id});
     if(ne)console.error("MANTIGO_PAYMENT_NOTIFICATION_FAILED",requestId,ne.message);
   }
   return json({ok:true,status:nextStatus,idempotent:result.idempotent===true,requestId},200,requestId);
 }
 const {data:intentByRef}=await admin.from("payment_intents").select("id,tenant_id,provider,provider_order_id,order_id,amount,currency,status,pricing_version,pricing_hash").eq("provider","PAYMOB").eq("id",merchantRef).maybeSingle()
 const {data:intentByOrder}=intentByRef?{data:null}:await admin.from("payment_intents").select("id,tenant_id,provider,provider_order_id,order_id,amount,currency,status,pricing_version,pricing_hash").eq("provider","PAYMOB").eq("provider_order_id",paymobOrderId).maybeSingle()
 const intent=intentByRef??intentByOrder;if(!intent)return json({error:"PAYMENT_INTENT_NOT_FOUND",requestId},404,requestId)
 if(String(intent.provider||"").toUpperCase()!=="PAYMOB"||!isPaymobOrderBound(intent.provider_order_id,paymobOrderId))return json({error:"PAYMENT_INTENT_ORDER_REFERENCE_MISMATCH",requestId},409,requestId)
 if(Math.abs(Number(intent.amount)-amount)>0.01||String(intent.currency).toUpperCase()!==currency)return json({error:"PAYMENT_AMOUNT_CURRENCY_MISMATCH",requestId},409,requestId)
 const {data:existing,error:existingError}=await admin.from("payment_provider_events").select("id,payment_intent_id,status").eq("provider","PAYMOB").eq("external_event_id",eventId).maybeSingle();if(existingError)return json({error:"PAYMENT_EVENT_LOOKUP_FAILED",requestId},500,requestId)
 if(existing){
   if(existing.payment_intent_id!==intent.id)return json({error:"PAYMENT_PROVIDER_EVENT_REPLAY_MISMATCH",requestId},409,requestId)
   if(existing.status==="FAILED"&&intent.status!=="PENDING"&&intent.status!=="FAILED")return json({error:"PAYMENT_STATE_CONFLICT_REQUIRES_RECONCILIATION",requestId},409,requestId)
   if(existing.status==="FAILED"&&intent.status==="PENDING"){
     const {data:recovered,error:recoveryError}=await admin.from("payment_intents").update({status:"FAILED",updated_at:new Date().toISOString()}).eq("id",intent.id).eq("status","PENDING").select("id").maybeSingle()
     if(recoveryError)return json({error:"PAYMENT_FAILURE_RECOVERY_FAILED",requestId},500,requestId)
     if(!recovered){
       const {data:current,error:currentError}=await admin.from("payment_intents").select("status").eq("id",intent.id).maybeSingle()
       if(currentError)return json({error:"PAYMENT_STATE_LOOKUP_FAILED",requestId},500,requestId)
       if(current?.status!=="FAILED")return json({error:"PAYMENT_STATE_CONFLICT_REQUIRES_RECONCILIATION",requestId},409,requestId)
     }
   }
   return json({ok:true,idempotent:true,requestId},200,requestId)
 }
 if(!success){
   if(intent.status!=="PENDING"&&intent.status!=="FAILED")return json({error:"PAYMENT_STATE_CONFLICT_REQUIRES_RECONCILIATION",requestId},409,requestId)
   if(intent.status==="PENDING"){
     const {data:failedIntent,error:stateError}=await admin.from("payment_intents").update({status:"FAILED",updated_at:new Date().toISOString()}).eq("id",intent.id).eq("status","PENDING").select("id").maybeSingle()
     if(stateError)return json({error:"PAYMENT_FAILURE_PERSISTENCE",requestId},500,requestId)
     if(!failedIntent){
       const {data:current,error:currentError}=await admin.from("payment_intents").select("status").eq("id",intent.id).maybeSingle()
       if(currentError)return json({error:"PAYMENT_STATE_LOOKUP_FAILED",requestId},500,requestId)
       if(current?.status!=="FAILED")return json({error:"PAYMENT_STATE_CONFLICT_REQUIRES_RECONCILIATION",requestId},409,requestId)
     }
   }
   const {error:eventError}=await admin.from("payment_provider_events").insert({id:crypto.randomUUID(),tenant_id:intent.tenant_id,provider:"PAYMOB",event_type:"TRANSACTION",payment_intent_id:intent.id,external_event_id:eventId,status:"FAILED",signature_verified:true,raw_payload:auditPayload,processed_at:new Date().toISOString()})
   if(eventError){
     if(eventError.code!=="23505")return json({error:"PAYMENT_FAILURE_EVENT_PERSISTENCE",requestId},500,requestId)
     const {data:concurrent,error:concurrentError}=await admin.from("payment_provider_events").select("payment_intent_id").eq("provider","PAYMOB").eq("external_event_id",eventId).maybeSingle()
     if(concurrentError)return json({error:"PAYMENT_FAILURE_EVENT_LOOKUP_FAILED",requestId},500,requestId)
     if(concurrent?.payment_intent_id!==intent.id)return json({error:"PAYMENT_PROVIDER_EVENT_REPLAY_MISMATCH",requestId},409,requestId)
   }
   return json({ok:true,status:"FAILED",requestId},200,requestId)
 }
 const {data:processed,error:e}=await admin.rpc("process_verified_provider_payment",{p_event_id:eventId,p_tenant_id:intent.tenant_id,p_provider:"PAYMOB",p_external_event_id:eventId,p_payment_intent_id:intent.id,p_event_type:"TRANSACTION",p_signature_verified:true,p_provider_confirmed_amount:amount,p_provider_confirmed_currency:currency,p_platform_received_amount:amount});if(e)return json({error:"PAYMENT_PROCESSING_FAILED",requestId},500,requestId);return json({ok:true,status:"SUCCEEDED",result:processed,requestId},200,requestId)
}catch(e){return json({error:"CALLBACK_FAILED",requestId},500,requestId)}})