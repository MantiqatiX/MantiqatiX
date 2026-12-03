import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const allowedOrigin = "https://mantiqatix.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const out=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async(req)=>{
 const origin=req.headers.get("Origin");
 if(req.method==="OPTIONS"){if(origin&&origin!==allowedOrigin)return out({error:"ORIGIN_NOT_ALLOWED"},403);return new Response("ok",{status:200,headers:corsHeaders});}
 if(origin&&origin!==allowedOrigin)return out({error:"ORIGIN_NOT_ALLOWED"},403);
 if(req.method!=="POST") return out({error:"METHOD_NOT_ALLOWED"},405);
 const h=req.headers.get("Authorization")??"";
 if(!h.startsWith("Bearer ")) return out({error:"AUTH_REQUIRED"},401);
 const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return out({error:"SERVER_MISCONFIGURED"},500);
 const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
 const token=h.slice(7).trim();
 const {data,error}=await admin.auth.getUser(token);
 if(error||!data.user||data.user.is_anonymous)return out({error:"UNAUTHORIZED"},401);
 let body:any;try{body=await req.json()}catch{return out({error:"INVALID_JSON"},400)}
 if(!body.orderId||!body.tenantId||!body.newStatus)return out({error:"MISSING_FIELD"},400);
 const anonKey=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
 if(!anonKey)return out({error:"SERVER_AUTH_CONFIGURATION_MISSING"},500);
 const userClient=createClient(url,anonKey,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
 const {data:result,error:rpcError}=await userClient.rpc("update_order_status_backend",{p_order_id:body.orderId,p_tenant_id:body.tenantId,p_user_id:data.user.id,p_new_status:String(body.newStatus).toUpperCase(),p_reason:body.reason??null});
 if(rpcError)return out({error:rpcError.message||"ORDER_STATUS_UPDATE_FAILED"},400);
 return out(result);
});