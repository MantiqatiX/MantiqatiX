import type { Session } from '@supabase/supabase-js';
import { OFFICIAL_SUPABASE_PUBLISHABLE_KEY, OFFICIAL_SUPABASE_URL, supabase } from './supabaseClient';

export type PlatformAdminConsoleAction = 'OVERVIEW'|'LIST_BUSINESSES'|'LIST_USERS'|'LIST_SUBSCRIPTIONS'|'LIST_CONTENT'|'LIST_CATEGORIES'|'REPORTS'|'MANAGE_BUSINESS';
export interface PlatformAdminConsoleRequest { action: PlatformAdminConsoleAction; page?: number; search?: string; businessId?: string; businessAction?: 'UPDATE'|'DEACTIVATE'|'RESTORE'; name?: string; }
const CONSOLE_URL=new URL('/functions/v1/platform-admin-console',OFFICIAL_SUPABASE_URL).toString();

async function verifiedAccessToken(session:Session):Promise<string>{
  if(!supabase||!session?.user?.id||session.user.is_anonymous)throw new Error('AUTH_REQUIRED');
  const {data,error}=await supabase.auth.getSession();if(error)throw error;
  const current=data.session;
  if(!current?.access_token||current.user.id!==session.user.id)throw new Error('AUTH_SESSION_CHANGED');
  const {data:verified,error:verifyError}=await supabase.auth.getUser(current.access_token);
  if(verifyError||!verified.user||verified.user.id!==session.user.id||verified.user.is_anonymous)throw new Error('AUTH_SESSION_CHANGED');
  return current.access_token;
}

/** Platform admin console client. The Edge Function checks the private registry; writes use audited server RPCs only. */
export async function loadPlatformAdminConsole<T=Record<string,unknown>>(session:Session,request:PlatformAdminConsoleRequest):Promise<T>{
  const token=await verifiedAccessToken(session);
  const response=await fetch(CONSOLE_URL,{method:'POST',cache:'no-store',credentials:'omit',
    headers:{Accept:'application/json',Authorization:'Bearer '+token,'Content-Type':'application/json',
      ...(OFFICIAL_SUPABASE_PUBLISHABLE_KEY?{apikey:OFFICIAL_SUPABASE_PUBLISHABLE_KEY}:{})},
    body:JSON.stringify(request)});
  const payload=await response.json().catch(()=>null) as Record<string,unknown>|null;
  if(!payload||typeof payload!=='object')throw new Error('PLATFORM_ADMIN_RESPONSE_INVALID');
  if(!response.ok)throw new Error(typeof payload.error==='string'?payload.error:'PLATFORM_ADMIN_REQUEST_FAILED');
  return payload as T;
}
