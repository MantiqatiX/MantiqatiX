import React, { useState, useEffect } from 'react';
import { supabase, isDemoSupabaseRuntime, isSupabaseConfigured } from '../../lib/supabaseClient';
import { mapDemoCustomerOrders, type DemoCustomerOrder } from '../../lib/demoCustomerOrders';
import { useApp } from '../../context/AppContext';
import { PersonalSiteBookmark } from '../../types';
import {
  User,
  Mail,
  Phone,
  Store,
  ShieldCheck,
  X,
  KeyRound,
  CheckCircle2,
  ExternalLink,
  ShoppingBag,
  Crown,
  Globe,
  Plus,
  Trash2,
  Lock,
  RefreshCw,
  Clock3,
} from 'lucide-react';

export const UserProfileModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const {
    authSession,
    subscribers,
    updateSubscriber,
    businesses,
    setCurrentView,
    setSelectedBusinessId,
    openMemberMessagingForTarget,
    demoCustomerAccounts,
    updateCustomerAccount,
    loginAsCustomer,
    loginAsSubscriber,
    loginAsAdmin,
    currentWallet,
    setIsWalletModalOpen,
  } = useApp();

  const isCustomer = authSession.role === 'customer';
  const isMerchant = authSession.role === 'subscriber';
  const isAdmin = authSession.role === 'admin' || authSession.role === 'super_admin';

  const currentCustomer = isCustomer
    ? demoCustomerAccounts.find((c) => c.id === authSession.subscriberId) || demoCustomerAccounts[0]
    : null;

  const currentSubscriber = isMerchant
    ? subscribers.find((s) => s.id === authSession.subscriberId) || subscribers[0]
    : isAdmin
    ? subscribers[0]
    : null;

  const assignedBusiness = isMerchant
    ? businesses.find((b) => b.id === (currentSubscriber?.businessId || authSession.businessId))
    : null;

  const [fullName, setFullName] = useState(
    currentCustomer?.fullName || currentSubscriber?.fullName || authSession.subscriberName || ''
  );
  const [email, setEmail] = useState(
    currentCustomer?.email || currentSubscriber?.email || authSession.userEmail || ''
  );
  const [phone, setPhone] = useState(
    currentCustomer?.phone || currentSubscriber?.phone || authSession.userPhone || ''
  );
  const [password, setPassword] = useState(
    currentCustomer?.password || currentSubscriber?.password || ''
  );
  const [personalSites, setPersonalSites] = useState<PersonalSiteBookmark[]>(currentSubscriber?.personalSites || []);
  const [newSiteTitle, setNewSiteTitle] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');
  const [siteError, setSiteError] = useState('');
  const [successMsg, setSuccessMsg] = useState(false);
  const [customerOrders, setCustomerOrders] = useState<DemoCustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [ordersRefreshToken, setOrdersRefreshToken] = useState(0);
  const [cancellingOrderId, setCancellingOrderId] = useState('');
  const [ordersActionError, setOrdersActionError] = useState('');

  useEffect(() => {
    let active = true;
    const loadCustomerOrders = async () => {
      if (
        !isOpen ||
        !isCustomer ||
        !isDemoSupabaseRuntime ||
        !isSupabaseConfigured ||
        !supabase ||
        !authSession.supabaseUserId
      ) {
        if (active) {
          setCustomerOrders([]);
          setOrdersError('');
          setOrdersLoading(false);
        }
        return;
      }

      setOrdersLoading(true);
      setOrdersError('');
      try {
        const { data: userData, error: userError } = await supabase.auth.getUser();
        const user = userData.user;
        if (userError || !user || user.id !== authSession.supabaseUserId || user.is_anonymous) {
          throw new Error('CUSTOMER_SESSION_NOT_VERIFIED');
        }

        // The query is scoped to the verified Auth UID and the isolated DEMO tenant.
        // RLS remains the authoritative access control; the browser never uses service-role credentials.
        const { data: orderRows, error: orderError } = await supabase
          .from('orders')
          .select('id,status,total_amount,currency,items_json,created_at,updated_at')
          .eq('tenant_id', 'MNTY-PLATFORM')
          .eq('customer_id', user.id)
          .order('created_at', { ascending: false })
          .limit(30);
        if (orderError) throw orderError;

        const orderIds = (orderRows || []).map((row: any) => String(row.id)).filter(Boolean);
        let historyRows: any[] = [];
        if (orderIds.length > 0) {
          const { data, error } = await supabase
            .from('order_status_history')
            .select('order_id,new_status,created_at')
            .in('order_id', orderIds)
            .order('created_at', { ascending: false })
            .limit(120);
          // Order summaries remain useful if history is unavailable; RLS still governs both reads.
          if (!error) historyRows = data || [];
        }

        if (active) setCustomerOrders(mapDemoCustomerOrders(orderRows || [], historyRows));
      } catch {
        if (active) {
          setCustomerOrders([]);
          setOrdersError('تعذر تحميل طلبات حسابك الآن. تأكد من اتصالك ثم أعد المحاولة.');
        }
      } finally {
        if (active) setOrdersLoading(false);
      }
    };

    void loadCustomerOrders();
    return () => {
      active = false;
    };
  }, [isOpen, isCustomer, authSession.supabaseUserId, ordersRefreshToken]);

  const cancelCustomerOrder = async (orderId: string) => {
    if (!supabase || !isDemoSupabaseRuntime || !isSupabaseConfigured || !authSession.supabaseUserId) return;
    if (!window.confirm('هل تريد إلغاء هذا الطلب؟')) return;
    setCancellingOrderId(orderId);
    setOrdersActionError('');
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user || userData.user.id !== authSession.supabaseUserId || userData.user.is_anonymous) {
        throw new Error('CUSTOMER_SESSION_NOT_VERIFIED');
      }
      const { data, error } = await supabase.functions.invoke('demo-order-status-update', {
        body: { orderId, tenantId: 'MNTY-PLATFORM', newStatus: 'CANCELLED' },
      });
      if (error || data?.ok !== true || data?.order?.status !== 'CANCELLED') {
        throw new Error('DEMO_ORDER_CANCELLATION_FAILED');
      }
      setOrdersRefreshToken((value) => value + 1);
    } catch {
      setOrdersActionError('تعذر إلغاء الطلب. قد تكون حالته تغيرت أو لم يعد الإلغاء متاحًا.');
    } finally {
      setCancellingOrderId('');
    }
  };

  useEffect(() => {
    if (isCustomer && currentCustomer) {
      setFullName(currentCustomer.fullName || '');
      setEmail(currentCustomer.email || '');
      setPhone(currentCustomer.phone || '');
      setPassword(currentCustomer.password || '');
      setPersonalSites([]);
    } else if (currentSubscriber) {
      setFullName(currentSubscriber.fullName || '');
      setEmail(currentSubscriber.email || '');
      setPhone(currentSubscriber.phone || '');
      setPassword(currentSubscriber.password || '');
      setPersonalSites(currentSubscriber.personalSites || []);
    }
  }, [isCustomer, currentCustomer?.id, currentSubscriber?.id, isOpen]);

  if (!isOpen) return null;

  const handleAddPersonalSite = () => {
    setSiteError('');
    if (!newSiteTitle.trim() || !newSiteUrl.trim()) {
      setSiteError('يرجى إدخال اسم الموقع والرابط.');
      return;
    }
    if (personalSites.length >= 15) {
      setSiteError('الحد الأقصى المسموح به هو 15 موقعاً لحفظ اهتماماتك الشخصية.');
      return;
    }
    const formattedUrl = newSiteUrl.trim().startsWith('http')
      ? newSiteUrl.trim()
      : `https://${newSiteUrl.trim()}`;

    const newBookmark: PersonalSiteBookmark = {
      id: `psite_${Date.now()}`,
      title: newSiteTitle.trim(),
      url: formattedUrl,
      status: 'pending',
      createdAt: new Date().toISOString().split('T')[0],
    };

    const updatedList = [...personalSites, newBookmark];
    setPersonalSites(updatedList);
    setNewSiteTitle('');
    setNewSiteUrl('');

    if (currentSubscriber) {
      updateSubscriber({
        ...currentSubscriber,
        personalSites: updatedList,
      });
    }
  };

  const handleRemovePersonalSite = (siteId: string) => {
    const updatedList = personalSites.filter((s) => s.id !== siteId);
    setPersonalSites(updatedList);
    if (currentSubscriber) {
      updateSubscriber({
        ...currentSubscriber,
        personalSites: updatedList,
      });
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (isCustomer && currentCustomer) {
      updateCustomerAccount({
        ...currentCustomer,
        fullName,
        email,
        phone,
        password: password || currentCustomer.password,
      });
    } else if (currentSubscriber && !isCustomer) {
      updateSubscriber({
        ...currentSubscriber,
        fullName,
        email,
        phone,
        password: password || currentSubscriber.password,
        personalSites,
      });
    }
    setSuccessMsg(true);
    setTimeout(() => {
      setSuccessMsg(false);
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 text-right max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center shadow-md font-black text-lg ${
                isCustomer
                  ? 'bg-gradient-to-tr from-sky-600 to-blue-600'
                  : isAdmin
                  ? 'bg-gradient-to-tr from-slate-900 to-amber-700'
                  : 'bg-gradient-to-tr from-emerald-600 to-teal-600'
              }`}
            >
              {fullName ? fullName.charAt(0) : 'U'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-lg text-slate-900">
                  {isCustomer
                    ? 'حساب العميل الشخصي'
                    : isAdmin
                    ? 'حساب الإدارة العليا (Super Admin)'
                    : 'حساب صاحب النشاط التجاري'}
                </h3>
                <span
                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                    isCustomer
                      ? 'bg-sky-100 text-sky-800'
                      : isAdmin
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isCustomer
                    ? 'دور: العميل كعميل'
                    : isAdmin
                    ? 'دور: الأدمن كأدمن'
                    : 'دور: النشاط كنشاط (نشاطك فقط)'}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-bold">
                {isCustomer
                  ? 'إدارة بياناتك الشخصية، محفظتك الشرائية، وطلباتك كعميل'
                  : isAdmin
                  ? 'صلاحيات الإدارة الكاملة على كافة الأنشطة والمحافظ'
                  : `إدارة بيانات حسابك ونشاطك المخصص فقط (${assignedBusiness?.name || ''})`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {successMsg && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-2xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>تم حفظ التعديلات بنجاح!</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">الاسم الكامل</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">البريد الإلكتروني (Gmail)</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-hidden text-right"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">رقم الهاتف / الواتساب</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-hidden text-right"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">كلمة المرور الخاصة</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  dir="ltr"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3 py-2.5 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-hidden text-right"
                />
              </div>
            </div>
          </div>

          {isCustomer && isDemoSupabaseRuntime && isSupabaseConfigured && authSession.supabaseUserId && (
            <section className="p-4 bg-white rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-sky-700" />
                  <div>
                    <h4 className="text-xs font-black text-slate-900">طلباتي المسجلة</h4>
                    <p className="text-[10px] text-slate-500">بيانات مباشرة من حسابك في قاعدة بيانات DEMO</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOrdersRefreshToken((value) => value + 1)}
                  disabled={ordersLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-[10px] font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${ordersLoading ? 'animate-spin' : ''}`} />
                  تحديث
                </button>
              </div>

              {ordersLoading && (
                <p className="text-xs text-slate-500 py-3 text-center">جارٍ تحميل طلباتك...</p>
              )}
              {!ordersLoading && ordersError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{ordersError}</div>
              )}
              {ordersActionError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{ordersActionError}</div>
              )}
              {!ordersLoading && !ordersError && customerOrders.length === 0 && (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 text-center">لا توجد طلبات مسجلة على هذا الحساب حتى الآن.</p>
              )}
              {!ordersLoading && customerOrders.length > 0 && (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {customerOrders.map((order) => {
                    const statusLabels: Record<string, string> = {
                      PENDING: 'قيد المراجعة',
                      CONFIRMED: 'تم تأكيد الطلب',
                      ACCEPTED: 'تم قبول الطلب',
                      PROCESSING: 'جارٍ التجهيز',
                      PREPARING: 'جارٍ التجهيز',
                      READY: 'جاهز للاستلام',
                      OUT_FOR_DELIVERY: 'خرج للتوصيل',
                      COMPLETED: 'مكتمل',
                      DELIVERED: 'تم التسليم',
                      CANCELLED: 'ملغي',
                      REJECTED: 'مرفوض',
                    };
                    const statusKey = order.status.toUpperCase();
                    const statusLabel = statusLabels[statusKey] || 'الحالة: ' + order.status;
                    return (
                      <article key={order.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[11px] font-black text-slate-900">طلب #{order.id.slice(0, 8).toUpperCase()}</div>
                            <div className="text-[10px] text-slate-500 mt-1">
                              {new Date(order.createdAt).toLocaleString('ar-EG')}
                            </div>
                          </div>
                          <span className="text-[10px] font-black rounded-full bg-sky-50 text-sky-800 px-2.5 py-1">{statusLabel}</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">{order.itemCount} قطعة</span>
                          <strong className="text-slate-900">{order.totalAmount.toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {order.currency}</strong>
                        </div>
                        {order.history.length > 0 && (
                          <div className="border-t border-slate-100 pt-2 space-y-1">
                            <div className="text-[10px] font-black text-slate-500 flex items-center gap-1"><Clock3 className="w-3 h-3" /> سجل الحالة</div>
                            {order.history.slice(0, 3).map((event, index) => (
                              <div key={order.id + event.createdAt + index} className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                                <span>{statusLabels[event.status.toUpperCase()] || event.status}</span>
                                <span dir="ltr">{new Date(event.createdAt).toLocaleString('ar-EG')}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        {['PENDING', 'CREATED'].includes(statusKey) && (
                          <div className="border-t border-slate-100 pt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() => void cancelCustomerOrder(order.id)}
                              disabled={Boolean(cancellingOrderId)}
                              className="rounded-lg border border-rose-200 px-3 py-1.5 text-[10px] font-black text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            >
                              {cancellingOrderId === order.id ? 'جارٍ الإلغاء...' : 'إلغاء الطلب'}
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Customer Personal Wallet Card */}
          {isCustomer && (
            <div className="p-4 bg-sky-50 rounded-2xl border border-sky-200 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-black text-sky-950">محفظتي الشخصية كعميل</div>
                <div className="text-[11px] text-sky-800 font-bold">
                  الرصيد المتاح للشراء والحجز: {currentWallet?.availableBalance?.toLocaleString('ar-EG')} ج.م
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setIsWalletModalOpen(true);
                }}
                className="bg-sky-600 hover:bg-sky-700 text-white font-black text-xs px-4 py-2 rounded-xl cursor-pointer"
              >
                فتح محفظة العميل
              </button>
            </div>
          )}

          {/* 15 Personal Sites Bookmark Section */}
          {!isCustomer && (
            <div className="p-4 bg-indigo-50/70 rounded-2xl border border-indigo-200 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-black text-indigo-950">
                    مواقع اهتماماتي الشخصية (حتى 15 موقعاً):
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>خاص: لا يراه إلا المشترك والإدارة للموافقة</span>
                  </span>
                  <span className="text-xs font-black text-indigo-700 bg-white px-2.5 py-0.5 rounded-lg border border-indigo-200">
                    {personalSites.length} / 15
                  </span>
                </div>
              </div>

              {siteError && (
                <div className="text-[11px] font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200">
                  {siteError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  placeholder="اسم الموقع أو الاهتمام (مثال: مورد خامات)"
                  value={newSiteTitle}
                  onChange={(e) => setNewSiteTitle(e.target.value)}
                  className="sm:col-span-2 bg-white border border-indigo-200 rounded-xl px-3 py-2 text-xs font-bold"
                />
                <input
                  type="text"
                  dir="ltr"
                  placeholder="الرابط (https://example.com)"
                  value={newSiteUrl}
                  onChange={(e) => setNewSiteUrl(e.target.value)}
                  className="sm:col-span-2 bg-white border border-indigo-200 rounded-xl px-3 py-2 text-xs font-bold text-right"
                />
                <button
                  type="button"
                  onClick={handleAddPersonalSite}
                  disabled={personalSites.length >= 15}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-xs py-2 px-3 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة موقع</span>
                </button>
              </div>

              {personalSites.length > 0 ? (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pt-1">
                  {personalSites.map((site, idx) => (
                    <div
                      key={site.id}
                      className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-indigo-100 text-xs shadow-2xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="font-black text-slate-400">{idx + 1}.</span>
                        <a
                          href={site.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-black text-indigo-700 hover:underline flex items-center gap-1 truncate"
                        >
                          <span>{site.title}</span>
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                        </a>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            site.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : site.status === 'rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {site.status === 'approved' ? 'معتمد من الإدارة ✓' : site.status === 'rejected' ? 'مرفوض' : 'بانتظار موافقة الإدارة'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemovePersonalSite(site.id)}
                        className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                        title="حذف الموقع"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 text-center py-2">
                  لم تقم بإضافة مواقع شخصية بعد. يمكنك إضافة حتى 15 موقعاً لحفظ اهتماماتك ومراجعتها مع الإدارة.
                </p>
              )}
            </div>
          )}

          {/* Assigned Business Card (Strictly shown ONLY for Merchant role) */}
          {isMerchant && assignedBusiness && (
            <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-black text-emerald-950">
                    نشاطك التجاري الحصري المرتبط بحسابك (يظهر نشاطك فقط):
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBusinessId(assignedBusiness.id);
                    setCurrentView('merchant_admin');
                    onClose();
                  }}
                  className="text-emerald-700 hover:text-emerald-800 text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <span>لوحة إدارة نشاطي</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src={assignedBusiness.logoUrl}
                  alt={assignedBusiness.name}
                  onClick={() => {
                    setSelectedBusinessId(assignedBusiness.id);
                    setCurrentView('public_storefront');
                    onClose();
                  }}
                  title="اضغط لعرض النشاط"
                  className="w-12 h-12 rounded-xl object-cover border border-emerald-200 shadow-xs cursor-pointer hover:scale-105 transition-transform"
                />
                <div>
                  <h4
                    onClick={() => {
                      setSelectedBusinessId(assignedBusiness.id);
                      setCurrentView('public_storefront');
                      onClose();
                    }}
                    className="font-black text-sm text-slate-900 hover:text-emerald-700 cursor-pointer transition-colors"
                  >
                    {assignedBusiness.name}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {assignedBusiness.category} • {assignedBusiness.governorate}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Subscriber Personal Member Inbox & Privacy/Location Page Trigger */}
          {isMerchant && (
            <div className="p-4 bg-teal-50/80 rounded-2xl border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-black text-teal-950 flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-teal-600" />
                  <span>صندوق رسائل نشاطك وإعدادات الخصوصية</span>
                </div>
                <p className="text-[11px] text-teal-800">
                  استقبل رسائل العملاء الموجهة لنشاطك فقط وتحكم في خصوصية المراسلة
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  openMemberMessagingForTarget('business', assignedBusiness?.id);
                  onClose();
                }}
                className="bg-teal-600 hover:bg-teal-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>فتح رسائل نشاطي</span>
              </button>
            </div>
          )}

          {/* Role / Operating Mode Quick Switcher for Official Accounts */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
            <label className="block text-xs font-black text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>تبديل الحساب الفعلي المعتمد (لإدارة الصلاحيات الحقيقية):</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  loginAsCustomer('karim_customer', 'customer123');
                  onClose();
                }}
                className={`p-3 rounded-xl border text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center gap-1 shadow-xs ${
                  isCustomer
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'border-sky-300 bg-white hover:bg-sky-600 hover:text-white text-slate-800'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>العميل كعميل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  loginAsSubscriber('ahmed_horizon', 'horizon123');
                  onClose();
                }}
                className={`p-3 rounded-xl border text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center gap-1 shadow-xs ${
                  isMerchant
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'border-emerald-300 bg-white hover:bg-emerald-600 hover:text-white text-slate-800'
                }`}
              >
                <Store className="w-4 h-4" />
                <span>النشاط كنشاط (نشاطه فقط)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  loginAsAdmin('admin');
                  onClose();
                }}
                className={`p-3 rounded-xl border text-xs font-black transition-all cursor-pointer flex flex-col items-center justify-center gap-1 shadow-xs ${
                  isAdmin
                    ? 'bg-slate-900 text-amber-400 border-amber-500'
                    : 'border-amber-300 bg-white hover:bg-amber-500 hover:text-slate-950 text-slate-800'
                }`}
              >
                <Crown className="w-4 h-4" />
                <span>الأدمن كأدمن</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md shadow-emerald-600/20 cursor-pointer"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

