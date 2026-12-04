import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { parseBusinessAdminCommand } from "./_shared/commands.mjs";

const ALLOWED_ORIGINS = new Set(["https://mantiqatix.github.io","http://localhost:3000","http://localhost:5173","http://127.0.0.1:3000","http://127.0.0.1:5173"]);
const headers = (origin: string | null) => ({
  "Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin",
  "Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods":"POST, OPTIONS",
  ...(origin && ALLOWED_ORIGINS.has(origin) ? {"Access-Control-Allow-Origin":origin} : {}),
});
const json = (origin: string | null, body: unknown, status=200) => new Response(JSON.stringify(body),{status,headers:headers(origin)});
const clean = (value: unknown, max=120) => typeof value === "string" ? value.trim().slice(0,max) : "";
const SAFE_SERVER_ERRORS=new Set(["TENANT_DIRECTORY_UNAVAILABLE","BUSINESS_DIRECTORY_UNAVAILABLE","OVERVIEW_QUERY_FAILED","BUSINESS_LIST_FAILED","MEMBERSHIP_LIST_FAILED","AUTH_USER_DIRECTORY_FAILED","SUBSCRIPTION_LIST_FAILED","CONTENT_LIST_FAILED","TAXONOMY_LIST_FAILED","AUDIT_REPORT_FAILED"]);
const isTestTenant = (tenant: any) => {
  const id=clean(tenant.id).toUpperCase(), code=clean(tenant.code).toUpperCase();
  const purpose=clean(tenant.settings?.purpose,80).toLowerCase(), name=clean(tenant.name,160).toLowerCase();
  const nonProduction=/(^|[-_\s])(TEST|ISOLATION|DEMO|SANDBOX|STAGING|PREVIEW)([-_\s]|$)/i;
  return nonProduction.test(id)||nonProduction.test(code)||nonProduction.test(purpose)||nonProduction.test(name)
    ||purpose.includes("test")||purpose.includes("isolation")||purpose.includes("demo")||name.includes("اختبار العزل");
};
const boundedPage=(value:unknown)=>{const n=Number(value);return Number.isInteger(n)&&n>0?Math.min(n,1000):1;};
const readBoundedBody=async(req:Request,maxBytes:number):Promise<{text:string}|{error:string}>=>{
  const declared=req.headers.get("Content-Length");
  if(declared&&Number.isFinite(Number(declared))&&Number(declared)>maxBytes)return {error:"REQUEST_TOO_LARGE"};
  const reader=req.body?.getReader();
  if(!reader)return {text:""};
  const chunks:Uint8Array[]=[];
  let total=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      if(!value)continue;
      total+=value.byteLength;
      if(total>maxBytes){await reader.cancel();return {error:"REQUEST_TOO_LARGE"};}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const bytes=new Uint8Array(total);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try{return {text:new TextDecoder("utf-8",{fatal:true}).decode(bytes)};}
  catch{return {error:"INVALID_UTF8"};}
};

Deno.serve(async (req:Request)=>{
  const origin=req.headers.get("Origin");
  if(origin&&!ALLOWED_ORIGINS.has(origin))return json(origin,{error:"ORIGIN_NOT_ALLOWED"},403);
  if(req.method==="OPTIONS")return new Response("ok",{status:200,headers:headers(origin)});
  if(req.method!=="POST")return json(origin,{error:"METHOD_NOT_ALLOWED"},405);
  const authorization=req.headers.get("Authorization")||"";
  if(!authorization.startsWith("Bearer "))return json(origin,{error:"AUTH_REQUIRED"},401);
  const token=authorization.slice(7).trim();
  if(!token||token.length>8192)return json(origin,{error:"AUTH_REQUIRED"},401);
  const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!serviceKey)return json(origin,{error:"SERVER_MISCONFIGURED"},500);
  const service=createClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const actorClient=createClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false},global:{headers:{Authorization:authorization}}});
  try{
    const {data:authData,error:authError}=await service.auth.getUser(token);
    const actor=authData?.user;
    if(authError||!actor||actor.is_anonymous)return json(origin,{error:"AUTH_REQUIRED"},401);
    // The private registry RPC is the sole platform-root proof. Ignore client role labels,
    // editable metadata, tenant membership labels, and caller-supplied actor identifiers.
    const {data:registryResult,error:registryError}=await actorClient.rpc("mnty_platform_admin_list_custom_roles");
    if(registryError||!Array.isArray(registryResult))return json(origin,{error:"PLATFORM_ADMIN_REQUIRED"},403);
    const contentType=(req.headers.get("Content-Type")||"").toLowerCase();
    if(!contentType.startsWith("application/json"))return json(origin,{error:"JSON_REQUIRED"},415);
    const boundedBody=await readBoundedBody(req,8192);
    if("error" in boundedBody)return json(origin,{error:boundedBody.error},boundedBody.error==="REQUEST_TOO_LARGE"?413:400);
    let body:any;try{body=JSON.parse(boundedBody.text);}catch{return json(origin,{error:"INVALID_JSON"},400);}
    if(!body||typeof body!=="object"||Array.isArray(body))return json(origin,{error:"INVALID_BODY"},400);
    const action=clean((body as any).action,40).toUpperCase();
    // Scope every directory read and business mutation to explicitly allowlisted, non-test tenants.
    const configuredTenantIds=[...new Set((Deno.env.get("PLATFORM_ADMIN_TENANT_ALLOWLIST")||"").split(",").map(value=>value.trim()).filter(Boolean))];
    if(!configuredTenantIds.length)return json(origin,{error:"TENANT_ALLOWLIST_NOT_CONFIGURED"},503);
    const {data:tenantRows,error:tenantError}=await service.from("tenants").select("id,name,code,status,settings")
      .in("id",configuredTenantIds).eq("status","ACTIVE").limit(100);
    if(tenantError)throw new Error("TENANT_DIRECTORY_UNAVAILABLE");
    if((tenantRows||[]).length!==configuredTenantIds.length)return json(origin,{error:"TENANT_ALLOWLIST_INVALID"},409);
    if((tenantRows||[]).some((tenant:any)=>isTestTenant(tenant)))return json(origin,{error:"TEST_TENANT_ALLOWLIST_BLOCKED"},409);
    const tenantIds=(tenantRows||[]).map((tenant:any)=>String(tenant.id));
    // Privileged writes must call registry-guarded SECURITY DEFINER RPCs; never mutate tables here.
    if(action==="MANAGE_BUSINESS"){
      const parsed=parseBusinessAdminCommand(body);
      if(!("value" in parsed)||!parsed.value){
        const code="error" in parsed&&typeof parsed.error==="string"?parsed.error:"INVALID_BUSINESS_COMMAND";
        return json(origin,{error:code},400);
      }
      const {businessId,businessAction,name}=parsed.value;
      const {data:targetBusiness,error:targetBusinessError}=await service.from("businesses").select("id")
        .eq("id",businessId).in("tenant_id",tenantIds).maybeSingle();
      if(targetBusinessError)throw new Error("BUSINESS_DIRECTORY_UNAVAILABLE");
      if(!targetBusiness)return json(origin,{error:"BUSINESS_NOT_FOUND"},404);
      const {data,error}=await actorClient.rpc("mnty_platform_admin_manage_business",{
        p_business_id:businessId,p_name:name,p_settings:null,p_action:businessAction,
      });
      if(error){
        const message=clean(error.message,160);
        const known:Record<string,number>={AUTH_REQUIRED:401,PLATFORM_ADMIN_REQUIRED:403,BUSINESS_NOT_FOUND:404,BUSINESS_NAME_REQUIRED:400,INVALID_BUSINESS_ACTION:400};
        const code=Object.keys(known).find(key=>message.includes(key));
        return json(origin,{error:code||"BUSINESS_MANAGEMENT_FAILED"},code?known[code]:500);
      }
      return json(origin,{business:data});
    }
    const page=boundedPage((body as any).page),pageSize=25,from=(page-1)*pageSize;

    const {data:businessRows,error:businessError}=await service.from("businesses").select("id").in("tenant_id",tenantIds).limit(5001);
    if(businessError)throw new Error("BUSINESS_DIRECTORY_UNAVAILABLE");
    if((businessRows||[]).length>5000)return json(origin,{error:"BUSINESS_DIRECTORY_LIMIT_EXCEEDED"},503);
    const businessIds=(businessRows||[]).map((r:any)=>String(r.id)).filter(Boolean);

    if(action==="OVERVIEW"){
      const [businesses,memberships,subscriptions,documents,audit]=await Promise.all([
        service.from("businesses").select("id",{count:"exact",head:true}).in("tenant_id",tenantIds),
        service.from("user_memberships").select("id",{count:"exact",head:true}).in("tenant_id",tenantIds),
        businessIds.length?service.from("business_subscriptions").select("id",{count:"exact",head:true}).in("business_id",businessIds):Promise.resolve({count:0,error:null}),
        service.from("legal_documents").select("id",{count:"exact",head:true}).in("tenant_id",tenantIds),
        service.from("audit_logs").select("id",{count:"exact",head:true}).in("tenant_id",tenantIds),
      ]);
      for(const result of [businesses,memberships,subscriptions,documents,audit])if(result.error)throw new Error("OVERVIEW_QUERY_FAILED");
      return json(origin,{overview:{businesses:businesses.count||0,memberships:memberships.count||0,subscriptions:subscriptions.count||0,contentDocuments:documents.count||0,auditEvents:audit.count||0},tenantCount:tenantIds.length});
    }
    if(action==="LIST_BUSINESSES"){
      let query=service.from("businesses").select("id,tenant_id,organization_id,name,code,status,created_at,updated_at",{count:"exact"})
        .in("tenant_id",tenantIds).order("created_at",{ascending:false}).range(from,from+pageSize-1);
      const search=clean((body as any).search,100).replace(/[,%()]/g," ");
      if(search)query=query.or("name.ilike.%"+search+"%,code.ilike.%"+search+"%");
      const {data,error,count}=await query;if(error)throw new Error("BUSINESS_LIST_FAILED");
      return json(origin,{businesses:data||[],total:count||0,page,pageSize});
    }
    if(action==="LIST_USERS"){
      const {data:memberships,error:membershipError,count:membershipCount}=await service.from("user_memberships")
        .select("id,user_id,tenant_id,organization_id,business_id,branch_id,role,status,created_at",{count:"exact"})
        .in("tenant_id",tenantIds).order("created_at",{ascending:false}).range(from,from+pageSize-1);
      if(membershipError)throw new Error("MEMBERSHIP_LIST_FAILED");
      const userIds=[...new Set((memberships||[]).map((r:any)=>String(r.user_id)).filter(Boolean))];
      const users=await Promise.all(userIds.map(async(userId)=>{
        const {data,error}=await service.auth.admin.getUserById(userId);
        if(error)throw new Error("AUTH_USER_DIRECTORY_FAILED");
        const user=data.user;
        return {userId,email:user?.email_confirmed_at?user.email:null,emailVerified:Boolean(user?.email_confirmed_at),phone:user?.phone_confirmed_at?user.phone:null,phoneVerified:Boolean(user?.phone_confirmed_at),createdAt:user?.created_at||null,lastSignInAt:user?.last_sign_in_at||null,
          memberships:(memberships||[]).filter((m:any)=>String(m.user_id)===userId)};
      }));
      return json(origin,{users,totalMemberships:membershipCount||0,total:membershipCount||0,page,pageSize});
    }
    if(action==="LIST_SUBSCRIPTIONS"){
      const result=businessIds.length?await service.from("business_subscriptions")
        .select("id,business_id,tier_code,billing_cycle,status,sector,starts_at,ends_at,provider,created_at,updated_at",{count:"exact"})
        .in("business_id",businessIds).order("created_at",{ascending:false}).range(from,from+pageSize-1)
        :{data:[],error:null,count:0};
      if(result.error)throw new Error("SUBSCRIPTION_LIST_FAILED");
      return json(origin,{subscriptions:result.data||[],total:result.count||0,page,pageSize});
    }
    if(action==="LIST_CONTENT"){
      const {data,error,count}=await service.from("legal_documents")
        .select("id,tenant_id,document_type,title,status,published_at,effective_at,target_audience,required_consent,updated_at",{count:"exact"})
        .in("tenant_id",tenantIds).order("updated_at",{ascending:false}).range(from,from+pageSize-1);
      if(error)throw new Error("CONTENT_LIST_FAILED");
      return json(origin,{documents:data||[],total:count||0,page,pageSize});
    }
    if(action==="LIST_CATEGORIES"){
      const [sectors,categories]=await Promise.all([
        service.from("business_sectors").select("id,code,name_ar,name_en,status").order("name_ar").limit(200),
        service.from("business_categories").select("id,sector_id,code,name_ar,name_en,status").order("name_ar").limit(500),
      ]);
      if(sectors.error||categories.error)throw new Error("TAXONOMY_LIST_FAILED");
      return json(origin,{sectors:sectors.data||[],categories:categories.data||[]});
    }
    if(action==="REPORTS"){
      const since=new Date(Date.now()-30*24*60*60*1000).toISOString();
      const {data,error,count}=await service.from("audit_logs")
        .select("id,tenant_id,actor_user_id,action,entity_type,entity_id,result,created_at",{count:"exact"})
        .in("tenant_id",tenantIds).gte("created_at",since).order("created_at",{ascending:false}).range(from,from+pageSize-1);
      if(error)throw new Error("AUDIT_REPORT_FAILED");
      return json(origin,{events:data||[],total:count||0,page,pageSize,periodDays:30});
    }
    return json(origin,{error:"UNSUPPORTED_ACTION"},400);
  }catch(error){
    const message=error instanceof Error?error.message:"PLATFORM_ADMIN_CONSOLE_FAILED";
    const publicCode=SAFE_SERVER_ERRORS.has(message)?message:"PLATFORM_ADMIN_CONSOLE_FAILED";
    console.error("platform-admin-console",{code:publicCode,actorId:"redacted"});
    return json(origin,{error:publicCode},500);
  }
});
