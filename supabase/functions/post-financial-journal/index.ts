import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const allowedOrigin="https://mantiqatix.github.io";
const corsHeaders={"Access-Control-Allow-Origin":allowedOrigin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const out=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...corsHeaders,"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async(req)=>{
 const origin=req.headers.get("Origin");
 if(req.method==="OPTIONS"){if(origin&&origin!==allowedOrigin)return out({error:"ORIGIN_NOT_ALLOWED"},403);return new Response("ok",{status:200,headers:corsHeaders});}
 if(origin&&origin!==allowedOrigin)return out({error:"ORIGIN_NOT_ALLOWED"},403);
 if(req.method!=="POST")return out({error:"METHOD_NOT_ALLOWED"},405);
 const h=req.headers.get("Authorization")??"";
 if(!h.startsWith("Bearer "))return out({error:"AUTH_REQUIRED"},401);
 const url=Deno.env.get("SUPABASE_URL"),anonKey=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
 if(!url||!anonKey)return out({error:"SERVER_MISCONFIGURED"},503);
 const userClient=createClient(url,anonKey,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:h}}});
 const {data:auth,error:authError}=await userClient.auth.getUser();
 if(authError||!auth.user||auth.user.is_anonymous)return out({error:"UNAUTHORIZED"},401);
 let body:any;try{body=await req.json()}catch{return out({error:"INVALID_JSON"},400)}
 if(!body.entry||typeof body.entry!=="object"||Array.isArray(body.entry)||!Array.isArray(body.lines)||body.lines.length===0)return out({error:"MISSING_FIELD"},400);
 const tenantId=String(body.tenantId??body.entry.tenant_id??"");
 if(!tenantId)return out({error:"TENANT_REQUIRED"},400);
 if(!body.entry.id)return out({error:"JOURNAL_ID_REQUIRED"},400);
 if(String(body.entry.status??"")!=="POSTED")return out({error:"ONLY_POSTED_JOURNALS_SUPPORTED"},400);
 const entry={...body.entry,tenant_id:tenantId};
 const {data:result,error}=await userClient.rpc("post_financial_journal_backend",{p_user_id:auth.user.id,p_entry:entry,p_lines:body.lines});
 if(error){console.error("JOURNAL_POST_FAILED",error.code);return out({error:"JOURNAL_POST_FAILED"},400);}
 return out(result);
});
