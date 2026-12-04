import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardList, Loader2, Plus, RefreshCw, ShieldAlert, Truck } from 'lucide-react';
import type { Business, AuthSession } from '../../types';
import { supabase } from '../../lib/supabaseClient';
import { isPurchaseOrderApprovalPending, isPurchaseOrderApprover, purchaseOrderErrorMessage, resolvePurchaseOrderAccess } from '../../lib/purchaseOrderAccess';
import { invokePurchaseOrderFunction } from '../../lib/purchaseOrdersClient';

type Row = Record<string, any>;
type Item = { id: string; name_ar: string; sku?: string | null; branch_id?: string | null };
type Warehouse = { id: string; name: string; code?: string };
const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];
const record = (value: unknown): Row => value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
const number = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0;
const uid = () => crypto.randomUUID();
const money = (value: unknown, currency: string) => number(value).toLocaleString('ar-EG', { maximumFractionDigits: 2 }) + ' ' + currency;
const date = (value?: string) => value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleString('ar-EG') : '—';
const orderNumber = () => 'PO-' + new Date().toISOString().slice(0,10).replaceAll('-','') + '-' + uid().slice(0,8).toUpperCase();
const receiptNumber = () => 'GRN-' + new Date().toISOString().slice(0,10).replaceAll('-','') + '-' + uid().slice(0,8).toUpperCase();

export function PurchaseOrdersWorkspace({ business, session, currency = 'ج.م' }: { business: Business; session: AuthSession; currency?: string }) {
  const access = useMemo(() => resolvePurchaseOrderAccess(session, business.id), [session.supabaseMembershipStatus, session.supabaseMemberships, session.supabaseActiveMembershipId, business.id]);
  const scopedMembership = access.ok ? access.membership : null;
  const [orders, setOrders] = useState<Row[]>([]);
  const [detail, setDetail] = useState<Row | null>(null);
  const [selected, setSelected] = useState('');
  const [products, setProducts] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [working, setWorking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{type:'success'|'error';text:string}|null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [poNo, setPoNo] = useState(orderNumber());
  const [supplierId, setSupplierId] = useState('');
  const [reason, setReason] = useState('');
  const [tax, setTax] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('0');
  const [receiptLine, setReceiptLine] = useState('');
  const [receiptNo, setReceiptNo] = useState(receiptNumber());
  const [receiptQty, setReceiptQty] = useState('1');
  const [warehouseId, setWarehouseId] = useState('');
  const [query, setQuery] = useState('');
  const [createKey, setCreateKey] = useState(uid());
  const [lineRequestId, setLineRequestId] = useState(uid());
  const [receiptRequestId, setReceiptRequestId] = useState(uid());

  const call = useCallback(async (name: string, body: Row) => {
    if (!supabase) throw new Error('SUPABASE_UNAVAILABLE');
    const result = await invokePurchaseOrderFunction<Row>(supabase, name, body);
    if (!result.success) throw result.error;
    return record(result.data);
  }, []);

  const readDetail = useCallback(async (id: string) => {
    if (!scopedMembership) return;
    const payload = await call('erp-purchase-order-detail', { tenantId: scopedMembership.tenantId, businessId: business.id, purchaseOrderId: id });
    setDetail({ order: record(payload.order), items: list(payload.items), receipts: list(payload.receipts), events: list(payload.events) });
  }, [call, scopedMembership?.tenantId, business.id]);

  const refresh = useCallback(async () => {
    if (!scopedMembership) return;
    setLoading(true); setMessage(null);
    try {
      const payload = await call('erp-purchase-orders', { tenantId: scopedMembership.tenantId, businessId: business.id, branchId: scopedMembership.branchId ?? null, limit: 50, offset: 0 });
      setOrders(list<Row>(payload.orders));
      if (selected) await readDetail(selected);
    } catch (error) { setMessage({ type: 'error', text: purchaseOrderErrorMessage(error) }); }
    finally { setLoading(false); }
  }, [call, scopedMembership?.tenantId, scopedMembership?.branchId, business.id, selected, readDetail]);

  useEffect(() => {
    let cancelled = false;
    setOrders([]);
    setProducts([]);
    setWarehouses([]);
    setDetail(null);
    setSelected('');
    setWarehouseId('');
    setLoading(Boolean(supabase && scopedMembership));
    setMessage(null);

    if (!supabase || !scopedMembership) {
      setLoading(false);
      return () => { cancelled = true; };
    }

    const load = async () => {
      try {
        const [lookupPayload, orderPayload] = await Promise.all([
          call('erp-purchase-order-lookups', {
            tenantId: scopedMembership.tenantId,
            businessId: business.id,
            branchId: scopedMembership.branchId ?? null,
          }),
          call('erp-purchase-orders', {
            tenantId: scopedMembership.tenantId,
            businessId: business.id,
            branchId: scopedMembership.branchId ?? null,
            limit: 50,
            offset: 0,
          }),
        ]);
        if (cancelled) return;
        const nextProducts = list<Item>(lookupPayload.products);
        const nextWarehouses = list<Warehouse>(lookupPayload.warehouses);
        setProducts(nextProducts);
        setWarehouses(nextWarehouses);
        setOrders(list<Row>(orderPayload.orders));
        setWarehouseId(nextWarehouses[0] ? String(nextWarehouses[0].id) : '');
      } catch (error) {
        if (!cancelled) setMessage({ type: 'error', text: purchaseOrderErrorMessage(error) });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => { cancelled = true; };
  }, [scopedMembership?.membershipId, scopedMembership?.tenantId, scopedMembership?.branchId, business.id, call]);

  const mutate = async (action: () => Promise<void>, success: string) => {
    setWorking(true); setMessage(null);
    try { await action(); await refresh(); setMessage({ type: 'success', text: success }); }
    catch (error) { setMessage({ type: 'error', text: purchaseOrderErrorMessage(error) }); }
    finally { setWorking(false); }
  };

  if (!access.ok) {
    const labels: Record<string,string> = { loading: 'جارٍ التحقق من عضوية النشاط...', unavailable: 'تعذر تحميل عضويات Supabase؛ لا يمكن فتح أوامر الشراء دون سياق موثوق.', missing_business_membership: 'لا توجد عضوية نشطة لهذا النشاط. صلاحية إدارة المنصة وحدها لا تمنح صلاحية على نشاط بعينه.', ambiguous_membership: 'توجد عضويات متعددة لهذا النشاط؛ اختر العضوية النشطة أولاً.' };
    return <section dir="rtl" className="rounded-3xl border border-amber-200 bg-white p-6" data-testid="purchase-orders-access-blocked"><ShieldAlert className="mb-2 h-6 w-6 text-amber-600"/><h2 className="font-black">أوامر الشراء والاستلام</h2><p className="mt-2 text-sm text-slate-600">{labels[access.reason]}</p></section>;
  }
  const member = access.membership;
  if (!supabase) return <div dir="rtl" className="rounded-2xl border border-rose-200 bg-white p-5 text-sm text-rose-800">اتصال Supabase غير متاح؛ لا توجد بيانات تجريبية بديلة.</div>;

  const filtered = orders.filter((o) => (String(o.order_number ?? '') + ' ' + String(o.supplier_id ?? '') + ' ' + String(o.status ?? '')).toLowerCase().includes(query.toLowerCase()));
  const order = record(detail?.order);
  const lines = list<Row>(detail?.items);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId.trim() || !poNo.trim() || !Number.isFinite(Number(tax)) || Number(tax)<0 || !Number.isFinite(Number(discount)) || Number(discount)<0) { setMessage({type:'error',text:'أدخل رقم أمر الشراء ومعرّف المورد وضريبة وخصماً صحيحين.'}); return; }
    await mutate(async () => {
      const result = await call('erp-purchase-order-create',{id:createKey,tenantId:member.tenantId,businessId:business.id,branchId:member.branchId??null,orderNumber:poNo.trim(),supplierId:supplierId.trim(),taxAmount:Number(tax),discountAmount:Number(discount),reason:reason.trim()||null});
      const created = record(result.order ?? result.purchase_order ?? result);
      if (created.id) { setSelected(String(created.id)); await readDetail(String(created.id)); }
      setCreateKey(uid()); setPoNo(orderNumber()); setSupplierId(''); setReason(''); setTax('0'); setDiscount('0'); setShowCreate(false);
    },'تم إنشاء مسودة أمر الشراء على الخادم.');
  };
  const addLine = async (e: React.FormEvent) => {
    e.preventDefault();
    const product = products.find((x) => x.id === productId);
    if (!product || !Number.isFinite(Number(quantity)) || Number(quantity)<=0 || !Number.isFinite(Number(unitCost)) || Number(unitCost)<0) { setMessage({type:'error',text:'اختر صنفاً وأدخل كمية وتكلفة صحيحتين.'}); return; }
    await mutate(async () => {
      const lineNumber = Math.max(0,...lines.map((x) => number(x.line_number))) + 1;
      await call('erp-purchase-order-item',{id:lineRequestId,tenantId:member.tenantId,businessId:business.id,purchaseOrderId:String(order.id),lineNumber,productId:product.id,orderedQuantity:Number(quantity),unitCost:Number(unitCost)});
      await readDetail(String(order.id));
      setLineRequestId(uid());
      setProductId(''); setQuantity('1'); setUnitCost('0');
    },'تمت إضافة بند أمر الشراء.');
  };
  const status = String(order.status ?? '').toUpperCase();
  const setStatus = async (targetStatus: 'SUBMITTED'|'APPROVED') => mutate(async () => { await call('erp-purchase-order-status',{orderId:String(order.id),targetStatus}); await readDetail(String(order.id)); }, targetStatus==='SUBMITTED'?'تم إرسال الأمر للمراجعة.':'تم اعتماد الأمر.');
  const receive = async (e: React.FormEvent, line: Row) => {
    e.preventDefault();
    const remaining = Math.max(0,number(line.ordered_quantity)-number(line.received_quantity));
    if (!warehouseId || !receiptNo.trim() || !Number.isFinite(Number(receiptQty)) || Number(receiptQty)<=0 || Number(receiptQty)>remaining) { setMessage({type:'error',text:'اختر مخزناً وأدخل رقم إيصال وكمية ضمن المتبقي.'}); return; }
    await mutate(async () => {
      await call('erp-purchase-receive',{id:receiptRequestId,tenant_id:member.tenantId,business_id:business.id,purchase_order_id:String(order.id),purchase_order_item_id:String(line.id),receipt_number:receiptNo.trim(),warehouse_id:warehouseId,product_id:String(line.product_id),received_quantity:Number(receiptQty)});
      await readDetail(String(order.id));
      setReceiptRequestId(uid());
      setReceiptLine(''); setReceiptNo(receiptNumber()); setReceiptQty('1');
    },'تم تسجيل الاستلام وتحديث المخزون على الخادم.');
  };

  return <section dir="rtl" className="space-y-4" data-testid="purchase-orders-workspace">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3"><ClipboardList className="h-7 w-7 text-indigo-700"/><div><h2 className="text-xl font-black text-slate-900">أوامر الشراء والاستلام</h2><p className="text-xs text-slate-500">{business.name} • {member.branchId?'نطاق الفرع':'نطاق النشاط'}</p><p className="text-[10px] text-slate-400">كل الكتابات عبر Edge Functions؛ صلاحية العضوية يعاد التحقق منها على الخادم.</p></div></div>
      <div className="flex gap-2"><button type="button" onClick={() => void refresh()} disabled={loading||working} className="rounded-xl border px-3 py-2 text-xs font-bold"><RefreshCw className="ml-1 inline h-4 w-4"/>{loading?'تحميل':'تحديث'}</button><button type="button" onClick={() => setShowCreate(!showCreate)} className="rounded-xl bg-indigo-700 px-4 py-2 text-xs font-black text-white"><Plus className="ml-1 inline h-4 w-4"/>أمر جديد</button></div>
    </header>
    {message && <div role={message.type==='error'?'alert':'status'} aria-live="polite" className={'rounded-xl border p-3 text-xs font-bold '+(message.type==='error'?'border-rose-200 bg-rose-50 text-rose-800':'border-emerald-200 bg-emerald-50 text-emerald-800')}>{message.type==='error'?<AlertCircle className="ml-1 inline h-4 w-4"/>:<CheckCircle2 className="ml-1 inline h-4 w-4"/>}{message.text}</div>}
    {showCreate && <form onSubmit={submit} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4" data-testid="purchase-order-create-form"><h3 className="font-black">مسودة أمر شراء جديدة</h3><div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4"><label className="text-xs font-bold">رقم الأمر<input required maxLength={120} value={poNo} onChange={e=>setPoNo(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-xs font-bold">معرّف المورد<input required maxLength={120} value={supplierId} onChange={e=>setSupplierId(e.target.value)} className="mt-1 w-full rounded-lg border p-2" placeholder="Supplier ID"/></label><label className="text-xs font-bold">الضريبة<input type="number" min="0" step="0.01" value={tax} onChange={e=>setTax(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-xs font-bold">الخصم<input type="number" min="0" step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label></div><label className="block text-xs font-bold">ملاحظات<textarea maxLength={1500} value={reason} onChange={e=>setReason(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><button disabled={working} className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-black text-white">{working?'جارٍ الحفظ':'إنشاء المسودة'}</button></form>}
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="space-y-2"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="بحث برقم الأمر أو المورد" aria-label="بحث أوامر الشراء" className="w-full rounded-xl border bg-white p-3 text-sm"/>{filtered.length===0?<div className="rounded-2xl border border-dashed bg-white p-7 text-center text-sm text-slate-500">{loading?'جارٍ تحميل الأوامر...':'لا توجد أوامر شراء ظاهرة.'}</div>:filtered.map(o=><button type="button" key={o.id} onClick={async()=>{setSelected(String(o.id));setDetail(null);try{await readDetail(String(o.id));}catch(e){setMessage({type:'error',text:purchaseOrderErrorMessage(e)});}}} className={'w-full rounded-2xl border bg-white p-4 text-right '+(selected===o.id?'border-indigo-400 ring-2 ring-indigo-100':'border-slate-200')}><div className="flex justify-between gap-2"><b>{o.order_number||o.id}</b><span className="text-xs text-slate-500">{o.status||'—'}</span></div><div className="mt-2 flex justify-between text-xs text-slate-500"><span>المورد: {o.supplier_id}</span><b className="text-slate-800">{money(o.total_amount,currency)}</b></div><p className="mt-1 text-[10px] text-slate-400">{date(o.created_at)}</p></button>)}</div>
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">{!selected?<div className="py-10 text-center text-sm text-slate-500">اختر أمر شراء لعرض تفاصيله.</div>:!detail?<div className="py-10 text-center text-sm text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin"/>تحميل التفاصيل...</div>:<div className="space-y-4">
        <div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-black">{order.order_number||order.id}</h3><p className="text-xs text-slate-500">{order.supplier_id} • {date(order.created_at)}</p></div><b className="text-sm">{money(order.total_amount,currency)}</b></div>
        {status==='DRAFT'&&<form onSubmit={addLine} className="space-y-2 rounded-xl bg-indigo-50 p-3" data-testid="purchase-order-add-line-form"><b className="text-sm">إضافة بند</b><select required value={productId} onChange={e=>setProductId(e.target.value)} className="w-full rounded-lg border bg-white p-2 text-xs"><option value="">اختر صنفاً من كتالوج النشاط</option>{products.map(p=><option key={p.id} value={p.id}>{p.name_ar}{p.sku?' • '+p.sku:''}</option>)}</select><div className="grid grid-cols-2 gap-2"><label className="text-[11px]">الكمية<input type="number" min="0.001" step="0.001" max="1000000000" required value={quantity} onChange={e=>setQuantity(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-[11px]">تكلفة الوحدة<input type="number" min="0" step="0.01" max="1000000000000" required value={unitCost} onChange={e=>setUnitCost(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label></div><button disabled={working||products.length===0} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-black text-white"><Plus className="ml-1 inline h-4 w-4"/>إضافة البند</button>{products.length===0&&<p className="text-[10px] text-amber-700">لا توجد أصناف فعالة متاحة.</p>}</form>}
        <div><h4 className="mb-2 text-sm font-black">بنود الأمر ({lines.length})</h4>{lines.length===0?<p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">لا توجد بنود مسجلة.</p>:lines.map(line=>{const remaining=Math.max(0,number(line.ordered_quantity)-number(line.received_quantity));const canReceive=['APPROVED','POSTED'].includes(status)&&remaining>0;return <div key={line.id} className="mb-2 rounded-xl border p-3" data-testid={'purchase-order-line-'+line.id}><div className="flex justify-between gap-2 text-xs"><b>{line.product_name_snapshot||line.product_id}</b><b>{money(number(line.ordered_quantity)*number(line.unit_cost),currency)}</b></div><p className="mt-1 text-[10px] text-slate-500">مطلوب {number(line.ordered_quantity)} • مستلم {number(line.received_quantity)} • متبقي {remaining}</p>{canReceive&&<button type="button" onClick={()=>{setReceiptLine(receiptLine===line.id?'':line.id);setReceiptQty(String(Math.min(1,remaining)));}} className="mt-2 rounded-lg border border-emerald-300 px-3 py-2 text-[11px] font-bold text-emerald-800"><Truck className="ml-1 inline h-4 w-4"/>تسجيل استلام</button>}{receiptLine===line.id&&canReceive&&<form onSubmit={e=>receive(e,line)} className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-emerald-50 p-3" data-testid="purchase-order-receipt-form"><label className="col-span-2 text-[11px]">المخزن<select required value={warehouseId} onChange={e=>setWarehouseId(e.target.value)} className="mt-1 w-full rounded border bg-white p-2"><option value="">اختر المخزن</option>{warehouses.map(w=><option key={w.id} value={w.id}>{w.name}{w.code?' ('+w.code+')':''}</option>)}</select></label><label className="text-[11px]">رقم الإيصال<input required maxLength={120} value={receiptNo} onChange={e=>setReceiptNo(e.target.value)} className="mt-1 w-full rounded border p-2"/></label><label className="text-[11px]">الكمية المستلمة<input required type="number" min="0.001" step="0.001" max={remaining} value={receiptQty} onChange={e=>setReceiptQty(e.target.value)} className="mt-1 w-full rounded border p-2"/></label><button disabled={working||warehouses.length===0} className="col-span-2 rounded bg-emerald-700 px-3 py-2 text-xs font-black text-white">تأكيد الاستلام</button>{warehouses.length===0&&<p className="col-span-2 text-[10px] text-rose-700">لا يوجد مخزن نشط ضمن النطاق.</p>}</form>}</div>;})}</div>
        <div className="flex flex-wrap gap-2 border-t pt-3">{status==='DRAFT'&&<button onClick={()=>void setStatus('SUBMITTED')} disabled={working||lines.length===0} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-black text-white">إرسال للمراجعة</button>}{isPurchaseOrderApprovalPending(status)&&isPurchaseOrderApprover(member.role)&&<button onClick={()=>void setStatus('APPROVED')} disabled={working} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-black text-white">اعتماد الأمر</button>}{isPurchaseOrderApprovalPending(status)&&!isPurchaseOrderApprover(member.role)&&<span className="text-[11px] text-amber-700"><ShieldAlert className="ml-1 inline h-4 w-4"/>الاعتماد للمالك/مدير النشاط المخوّل.</span>}<button onClick={()=>{setSelected('');setDetail(null);}} className="rounded-lg border px-3 py-2 text-xs">إغلاق</button></div>
        {list<Row>(detail.receipts).length>0&&<div className="border-t pt-3"><b className="text-sm">إيصالات الاستلام</b>{list<Row>(detail.receipts).map(r=><p key={r.id} className="mt-2 rounded-lg bg-slate-50 p-2 text-xs">{r.receipt_number} • {number(r.received_quantity)} • {date(r.created_at)}</p>)}</div>}
      </div>}</div>
    </div>
    <p className="text-[10px] leading-5 text-slate-400">المنتجات والمخازن تُقرأ من Supabase بمرشحات النشاط والفرع. أوامر الشراء والاستلام تُنفذ عبر Edge Functions؛ نجاح الواجهة لا يثبت نشر مقترحات SQL على الإنتاج.</p>
  </section>;
}
