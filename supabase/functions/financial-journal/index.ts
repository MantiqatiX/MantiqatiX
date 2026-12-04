import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type"};
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
 try{
  const auth=req.headers.get("Authorization"); if(!auth?.startsWith("Bearer "))return json({error:"AUTH_REQUIRED"},401);
  const url=Deno.env.get("SUPABASE_URL"), anonKey=Deno.env.get("SUPABASE_ANON_KEY")??Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if(!url||!anonKey)return json({error:"SERVER_MISCONFIGURED"},503);
  const userClient=createClient(url,anonKey,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:auth}}});
  const {data:{user},error:authError}=await userClient.auth.getUser();
  if(authError||!user||user.is_anonymous)return json({error:"AUTH_REQUIRED"},401);
  const body=await req.json(),entry=body.entry,lines=body.lines;
  if(!entry||typeof entry!=="object"||!Array.isArray(lines)||lines.length===0)return json({error:"JOURNAL_ENTRY_AND_LINES_REQUIRED"},400);
  if(!String(entry.tenant_id??""))return json({error:"TENANT_REQUIRED"},400);
  if(String(entry.status??"")!=="POSTED")return json({error:"ONLY_POSTED_JOURNALS_SUPPORTED"},400);
  const {data,error}=await userClient.rpc("post_financial_journal",{p_entry:entry,p_lines:lines});
  if(error){console.error("FINANCIAL_JOURNAL_POST_FAILED",error.code);return json({error:"FINANCIAL_JOURNAL_FAILED"},400);}
  return json({success:true,journal:data});
 }catch(e){return json({error:e instanceof Error?e.message:"FINANCIAL_JOURNAL_FAILED"},400)}
});
