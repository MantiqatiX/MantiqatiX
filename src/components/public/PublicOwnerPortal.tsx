import React, { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Phone,
  MapPin,
  Clock,
  LoaderCircle,
  LogIn,
  LogOut,
  PackagePlus,
  Pencil,
  Power,
  Save,
  RefreshCw,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import {
  createOwnerCatalogItem,
  getOwnerPortalSession,
  isSupabaseOwnerPortalAvailable,
  loadOwnerCatalogWorkspaces,
  loadOwnerOrders,
  updateOwnerOrderStatus,
  loadOwnerCatalogWorkspaceForBranch,
  setOwnerCatalogItemStatus,
  updateOwnerCatalogItem,
  saveOwnerCatalogItemPrice,
  requestOwnerPortalOtp,
  saveOwnerBusinessProfile,
  signOutOwnerPortal,
  verifyOwnerPortalOtp,
  subscribeToOwnerPortalAuth,
  type OwnerCatalogWorkspace,
  type OwnerOrder,
  type OwnerOrderNextStatus,
} from '../../lib/catalogAdminClient';

interface PublicOwnerPortalProps {
  isOpen: boolean;
  onClose: () => void;
}

const friendlyError = (error: unknown): string => {
  const raw = error instanceof Error ? error.message : '';
  if (/Invalid login credentials|invalid_credentials/i.test(raw)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  if (/Email not confirmed/i.test(raw)) return 'البريد الإلكتروني لم يتم تأكيده بعد.';
  if (/SUPABASE_CLIENT_NOT_CONFIGURED/i.test(raw)) return 'خدمة تسجيل الدخول غير مهيأة حاليًا.';
  if (/CATALOG_READ_ONLY|CATALOG_ACCESS_RESTRICTED/i.test(raw)) return 'الحساب مسموح له بالاطلاع فقط على هذا النشاط.';
  if (/BUSINESS_MANAGEMENT_REQUIRED|CATALOG_BUSINESS_LIST_FORBIDDEN/i.test(raw)) return 'لا توجد صلاحية إدارة لهذا النشاط بالحساب الحالي.';
  if (/BRANCH_REQUIRED|BRANCH_SCOPE_FORBIDDEN/i.test(raw)) return 'لا يوجد فرع نشط متاح لهذا الحساب.';
  if (/ORDER_SCOPE_FORBIDDEN/i.test(raw)) return 'لا تملك صلاحية الاطلاع على طلبات هذا النشاط أو الفرع.';
  if (/ORDER_LIST_FAILED|ORDER_STATUS_UPDATE_FAILED|OWNER_ORDERS_REQUEST_FAILED/i.test(raw)) return 'تعذر تحميل الطلبات أو تحديث حالتها من الخادم. حاول مرة أخرى.';
  if (/BRANCH_NOT_AVAILABLE|BUSINESS_NOT_AVAILABLE/i.test(raw)) return 'النشاط أو الفرع المحدد غير نشط أو لم يعد متاحًا.';
  if (/INVALID_ORDER_TRANSITION/i.test(raw)) return 'لا يمكن تنفيذ انتقال الحالة المطلوب من الحالة الحالية.';
  if (/ORDER_PAID_REQUIRES_REFUND_BEFORE_CANCELLATION/i.test(raw)) return 'الطلب مدفوع بالفعل؛ يجب معالجة رد المبلغ قبل إلغائه.';

  if (/SUBSCRIPTION_FROZEN|BUSINESS_INACTIVE/i.test(raw)) return 'التعديلات متوقفة بسبب حالة النشاط أو الاشتراك.';
  if (/CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED/i.test(raw)) return 'تعديل الأسعار متوقف حاليًا حتى اكتمال التحقق المالي.';
  if (/CATALOG_ITEM_SCOPE_FORBIDDEN/i.test(raw)) return 'هذا الصنف خارج نطاق الفرع المسموح لهذا الحساب.';
  if (/CATALOG_ITEM_CHANGED_REFRESH/i.test(raw)) return 'تم تعديل الصنف في جلسة أخرى. حدّث القائمة ثم أعد المحاولة.';
  if (/INVALID_CATALOG_IMAGE_URL/i.test(raw)) return 'رابط الصورة غير صالح. استخدم رابط HTTPS عام بدون بيانات دخول.';
  if (/INVALID_CATALOG_ITEM_DETAILS/i.test(raw)) return 'راجع أطوال القسم والوحدة والوصف وكود الصنف.';
  if (/INVALID_CATALOG_ITEM_NAME/i.test(raw)) return 'اسم الصنف يجب أن يكون بين حرفين و180 حرفًا.';
  if (/INVALID_CATALOG_ITEM_ID|CATALOG_ITEM_NOT_FOUND/i.test(raw)) return 'الصنف المطلوب لم يعد موجودًا في هذا الكتالوج.';
  if (/CATALOG_PROFILE_WRITE_FORBIDDEN/i.test(raw)) return 'تعديل بيانات النشاط الرئيسي غير مسموح لهذا الدور.';
  if (/CATALOG_ITEM_DETAILS/i.test(raw)) return 'راجع بيانات الصنف المدخلة ثم حاول مرة أخرى.';
  return raw || 'تعذر إكمال العملية. حاول مرة أخرى.';
};

export const PublicOwnerPortal: React.FC<PublicOwnerPortalProps> = ({ isOpen, onClose }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [booting, setBooting] = useState(true);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(false);
  const [workspaces, setWorkspaces] = useState<OwnerCatalogWorkspace[]>([]);
  const [ownerOrders, setOwnerOrders] = useState<OwnerOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [ordersRefreshKey, setOrdersRefreshKey] = useState(0);
  const [updatingOrderId, setUpdatingOrderId] = useState('');
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState('');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSwitchingBranch, setIsSwitchingBranch] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [name, setName] = useState('');
  const [type, setType] = useState<'PRODUCT' | 'SERVICE'>('PRODUCT');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [unit, setUnit] = useState('');

  const [editingItemId, setEditingItemId] = useState('');
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<'PRODUCT' | 'SERVICE'>('PRODUCT');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSku, setEditSku] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editImageSource, setEditImageSource] = useState('auto');
  const [editPrice, setEditPrice] = useState('');

  const [profileName, setProfileName] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileAddress, setProfileAddress] = useState('');
  const [profileGovernorate, setProfileGovernorate] = useState('');
  const [profileMarkaz, setProfileMarkaz] = useState('');
  const [profileVillage, setProfileVillage] = useState('');
  const [profileWorkingHours, setProfileWorkingHours] = useState('');
  const [profileLogoUrl, setProfileLogoUrl] = useState('');
  const [profileCoverUrl, setProfileCoverUrl] = useState('');
  const [profileFacebookUrl, setProfileFacebookUrl] = useState('');
  const [profileInstagramUrl, setProfileInstagramUrl] = useState('');
  const [profileTiktokUrl, setProfileTiktokUrl] = useState('');
  const [profileAdditionalPhones, setProfileAdditionalPhones] = useState('');
  const [profilePromotionalImages, setProfilePromotionalImages] = useState('');
  const [profileContactEnabled, setProfileContactEnabled] = useState(false);
  const [initialContactEnabled, setInitialContactEnabled] = useState(false);

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === selectedWorkspaceId) || workspaces[0] || null,
    [workspaces, selectedWorkspaceId],
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setBooting(true);
    setErrorMessage('');
    const unsubscribe = subscribeToOwnerPortalAuth((nextSession) => {
      if (active) setSession(nextSession);
    });

    void getOwnerPortalSession()
      .then((current) => {
        if (active) setSession(current);
      })
      .catch((error) => {
        if (active) setErrorMessage(friendlyError(error));
      })
      .finally(() => {
        if (active) setBooting(false);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !session) {
      setWorkspaces([]);
      setSelectedWorkspaceId('');
      setLoadingWorkspaces(false);
      return undefined;
    }
    let active = true;
    setLoadingWorkspaces(true);
    setErrorMessage('');
    void loadOwnerCatalogWorkspaces(session)
      .then((rows) => {
        if (!active) return;
        setWorkspaces(rows);
        setSelectedWorkspaceId((current) =>
          rows.some((row) => row.id === current) ? current : rows[0]?.id || '',
        );
      })
      .catch((error) => {
        if (active) {
          setWorkspaces([]);
          setErrorMessage(friendlyError(error));
        }
      })
      .finally(() => {
        if (active) setLoadingWorkspaces(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, session?.access_token, refreshKey]);

  useEffect(() => {
    if (!isOpen || !session || !selectedWorkspace || !selectedWorkspace.branchId) {
      setOwnerOrders([]);
      setOrdersError('');
      setLoadingOrders(false);
      return undefined;
    }

    let active = true;
    setLoadingOrders(true);
    setOrdersError('');
    void loadOwnerOrders(session, selectedWorkspace)
      .then((orders) => {
        if (active) setOwnerOrders(orders);
      })
      .catch((error) => {
        if (!active) return;
        setOwnerOrders([]);
        setOrdersError(friendlyError(error));
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, session?.access_token, selectedWorkspace?.id, selectedWorkspace?.branchId, ordersRefreshKey]);

  useEffect(() => {
    if (!selectedWorkspace) return;
    const profile = selectedWorkspace.profile || {};
    const selectedBranch = selectedWorkspace.branches.find((branch) => branch.id === selectedWorkspace.branchId)
      || selectedWorkspace.branches[0];
    setEditingItemId('');
    setProfileName(selectedWorkspace.businessName || '');
    setProfileBio(String(profile.bio || ''));
    setProfilePhone(String(selectedBranch?.phone || profile.phoneDisplay || profile.whatsappNumber || ''));
    setProfileAddress(String(selectedBranch?.address || ''));
    setProfileGovernorate(String(profile.governorate || ''));
    setProfileMarkaz(String(profile.markaz || ''));
    setProfileVillage(String(profile.village || ''));
    setProfileWorkingHours(String(profile.workingHours || ''));
    setProfileLogoUrl(String(profile.logoUrl || ''));
    setProfileCoverUrl(String(profile.coverUrl || ''));
    setProfileFacebookUrl(String(profile.facebookUrl || ''));
    setProfileInstagramUrl(String(profile.instagramUrl || ''));
    setProfileTiktokUrl(String(profile.tiktokUrl || ''));
    setProfileAdditionalPhones(Array.isArray(profile.additionalContactPhones) ? profile.additionalContactPhones.join('\n') : '');
    setProfilePromotionalImages(Array.isArray(profile.promotionalImages) ? profile.promotionalImages.join('\n') : '');
    const contactEnabled = profile.public_contact_enabled === true;
    setProfileContactEnabled(contactEnabled);
    setInitialContactEnabled(contactEnabled);
  }, [selectedWorkspace, refreshKey]);

  if (!isOpen) return null;

  const handleRequestOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsSendingOtp(true);
    try {
      await requestOwnerPortalOtp(email);
      setOtpRequested(true);
      setSuccessMessage('تم إرسال رمز التحقق إلى البريد الإلكتروني إذا كان الحساب مسجلًا ومفعلًا.');
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setIsVerifyingOtp(true);
    try {
      const nextSession = await verifyOwnerPortalOtp(email, otp);
      setSession(nextSession);
      setOtp('');
      setOtpRequested(false);
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSignOut = async () => {
    setErrorMessage('');
    try {
      await signOutOwnerPortal();
      setSession(null);
      setWorkspaces([]);
      setSelectedWorkspaceId('');
      setSuccessMessage('');
    } catch (error) {
      setErrorMessage(friendlyError(error));
    }
  };

  const refresh = () => {
    setErrorMessage('');
    setSuccessMessage('');
    setRefreshKey((value) => value + 1);
  };

  const handleBranchChange = async (nextBranchId: string) => {
    if (!session || !selectedWorkspace || selectedWorkspace.isBranchScoped ||
        !selectedWorkspace.branches.some((branch) => branch.id === nextBranchId)) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSwitchingBranch(true);
    try {
      const nextWorkspace = await loadOwnerCatalogWorkspaceForBranch(session, selectedWorkspace, nextBranchId);
      const previousWorkspaceId = selectedWorkspace.id;
      setWorkspaces((current) => current.map((workspace) =>
        workspace.id === previousWorkspaceId ? nextWorkspace : workspace,
      ));
      setSelectedWorkspaceId(nextWorkspace.id);
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsSwitchingBranch(false);
    }
  };

  const handleCreateItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!session || !selectedWorkspace) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      await createOwnerCatalogItem(session, selectedWorkspace, {
        name,
        type,
        category,
        description,
        sku,
        unit,
      });
      setName('');
      setCategory('');
      setDescription('');
      setSku('');
      setUnit('');
      setSuccessMessage('تم إرسال الصنف إلى قاعدة البيانات بنجاح.');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!session || !selectedWorkspace) return;
    setErrorMessage('');
    setSuccessMessage('');
    const additionalPhones = profileAdditionalPhones.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (profileContactEnabled && !profilePhone.trim() && additionalPhones.length === 0) {
      setErrorMessage('لإظهار بيانات التواصل، أدخل رقمًا أساسيًا أو رقمًا إضافيًا واحدًا على الأقل. أو ألغِ الموافقة لإبقاء بيانات التواصل مخفية.');
      return;
    }
    setIsSaving(true);
    try {
      await saveOwnerBusinessProfile(session, selectedWorkspace, {
        name: profileName,
        bio: profileBio,
        phone: profilePhone,
        address: profileAddress,
        governorate: profileGovernorate,
        markaz: profileMarkaz,
        village: profileVillage,
        workingHours: profileWorkingHours,
        logoUrl: profileLogoUrl,
        coverUrl: profileCoverUrl,
        facebookUrl: profileFacebookUrl,
        instagramUrl: profileInstagramUrl,
        tiktokUrl: profileTiktokUrl,
        additionalContactPhones: additionalPhones,
        promotionalImages: profilePromotionalImages.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
        ...(profileContactEnabled !== initialContactEnabled ? { publicContactEnabled: profileContactEnabled } : {}),
      });
      setInitialContactEnabled(profileContactEnabled);
      setSuccessMessage('تم حفظ بيانات النشاط في قاعدة البيانات.');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsSaving(false);
    }
  };

  const beginEditItem = (item: OwnerCatalogWorkspace['items'][number]) => {
    const catalogPublic = item.metadata?.catalog_public || {};
    setEditingItemId(item.id);
    setEditName(item.name_ar || item.name_en || '');
    setEditType(String(item.item_type).toUpperCase() === 'SERVICE' ? 'SERVICE' : 'PRODUCT');
    setEditCategory(String(catalogPublic.category || ''));
    setEditDescription(item.description || '');
    setEditSku(item.sku || '');
    setEditUnit(String(catalogPublic.unit || ''));
    setEditImageUrl(String(catalogPublic.image_url || ''));
    setEditImageSource(String(catalogPublic.image_source || 'auto'));
    setEditPrice(typeof item.price === 'number' ? String(item.price) : '');
  };

  const handleUpdateItem = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!session || !selectedWorkspace || !editingItemId) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      await updateOwnerCatalogItem(session, selectedWorkspace, editingItemId, {
        name: editName,
        type: editType,
        category: editCategory,
        description: editDescription,
        sku: editSku,
        unit: editUnit,
        imageUrl: editImageUrl,
        imageSource: editImageSource,
      });
      setEditingItemId('');
      setSuccessMessage('تم تحديث بيانات الصنف مع الحفاظ على إعدادات السعر والتوفر.');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveItemPrice = async (itemId: string) => {
    if (!session || !selectedWorkspace || !editingItemId) return;
    if (!selectedWorkspace.branchId) {
      setErrorMessage('اختر فرعًا نشطًا قبل تعديل السعر.');
      return;
    }
    const price = Number(editPrice);
    if (editPrice.trim() === '' || !Number.isFinite(price) || price < 0) {
      setErrorMessage('أدخل سعرًا صحيحًا أكبر من أو يساوي صفرًا.');
      return;
    }
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      await saveOwnerCatalogItemPrice(session, selectedWorkspace, itemId, {
        price,
      });
      setSuccessMessage('تم حفظ سعر الصنف لهذا الفرع دون تغيير إعدادات إظهار السعر.');
      setEditPrice(String(price));
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvailability = async (itemId: string, nextStatus: 'ACTIVE' | 'INACTIVE') => {
    if (!session || !selectedWorkspace) return;
    setErrorMessage('');
    setSuccessMessage('');
    setIsSaving(true);
    try {
      await setOwnerCatalogItemStatus(session, selectedWorkspace, itemId, nextStatus);
      setSuccessMessage(nextStatus === 'ACTIVE' ? 'تم تفعيل ظهور الصنف.' : 'تم إيقاف ظهور الصنف.');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setErrorMessage(friendlyError(error));
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, nextStatus: OwnerOrderNextStatus) => {
    if (!session || !selectedWorkspace || !orderId) return;
    setOrdersError('');
    setUpdatingOrderId(orderId);
    try {
      await updateOwnerOrderStatus(session, selectedWorkspace, orderId, nextStatus);
      setOrdersRefreshKey((value) => value + 1);
    } catch (error) {
      setOrdersError(friendlyError(error));
    } finally {
      setUpdatingOrderId('');
    }
  };

  const canUpdateOwnerOrders = (() => {
    if (!selectedWorkspace) return false;
    const role = selectedWorkspace.role.toUpperCase();
    const updateRoles = new Set([
      'OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'CASHIER', 'DRIVER',
      'BUSINESS_OWNER', 'SERVICE_PROVIDER', 'EMPLOYEE', 'BRANCH_MANAGER',
    ]);
    const permissions = selectedWorkspace.permissions || {};
    const modules = permissions.modules && typeof permissions.modules === 'object'
      ? permissions.modules as Record<string, unknown>
      : {};
    const orderModule = modules.ORDERS;
    const orderSettings = orderModule && typeof orderModule === 'object' && !Array.isArray(orderModule)
      ? orderModule as Record<string, unknown>
      : {};
    const orderModuleAllowsWrite = Array.isArray(orderModule)
      ? orderModule.some((action) => ['update', 'write', 'manage'].includes(String(action).toLowerCase()))
      : orderModule && typeof orderModule === 'object'
        ? (
          ('update' in orderSettings || 'write' in orderSettings || 'manage' in orderSettings) &&
          orderSettings.update !== false &&
          orderSettings.write !== false &&
          orderSettings.manage !== false
        )
        : orderModule !== false;
    return updateRoles.has(role) &&
      permissions.account_restricted !== true &&
      permissions.orders_update !== false &&
      permissions.orders_read_only !== true &&
      permissions.orders !== false &&
      permissions.order_management !== false &&
      orderModuleAllowsWrite;
  })();

  const nextOrderStatuses: Record<string, Array<{ status: OwnerOrderNextStatus; label: string }>> = {
    PENDING: [
      { status: 'CONFIRMED', label: 'قبول الطلب' },
      { status: 'CANCELLED', label: 'إلغاء' },
    ],
    CREATED: [
      { status: 'CONFIRMED', label: 'قبول الطلب' },
      { status: 'CANCELLED', label: 'إلغاء' },
    ],
    CONFIRMED: [
      { status: 'PREPARING', label: 'بدء التجهيز' },
      { status: 'CANCELLED', label: 'إلغاء' },
    ],
    PREPARING: [
      { status: 'OUT_FOR_DELIVERY', label: 'خرج للتوصيل' },
      { status: 'CANCELLED', label: 'إلغاء' },
    ],
    OUT_FOR_DELIVERY: [
      { status: 'DELIVERED', label: 'تأكيد التسليم' },
    ],
  };

  const activeCount = selectedWorkspace?.items.filter((item) => item.status === 'ACTIVE').length || 0;
  const visibleCount = selectedWorkspace?.items.filter((item) => item.metadata?.catalog_public?.is_available === true).length || 0;
  const canEditBusinessProfile = Boolean(selectedWorkspace && selectedWorkspace.branchId &&
    !selectedWorkspace.isBranchScoped &&
    ['OWNER', 'BUSINESS_OWNER', 'ADMIN'].includes(selectedWorkspace.role.toUpperCase()));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6" dir="rtl">
      <section role="dialog" aria-modal="true" aria-labelledby="owner-portal-title" className="my-auto flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white"><Store className="h-5 w-5" /></div>
            <div className="min-w-0">
              <h2 id="owner-portal-title" className="text-base font-black text-slate-900 sm:text-lg">بوابة إدارة الأنشطة</h2>
              <p className="mt-0.5 text-[11px] font-bold text-slate-500">دخول موثق · كتالوج النشاط المرتبط بالحساب فقط</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"><X className="h-4 w-4" /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {errorMessage ? (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{errorMessage}</span>
            </div>
          ) : null}
          {successMessage ? (
            <div role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold leading-6 text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> <span>{successMessage}</span>
            </div>
          ) : null}

          {booting ? (
            <div className="flex min-h-60 items-center justify-center gap-3 text-sm font-bold text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin text-emerald-700" /> التحقق من جلسة الدخول...</div>
          ) : null}

          {!booting && !session ? (
            <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-6 w-6" /></div>
                <div>
                  <h3 className="text-base font-black text-slate-900">تسجيل دخول صاحب النشاط</h3>
                  <p className="mt-1 text-xs text-slate-500">استخدم حسابك المعتمد على المنصة</p>
                </div>
              </div>
              {!isSupabaseOwnerPortalAvailable() ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">خدمة تسجيل الدخول غير مهيأة على هذا الموقع.</p>
              ) : (
                !otpRequested ? (
                  <form onSubmit={handleRequestOtp} className="space-y-3">
                    <label className="block text-xs font-black text-slate-700">
                      البريد الإلكتروني
                      <input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10" placeholder="name@example.com" />
                    </label>
                    <button type="submit" disabled={isSendingOtp || !email.trim()} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-black text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
                      {isSendingOtp ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} إرسال رمز التحقق
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-3">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-6 text-emerald-900">
                      أدخل رمز التحقق المكون من 6 أرقام المرسل إلى <b dir="ltr">{email.trim().toLowerCase()}</b>.
                    </div>
                    <label className="block text-xs font-black text-slate-700">
                      رمز التحقق
                      <input type="text" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} className="mt-1.5 h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-center text-xl font-black tracking-[0.4em] text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10" placeholder="••••••" />
                    </label>
                    <button type="submit" disabled={isVerifyingOtp || otp.length !== 6} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-sm font-black text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">
                      {isVerifyingOtp ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} تأكيد الرمز والدخول
                    </button>
                    <button type="button" onClick={() => { setOtpRequested(false); setOtp(''); setSuccessMessage(''); }} className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800">تغيير البريد الإلكتروني</button>
                  </form>
                )
              )}
              <p className="mt-4 text-[11px] leading-6 text-slate-500">هذه البوابة تستخدم رمز تحقق بالبريد للحسابات الموجودة فقط. لا يتم إنشاء حساب جديد أو منح صلاحيات من داخل هذه النافذة.</p>
            </div>
          ) : null}

          {!booting && session ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-black text-emerald-700">جلسة موثقة عبر Supabase Auth</p>
                  <p className="mt-1 truncate text-sm font-black text-slate-900">{session.user.email || 'حساب موثق'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={refresh} disabled={loadingWorkspaces || isSaving} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> تحديث</button>
                  <button type="button" onClick={() => void handleSignOut()} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"><LogOut className="h-3.5 w-3.5" /> خروج</button>
                </div>
              </div>

              {loadingWorkspaces ? (
                <div className="flex min-h-40 items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin text-emerald-700" /> تحميل العضويات والكتالوجات من قاعدة البيانات...</div>
              ) : null}

              {!loadingWorkspaces && workspaces.length === 0 ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                  <h3 className="text-sm font-black text-amber-950">لا توجد عضوية نشطة لإدارة كتالوج</h3>
                  <p className="mt-2 text-xs leading-6 text-amber-900">تم التحقق من حسابك، لكن لم يتم العثور على نشاط مرتبط بصلاحية كتالوج نشطة. راجع إدارة المنصة لاعتماد العضوية أو ربط النشاط بالحساب.</p>
                </div>
              ) : null}

              {!loadingWorkspaces && workspaces.length > 0 && selectedWorkspace ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-[11px] font-bold text-slate-500">النشاط المحدد</p><p className="mt-1 truncate text-base font-black text-slate-900">{selectedWorkspace.businessName}</p><p className="mt-1 text-[10px] font-bold text-slate-500">{selectedWorkspace.role}</p></div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-[11px] font-bold text-slate-500">إجمالي الأصناف</p><p className="mt-1 text-2xl font-black text-slate-900">{selectedWorkspace.items.length}</p><p className="mt-1 text-[10px] font-bold text-slate-500">نشط: {activeCount} · متاح للعرض: {visibleCount}</p></div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-[11px] font-bold text-slate-500">حالة النشر</p><p className="mt-1 text-sm font-black text-slate-900">{selectedWorkspace.profile.publicEnabled ? 'الكتالوج مفعّل للنشر' : 'الكتالوج غير منشور'}</p><p className="mt-1 text-[10px] font-bold text-slate-500">{selectedWorkspace.businessStatus}</p></div>
                  </div>

                  {workspaces.length > 1 ? (
                    <label className="block rounded-2xl border border-slate-200 bg-white p-4 text-xs font-black text-slate-700">
                      اختر النشاط الذي تديره
                      <select value={selectedWorkspace.id} onChange={(event) => setSelectedWorkspaceId(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600">
                        {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.businessName}{workspace.branches.length ? ' · ' + workspace.branches.find((branch) => branch.id === workspace.branchId)?.name : ''}</option>)}
                      </select>
                    </label>
                  ) : null}

                  {!selectedWorkspace.isBranchScoped && selectedWorkspace.branches.length > 1 ? (
                    <label className="block rounded-2xl border border-slate-200 bg-white p-4 text-xs font-black text-slate-700">
                      اختر الفرع لإدارة كتالوجه
                      <select
                        value={selectedWorkspace.branchId}
                        disabled={isSwitchingBranch || isSaving}
                        onChange={(event) => void handleBranchChange(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900 outline-none focus:border-emerald-600 disabled:opacity-60"
                      >
                        {selectedWorkspace.branches.map((branch) => (
                          <option key={branch.id} value={branch.id}>{branch.name}{branch.code ? ' · ' + branch.code : ''}</option>
                        ))}
                      </select>
                      {isSwitchingBranch ? <span className="mt-2 block text-[10px] font-semibold text-emerald-700">جارٍ تحميل كتالوج الفرع المحدد...</span> : null}
                    </label>
                  ) : null}

                  <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <ClipboardList className="h-5 w-5 text-indigo-700" />
                        <div>
                          <h3 className="text-sm font-black text-slate-900">طلبات هذا الفرع</h3>
                          <p className="mt-0.5 text-[11px] text-slate-500">آخر 50 طلبًا · قراءة خادمية مقيدة بالنشاط والفرع المحددين</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOrdersRefreshKey((value) => value + 1)}
                        disabled={loadingOrders || !selectedWorkspace.branchId}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loadingOrders ? 'animate-spin' : ''}`} />
                        تحديث الطلبات
                      </button>
                    </div>

                    {ordersError ? (
                      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold leading-6 text-rose-800">
                        {ordersError}
                      </div>
                    ) : null}

                    {loadingOrders ? (
                      <div className="flex min-h-24 items-center justify-center gap-2 text-xs font-bold text-slate-500">
                        <LoaderCircle className="h-4 w-4 animate-spin text-indigo-700" /> جارٍ تحميل الطلبات والتحقق من نطاق النشاط والفرع...
                      </div>
                    ) : null}

                    {!loadingOrders && !ordersError && ownerOrders.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                        <ClipboardList className="mx-auto h-7 w-7 text-slate-300" />
                        <p className="mt-2 text-xs font-black text-slate-700">لا توجد طلبات مسجلة لهذا الفرع حتى الآن</p>
                        <p className="mt-1 text-[10px] leading-5 text-slate-500">الطلبات التي تظهر هنا هي الطلبات المحفوظة فعليًا في قاعدة البيانات، وليست رسائل واتساب اليدوية.</p>
                      </div>
                    ) : null}

                    {!loadingOrders && ownerOrders.length > 0 ? (
                      <div className="space-y-3">
                        {ownerOrders.map((order) => {
                          const statusLabel: Record<string, string> = {
                            PENDING: 'جديد',
                            CREATED: 'جديد',
                            CONFIRMED: 'مؤكد',
                            PREPARING: 'قيد التجهيز',
                            OUT_FOR_DELIVERY: 'خرج للتوصيل',
                            DELIVERED: 'تم التسليم',
                            CANCELLED: 'ملغي',
                          };
                          const date = new Date(order.createdAt);
                          const dateLabel = Number.isNaN(date.getTime())
                            ? order.createdAt
                            : date.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
                          const statusClass = order.status === 'DELIVERED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.status === 'CANCELLED'
                            ? 'bg-rose-100 text-rose-800'
                            : order.status === 'PENDING' || order.status === 'CREATED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-indigo-100 text-indigo-800';

                          return (
                            <article key={order.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <p className="font-mono text-[11px] font-black text-slate-700">#{order.id.slice(0, 8)}</p>
                                  <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500"><Clock className="h-3 w-3" />{dateLabel}</p>
                                </div>
                                <span className={`rounded-full px-3 py-1 text-[10px] font-black ${statusClass}`}>
                                  {statusLabel[order.status] || order.status}
                                </span>
                              </div>

                              <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3 sm:grid-cols-2">
                                <div>
                                  <p className="text-[10px] font-bold text-slate-500">العميل</p>
                                  <p className="mt-0.5 text-xs font-black text-slate-900">{order.customerName || 'عميل'}</p>
                                  {order.customerPhone ? (
                                    <a href={`tel:${order.customerPhone}`} dir="ltr" className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-indigo-700">
                                      <Phone className="h-3 w-3" /> {order.customerPhone}
                                    </a>
                                  ) : null}
                                </div>
                                <div>
                                  <p className="text-[10px] font-bold text-slate-500">عنوان التوصيل</p>
                                  <p className="mt-0.5 flex items-start gap-1 text-xs leading-5 text-slate-700">
                                    <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                                    {order.deliveryAddress || 'لم يحدد العميل عنوانًا'}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-3 border-t border-slate-200 pt-3">
                                <p className="text-[10px] font-black text-slate-600">الأصناف</p>
                                <div className="mt-2 space-y-1.5">
                                  {order.items.map((item, index) => (
                                    <div key={item.catalogItemId || index} className="flex flex-wrap justify-between gap-2 text-xs">
                                      <span className="font-semibold text-slate-700">{item.name} × {item.quantity}</span>
                                      <span className="font-bold text-slate-600">{item.lineSubtotal.toLocaleString('ar-EG')} {order.currency}</span>
                                    </div>
                                  ))}
                                </div>
                                {order.notes ? <p className="mt-2 rounded-lg bg-white p-2 text-[11px] leading-5 text-slate-600">ملاحظات العميل: {order.notes}</p> : null}
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                                <p className="text-[10px] font-bold text-slate-500">الإجمالي</p>
                                <p className="text-sm font-black text-slate-900">{order.totalAmount.toLocaleString('ar-EG')} {order.currency}</p>
                              </div>
                              {canUpdateOwnerOrders && nextOrderStatuses[order.status]?.length ? (
                                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                                  {nextOrderStatuses[order.status].map((action) => (
                                    <button
                                      key={action.status}
                                      type="button"
                                      disabled={Boolean(updatingOrderId)}
                                      onClick={() => void handleUpdateOrderStatus(order.id, action.status)}
                                      className={`rounded-lg px-3 py-2 text-[11px] font-black transition disabled:opacity-50 ${action.status === 'CANCELLED' ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-indigo-700 text-white hover:bg-indigo-800'}`}
                                    >
                                      {updatingOrderId === order.id ? 'جارٍ الحفظ...' : action.label}
                                    </button>
                                  ))}
                                </div>
                              ) : null}
                            </article>
                          );
                        })}
                      </div>
                    ) : null}
                    <p className="mt-3 text-[10px] leading-5 text-slate-400">كل تغيير حالة يُراجع في قاعدة البيانات وفق عضوية النشاط والفرع وتسلسل الحالات. إلغاء الطلب المدفوع يحتاج معالجة رد المبلغ أولاً.</p>
                  </section>

                  {canEditBusinessProfile ? (
                    <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-5 w-5 text-emerald-700" />
                          <div>
                            <h3 className="text-sm font-black text-slate-900">بيانات النشاط والنشر العام</h3>
                            <p className="mt-0.5 text-[11px] text-slate-500">تعديل الملف الرئيسي للنشاط والبيانات التي وافق صاحبها على نشرها</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black text-slate-600">
                          النشر العام: {selectedWorkspace.profile.publicEnabled ? 'مفعّل' : 'غير مفعّل'}
                        </span>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-xs font-bold text-slate-700">اسم النشاط
                          <input required maxLength={200} value={profileName} onChange={(event) => setProfileName(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">رقم التواصل الأساسي للفرع
                          <input maxLength={40} value={profilePhone} onChange={(event) => setProfilePhone(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700 sm:col-span-2">نبذة عن النشاط
                          <textarea rows={3} maxLength={3000} value={profileBio} onChange={(event) => setProfileBio(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-medium outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700 sm:col-span-2">العنوان
                          <input maxLength={500} value={profileAddress} onChange={(event) => setProfileAddress(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">المحافظة
                          <input maxLength={100} value={profileGovernorate} onChange={(event) => setProfileGovernorate(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">المركز
                          <input maxLength={100} value={profileMarkaz} onChange={(event) => setProfileMarkaz(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">القرية أو المنطقة
                          <input maxLength={100} value={profileVillage} onChange={(event) => setProfileVillage(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">ساعات العمل
                          <input maxLength={300} value={profileWorkingHours} onChange={(event) => setProfileWorkingHours(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">رابط الشعار (HTTPS)
                          <input type="url" maxLength={1500} value={profileLogoUrl} onChange={(event) => setProfileLogoUrl(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="https://..." />
                        </label>
                        <label className="text-xs font-bold text-slate-700">رابط صورة الغلاف (HTTPS)
                          <input type="url" maxLength={1500} value={profileCoverUrl} onChange={(event) => setProfileCoverUrl(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="https://..." />
                        </label>
                        <label className="text-xs font-bold text-slate-700">Facebook
                          <input type="url" maxLength={1000} value={profileFacebookUrl} onChange={(event) => setProfileFacebookUrl(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="https://facebook.com/..." />
                        </label>
                        <label className="text-xs font-bold text-slate-700">Instagram
                          <input type="url" maxLength={1000} value={profileInstagramUrl} onChange={(event) => setProfileInstagramUrl(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="https://instagram.com/..." />
                        </label>
                        <label className="text-xs font-bold text-slate-700 sm:col-span-2">TikTok
                          <input type="url" maxLength={1000} value={profileTiktokUrl} onChange={(event) => setProfileTiktokUrl(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="https://tiktok.com/..." />
                        </label>
                        <label className="text-xs font-bold text-slate-700 sm:col-span-2">أرقام تواصل إضافية (رقم في كل سطر)
                          <textarea rows={3} maxLength={1000} value={profileAdditionalPhones} onChange={(event) => setProfileAdditionalPhones(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-medium outline-none focus:border-emerald-600" placeholder="01000000000" />
                        </label>
                        <label className="text-xs font-bold text-slate-700 sm:col-span-2">صور ترويجية إضافية (رابط HTTPS في كل سطر، حتى 10 صور)
                          <textarea rows={3} maxLength={15000} value={profilePromotionalImages} onChange={(event) => setProfilePromotionalImages(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-medium outline-none focus:border-emerald-600" placeholder="https://example.com/image-1.jpg&#10;https://example.com/image-2.jpg" />
                        </label>
                      </div>

                      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-950">
                        <input type="checkbox" checked={profileContactEnabled} onChange={(event) => setProfileContactEnabled(event.target.checked)} className="mt-1 h-4 w-4 accent-emerald-700" />
                        <span>
                          <b className="block">أوافق على عرض بيانات التواصل العامة لهذا النشاط</b>
                          يشمل رقم الهاتف ووسيلة التواصل والعنوان. يتم تسجيل الموافقة أو إلغاؤها في سجل التدقيق، ولا تظهر للزوار قبل نجاح تسجيلها.
                          <span className="mt-1 block font-bold">{selectedWorkspace.profile.public_contact_consent_audit_verified ? 'الموافقة الحالية مسجلة ومراجعة.' : 'لا توجد موافقة عامة موثقة حاليًا.'}</span>
                        </span>
                      </label>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <p className="max-w-xl text-[10px] leading-5 text-slate-500">حالة النشر العام الحالية للكتالوج: {selectedWorkspace.profile.publicEnabled ? 'مفعّل' : 'غير مفعّل'} — لا يمكن تغييرها من هذه البوابة في الوقت الحالي.</p>
                        <button type="submit" disabled={isSaving || profileName.trim().length < 2} className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-50">{isSaving ? 'جارٍ الحفظ...' : 'حفظ بيانات النشاط'}</button>
                      </div>
                    </form>
                  ) : null}

                  {!canEditBusinessProfile && selectedWorkspace.isBranchScoped ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-6 text-slate-600">تعديل الملف الرئيسي للنشاط متاح للمالك أو مسؤول النشاط على مستوى النشاط، وليس لحساب الفرع أو الموظف.</div>
                  ) : null}

                  {selectedWorkspace.readiness === 'BRANCH_REQUIRED' ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-950">{selectedWorkspace.message || 'يلزم إعداد فرع نشط قبل إدارة الكتالوج.'}</div>
                  ) : null}

                  {selectedWorkspace.canManageCatalog && selectedWorkspace.branchId ? (
                    <form onSubmit={handleCreateItem} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                      <div className="mb-4 flex items-center gap-2"><PackagePlus className="h-5 w-5 text-emerald-700" /><div><h3 className="text-sm font-black text-slate-900">إضافة منتج أو خدمة</h3><p className="mt-0.5 text-[11px] text-slate-500">يتم الحفظ في كتالوج النشاط من خلال وظيفة الخادم المصرح بها</p></div></div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-xs font-bold text-slate-700">اسم الصنف
                          <input required minLength={2} maxLength={160} value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="اسم المنتج أو الخدمة" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">النوع
                          <select value={type} onChange={(event) => setType(event.target.value as 'PRODUCT' | 'SERVICE')} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600"><option value="PRODUCT">منتج</option><option value="SERVICE">خدمة</option></select>
                        </label>
                        <label className="text-xs font-bold text-slate-700">القسم
                          <input maxLength={100} value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="القسم" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">الوحدة
                          <input maxLength={40} value={unit} onChange={(event) => setUnit(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="قطعة، كيلو، خدمة..." />
                        </label>
                        <label className="text-xs font-bold text-slate-700 sm:col-span-2">وصف مختصر
                          <textarea rows={2} maxLength={1200} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 p-3 text-sm font-medium outline-none focus:border-emerald-600" placeholder="وصف المنتج أو الخدمة" />
                        </label>
                        <label className="text-xs font-bold text-slate-700">كود الصنف (اختياري)
                          <input maxLength={80} value={sku} onChange={(event) => setSku(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="SKU" />
                        </label>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-[10px] leading-5 text-slate-500">لن يتم إدخال سعر تلقائي أو نشر السعر. إضافة وتعديل الأسعار متوقفان في هذه المرحلة.</p>
                        <button type="submit" disabled={isSaving || !name.trim()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-black text-white hover:bg-emerald-800 disabled:opacity-50"><PackagePlus className="h-4 w-4" /> {isSaving ? 'جارٍ الحفظ...' : 'حفظ الصنف'}</button>
                      </div>
                    </form>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-6 text-slate-600">هذا الحساب لا يملك حاليًا صلاحية تعديل كتالوج هذا النشاط. تستطيع الاطلاع على البيانات المتاحة فقط.</div>
                  )}

                  <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                      <div><h3 className="text-sm font-black text-slate-900">أصناف الكتالوج</h3><p className="mt-1 text-[10px] text-slate-500">بيانات مباشرة من قاعدة البيانات</p></div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black text-slate-600">{selectedWorkspace.items.length} صنف</span>
                    </div>
                    {selectedWorkspace.items.length === 0 ? (
                      <div className="p-8 text-center text-xs font-semibold text-slate-500">لا توجد أصناف في هذا الكتالوج بعد.</div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {selectedWorkspace.items.map((item) => (
                          <article key={item.id} className="p-4">
                            {editingItemId === item.id ? (
                              <form onSubmit={handleUpdateItem} className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4 className="text-sm font-black text-slate-900">تعديل بيانات الصنف</h4>
                                  <span className="text-[10px] font-bold text-slate-500">السعر وإعدادات النشر محفوظة كما هي</span>
                                </div>
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <label className="text-xs font-bold text-slate-700">اسم الصنف
                                    <input required minLength={2} maxLength={180} value={editName} onChange={(event) => setEditName(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                                  </label>
                                  <label className="text-xs font-bold text-slate-700">النوع
                                    <select value={editType} onChange={(event) => setEditType(event.target.value as 'PRODUCT' | 'SERVICE')} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600">
                                      <option value="PRODUCT">منتج</option><option value="SERVICE">خدمة</option>
                                    </select>
                                  </label>
                                  <label className="text-xs font-bold text-slate-700">القسم
                                    <input maxLength={100} value={editCategory} onChange={(event) => setEditCategory(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                                  </label>
                                  <label className="text-xs font-bold text-slate-700">الوحدة
                                    <input maxLength={40} value={editUnit} onChange={(event) => setEditUnit(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                                  </label>
                                  <label className="text-xs font-bold text-slate-700 sm:col-span-2">الوصف
                                    <textarea rows={2} maxLength={1200} value={editDescription} onChange={(event) => setEditDescription(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm font-medium outline-none focus:border-emerald-600" />
                                  </label>
                                  <label className="text-xs font-bold text-slate-700">كود الصنف
                                    <input maxLength={80} value={editSku} onChange={(event) => setEditSku(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600" />
                                  </label>
                                  <label className="text-xs font-bold text-slate-700 sm:col-span-2">رابط الصورة (HTTPS)
                                    <input type="url" maxLength={1500} value={editImageUrl} onChange={(event) => { setEditImageUrl(event.target.value); setEditImageSource(event.target.value.trim() ? 'owner' : 'auto'); }} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="اتركه فارغًا لاستخدام الصورة الافتراضية" />
                                  </label>
                                  <div className="rounded-xl border border-emerald-200 bg-white p-3 sm:col-span-2">
                                    <h5 className="text-xs font-black text-slate-900">سعر الصنف لهذا الفرع</h5>
                                    <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_150px_auto]">
                                      <label className="text-xs font-bold text-slate-700">السعر
                                        <input type="number" min="0" step="0.01" max="999999999" value={editPrice} onChange={(event) => setEditPrice(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-emerald-600" placeholder="0.00" />
                                      </label>
                                      <div className="flex h-10 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-black text-slate-700">العملة الحالية: جنيه مصري (EGP)</div>
                                      <div className="flex items-end">
                                        <button type="button" onClick={() => void handleSaveItemPrice(editingItemId)} disabled={isSaving || editPrice.trim() === '' || !Number.isFinite(Number(editPrice)) || Number(editPrice) < 0} className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-black text-emerald-800 hover:bg-emerald-100 disabled:opacity-50">
                                          <Save className="h-3.5 w-3.5" /> حفظ السعر
                                        </button>
                                      </div>
                                    </div>
                                    <p className="mt-2 text-[10px] leading-5 text-slate-500">تعديل السعر يخص هذا الفرع فقط ولا يفعّل عرضه للجمهور. تظل صلاحية إظهار السعر كما هي.</p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-[10px] leading-5 text-slate-500">حفظ بيانات الصنف منفصل عن السعر؛ تغيير السعر لا يغيّر حالة التوفر أو صلاحية عرضه للجمهور.</p>
                                  <div className="flex items-center gap-2">
                                    <button type="button" onClick={() => setEditingItemId('')} disabled={isSaving} className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600">إلغاء</button>
                                    <button type="submit" disabled={isSaving || editName.trim().length < 2} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-black text-white disabled:opacity-50"><Save className="h-3.5 w-3.5" /> {isSaving ? 'جارٍ الحفظ...' : 'حفظ التعديل'}</button>
                                  </div>
                                </div>
                              </form>
                            ) : (
                              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="truncate text-sm font-black text-slate-900">{item.name_ar || item.name_en || 'صنف'}</h4>
                                    <span className={'rounded-full px-2 py-0.5 text-[10px] font-bold ' + (item.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>{item.status === 'ACTIVE' ? 'نشط' : item.status === 'INACTIVE' ? 'متوقف' : item.status}</span>
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">{item.item_type === 'SERVICE' ? 'خدمة' : 'منتج'}</span>
                                  </div>
                                  {item.description ? <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.description}</p> : null}
                                  {item.sku ? <p className="mt-1 text-[10px] text-slate-400">SKU: {item.sku}</p> : null}
                                </div>
                                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
                                  <span className="text-xs font-black text-slate-700">{item.price == null ? 'السعر غير محدد' : item.price.toLocaleString('ar-EG') + ' ' + item.currency}</span>
                                  {selectedWorkspace.canManageCatalog ? (
                                    <>
                                      <button type="button" disabled={isSaving} onClick={() => beginEditItem(item)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-black text-slate-700 disabled:opacity-50"><Pencil className="h-3.5 w-3.5" /> تعديل</button>
                                      <button type="button" disabled={isSaving} onClick={() => void handleAvailability(item.id, item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')} className={'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-black disabled:opacity-50 ' + (item.status === 'ACTIVE' ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100' : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100')}><Power className="h-3.5 w-3.5" /> {item.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل'}</button>
                                    </>
                                  ) : null}
                                </div>
                              </div>
                            )}
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3 text-[10px] font-semibold text-slate-500 sm:px-7">
          <span>كل عملية إدارة يعاد التحقق من صلاحيتها في Supabase.</span>
          <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-700" /> وصول محدود حسب العضوية</span>
        </footer>
      </section>
    </div>
  );
};
