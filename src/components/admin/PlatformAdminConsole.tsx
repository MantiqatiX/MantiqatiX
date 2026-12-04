import React,{useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabaseClient';
import {loadPlatformAdminConsole,PlatformAdminConsoleAction} from '../../lib/platformAdminConsoleClient';

type Tab='businesses'|'users'|'subscriptions'|'content'|'categories'|'reports';
type Payload=Record<string,any>;
const TABS:Array<{id:Tab;label:string;action:PlatformAdminConsoleAction}>=[
{id:'businesses',label:'الأنشطة',action:'LIST_BUSINESSES'},
{id:'users',label:'المستخدمون والعضويات',action:'LIST_USERS'},
{id:'subscriptions',label:'الاشتراكات',action:'LIST_SUBSCRIPTIONS'},
{id:'content',label:'المحتوى',action:'LIST_CONTENT'},
{id:'categories',label:'التصنيفات',action:'LIST_CATEGORIES'},
{id:'reports',label:'التقارير وسجل التدقيق',action:'REPORTS'}];
const valueLabel=(v:unknown)=>v===null||v===undefined||v===''?'—':String(v);
const dateLabel=(v:unknown)=>{if(typeof v!=='string'||!v)return '—';const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleString('ar-EG');};

export const PlatformAdminConsole:React.FC=()=>{
 const [tab,setTab]=useState<Tab>('businesses'),[payload,setPayload]=useState<Payload>({}),[overview,setOverview]=useState<Payload|null>(null);
 const requestSequence=useRef(0);
 const [page,setPage]=useState(1),[search,setSearch]=useState(''),[loading,setLoading]=useState(false),[error,setError]=useState(''),[refreshKey,setRefreshKey]=useState(0);
 const [editingBusinessId,setEditingBusinessId]=useState(''),[editingBusinessName,setEditingBusinessName]=useState(''),[businessActionBusy,setBusinessActionBusy]=useState('');
 const loadOverview=useCallback(async()=>{
  if(!supabase)return;const {data,error:sessionError}=await supabase.auth.getSession();if(sessionError||!data.session)throw new Error('AUTH_REQUIRED');
  const result=await loadPlatformAdminConsole<Payload>(data.session,{action:'OVERVIEW'});setOverview(result.overview||{});
 },[]);
 const runBusinessAction=async(businessId:string,businessAction:'UPDATE'|'DEACTIVATE'|'RESTORE',name?:string)=>{
  if(!supabase)return;setBusinessActionBusy(businessId);setError('');
  try{
   const {data,error:sessionError}=await supabase.auth.getSession();if(sessionError||!data.session)throw new Error('AUTH_REQUIRED');
   await loadPlatformAdminConsole(data.session,{action:'MANAGE_BUSINESS',businessId,businessAction,name});
   setEditingBusinessId('');setEditingBusinessName('');setRefreshKey(v=>v+1);
  }catch(cause){setError(cause instanceof Error?cause.message:'BUSINESS_MANAGEMENT_FAILED');}
  finally{setBusinessActionBusy('');}
 };
 const loadTab=useCallback(async()=>{
  const requestId=++requestSequence.current;
  if(!supabase){setError('SUPABASE_CLIENT_NOT_CONFIGURED');return;}
  setLoading(true);setError('');setPayload({});
  try{
   const {data,error:sessionError}=await supabase.auth.getSession();if(sessionError||!data.session)throw new Error('AUTH_REQUIRED');
   const selected=TABS.find(item=>item.id===tab)!;
   const result=await loadPlatformAdminConsole<Payload>(data.session,{action:selected.action,page,search:tab==='businesses'?search:undefined});
   if(requestId===requestSequence.current)setPayload(result);
  }catch(cause){if(requestId===requestSequence.current)setError(cause instanceof Error?cause.message:'PLATFORM_ADMIN_REQUEST_FAILED');}
  finally{if(requestId===requestSequence.current)setLoading(false);}
 },[page,refreshKey,search,tab]);
 useEffect(()=>{void loadOverview().catch(cause=>setError(cause instanceof Error?cause.message:'OVERVIEW_FAILED'));},[loadOverview,refreshKey]);
 useEffect(()=>{void loadTab();return()=>{requestSequence.current+=1;};},[loadTab]);
 const rows:any[]=tab==='businesses'?payload.businesses||[]:tab==='users'?payload.users||[]:tab==='subscriptions'?payload.subscriptions||[]:tab==='content'?payload.documents||[]:tab==='reports'?payload.events||[]:[];
 const hasNextPage=Number(payload.total??rows.length)>page*Number(payload.pageSize??25);
 const columns:Array<[string,(row:any)=>string]>=tab==='businesses'
 ?[['الاسم',r=>valueLabel(r.name)],['الكود',r=>valueLabel(r.code)],['الحالة',r=>valueLabel(r.status)],['تاريخ الإنشاء',r=>dateLabel(r.created_at)]]
 :tab==='users'?[['معرف المستخدم',r=>valueLabel(r.userId)],['البريد المؤكد',r=>valueLabel(r.email)],['الهاتف المؤكد',r=>valueLabel(r.phone)],['معرفات العضويات',r=>(r.memberships||[]).map((m:any)=>m.id).filter(Boolean).join('، ')||'—'],['نطاق العضوية',r=>(r.memberships||[]).map((m:any)=>[m.tenant_id,m.business_id,m.branch_id].filter(Boolean).join(' / ')).join('، ')||'—'],['الأدوار',r=>(r.memberships||[]).map((m:any)=>m.role).filter(Boolean).join('، ')||'—'],['حالة العضوية',r=>(r.memberships||[]).map((m:any)=>m.status).filter(Boolean).join('، ')||'—'],['آخر دخول',r=>dateLabel(r.lastSignInAt)]]
 :tab==='subscriptions'?[['النشاط',r=>valueLabel(r.business_id)],['الباقة',r=>valueLabel(r.tier_code)],['الدورة',r=>valueLabel(r.billing_cycle)],['الحالة',r=>valueLabel(r.status)],['الانتهاء',r=>dateLabel(r.ends_at)]]
 :tab==='content'?[['العنوان',r=>valueLabel(r.title)],['النوع',r=>valueLabel(r.document_type)],['الحالة',r=>valueLabel(r.status)],['آخر تحديث',r=>dateLabel(r.updated_at)]]
 :tab==='reports'?[['الحدث',r=>valueLabel(r.action)],['الكيان',r=>valueLabel(r.entity_type)],['النتيجة',r=>valueLabel(r.result)],['التاريخ',r=>dateLabel(r.created_at)]]:[];
 return <main className="min-h-[70vh] bg-slate-50 p-4 md:p-7" dir="rtl"><div className="mx-auto max-w-7xl space-y-5">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold text-emerald-700">MANTIQATIX · PLATFORM ROOT</p><h1 className="mt-1 text-2xl font-black text-slate-900">لوحة الإدارة العليا</h1><p className="mt-1 text-sm text-slate-500">إدارة مقيدة بسجل الإدارة الخاص؛ تغييرات الأنشطة تمر عبر RPC موثق بسجل التدقيق. بقية الوحدات تظل للقراءة حتى اعتماد عقودها الآمنة.</p></div>
  <button type="button" onClick={()=>setRefreshKey(v=>v+1)} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700">تحديث البيانات</button></header>
  <section className="grid grid-cols-2 gap-3 md:grid-cols-5">{[['الأنشطة',overview?.businesses],['العضويات',overview?.memberships],['الاشتراكات',overview?.subscriptions],['المستندات',overview?.contentDocuments],['سجلات التدقيق',overview?.auditEvents]].map(([label,value])=><article key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-bold text-slate-500">{label}</p><p className="mt-2 text-2xl font-black text-slate-900">{typeof value==='number'?value.toLocaleString('ar-EG'):'—'}</p></article>)}</section>
  <nav className="flex flex-wrap gap-2" aria-label="أقسام الإدارة العليا">{TABS.map(item=><button key={item.id} type="button" onClick={()=>{setTab(item.id);setPage(1);}} aria-pressed={tab===item.id} className={tab===item.id?'rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white':'rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700'}>{item.label}</button>)}</nav>
  {tab==='users'&&<p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">إدارة العضويات معطلة مؤقتاً: المعرّفات الحالية تتضمن قيماً نصية قديمة، بينما إجراء الإدارة المنشور يقبل UUID فقط. لن نرسل تعديلات قد تفشل أو تستهدف سجلاً غير صحيح قبل إضافة عقد متوافق.</p>}
  {tab==='businesses'&&<input value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} aria-label="بحث بالاسم أو الكود" placeholder="بحث بالاسم أو الكود" className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm"/>}
  {error&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">تعذر تحميل البيانات: {error}</div>}
  <section aria-busy={loading} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 className="font-black text-slate-900">{TABS.find(item=>item.id===tab)?.label}</h2><span role="status" aria-live="polite" className="text-xs text-slate-500">{loading?'جارٍ التحميل…':'إجمالي السجلات: '+valueLabel(payload.total??rows.length)}</span></div>
  {tab==='categories'?<div className="grid gap-4 p-4 md:grid-cols-2"><div><h3 className="mb-2 font-bold">القطاعات</h3>{(payload.sectors||[]).map((r:any)=><p key={r.id} className="border-b border-slate-100 py-2 text-sm">{r.name_ar} <span className="text-slate-400">({r.code})</span></p>)}</div><div><h3 className="mb-2 font-bold">التصنيفات</h3>{(payload.categories||[]).map((r:any)=><p key={r.id} className="border-b border-slate-100 py-2 text-sm">{r.name_ar} <span className="text-slate-400">({r.code})</span></p>)}</div></div>
  :<div className="overflow-x-auto"><table className="w-full min-w-[680px] text-right text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr>{columns.map(([label])=><th key={label} className="px-4 py-3 font-bold">{label}</th>)}{tab==='businesses'&&<th className="px-4 py-3 font-bold">الإجراءات</th>}</tr></thead><tbody>{rows.map((row,index)=><tr key={row.id||row.userId||index} className="border-t border-slate-100">{columns.map(([label,render])=><td key={label} className="px-4 py-3 text-slate-700">{render(row)}</td>)}{tab==='businesses'&&<td className="px-4 py-3"><div className="flex min-w-[260px] flex-wrap items-center gap-2">
 {editingBusinessId===row.id?<><input aria-label="اسم النشاط الجديد" value={editingBusinessName} onChange={e=>setEditingBusinessName(e.target.value)} maxLength={120} className="w-40 rounded-lg border border-slate-300 px-2 py-1"/><button type="button" disabled={businessActionBusy===row.id||editingBusinessName.trim().length<2} onClick={()=>void runBusinessAction(row.id,'UPDATE',editingBusinessName)} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">حفظ</button><button type="button" onClick={()=>{setEditingBusinessId('');setEditingBusinessName('');}} className="rounded-lg border px-3 py-1.5 text-xs">إلغاء</button></>
 :<><button type="button" disabled={Boolean(businessActionBusy)} onClick={()=>{setEditingBusinessId(row.id);setEditingBusinessName(row.name||'');}} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold disabled:opacity-40">تعديل الاسم</button>
 {row.status==='ACTIVE'?<button type="button" disabled={Boolean(businessActionBusy)} onClick={()=>{if(window.confirm('سيتم إيقاف النشاط وتسجيل العملية. هل تريد المتابعة؟'))void runBusinessAction(row.id,'DEACTIVATE');}} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-40">إيقاف</button>:<button type="button" disabled={Boolean(businessActionBusy)} onClick={()=>void runBusinessAction(row.id,'RESTORE')} className="rounded-lg border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-40">إعادة تفعيل</button>}</>}
 </div></td>}</tr>)}</tbody></table>{!loading&&rows.length===0&&<p className="p-8 text-center text-sm text-slate-500">لا توجد سجلات في هذا القسم.</p>}</div>}</section>
  {tab!=='categories'&&<div className="flex items-center justify-between"><button type="button" disabled={page<=1||loading} onClick={()=>setPage(v=>Math.max(1,v-1))} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm disabled:opacity-40">السابق</button><span className="text-xs text-slate-500">صفحة {page}</span><button type="button" disabled={!hasNextPage||loading} onClick={()=>setPage(v=>v+1)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm disabled:opacity-40">التالي</button></div>}
 </div></main>;
};
