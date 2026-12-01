import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Database,
  RefreshCw,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  Layers,
  ShieldCheck,
  Server,
  Cloud,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Key,
  ShieldAlert,
  Info,
  Clock,
  ArrowRightLeft,
  Check,
} from 'lucide-react';

interface SupabaseStatusData {
  success: boolean;
  configured: boolean;
  projectRef: string;
  projectUrl: string;
  projectHost: string;
  hasServiceRoleKey: boolean;
  hasAnonKey: boolean;
  liveProbe: {
    success: boolean;
    message: string;
    latencyMs?: number;
  };
  availableTables: string[];
  migrationScriptPath: string;
  instructionAr: string;
}

interface TableSchemaMapping {
  table: string;
  description: string;
  primaryKey: string;
  foreignKey?: string;
  columnsCount?: number;
  defaultCommissionPolicy?: string;
  rls: {
    select: string;
    insert?: string;
    update?: string;
    delete?: string;
  };
}

export const AdminSupabaseBackupScreen: React.FC = () => {
  const { exportBackupJSON, importBackupJSON, downloadBackupFile } = useApp();

  // Supabase Live State
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatusData | null>(null);
  const [isCheckingSupabase, setIsCheckingSupabase] = useState(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);
  const [isPullingSupabase, setIsPullingSupabase] = useState(false);
  const [supabaseSyncMessage, setSupabaseSyncMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Schema Mapping State
  const [schemaMapping, setSchemaMapping] = useState<TableSchemaMapping[]>([]);
  const [isSchemaExpanded, setIsSchemaExpanded] = useState(true);
  const [selectedTableDetails, setSelectedTableDetails] = useState<TableSchemaMapping | null>(null);

  // Backup State
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [backupPasteText, setBackupPasteText] = useState('');
  const [isCopiedBackupJson, setIsCopiedBackupJson] = useState(false);
  const [copiedKeyInfo, setCopiedKeyInfo] = useState(false);

  const fetchSupabaseLiveStatus = async () => {
    setIsCheckingSupabase(true);
    setSupabaseSyncMessage(null);
    try {
      const res = await fetch('/api/supabase/status');
      const data = await res.json();
      setSupabaseStatus(data);
    } catch {
      setSupabaseStatus(null);
    } finally {
      setIsCheckingSupabase(false);
    }
  };

  const fetchSchemaMapping = async () => {
    try {
      const res = await fetch('/api/supabase/schema-mapping');
      const data = await res.json();
      if (data.success && Array.isArray(data.tablesMapping)) {
        setSchemaMapping(data.tablesMapping);
        if (data.tablesMapping.length > 0) {
          setSelectedTableDetails(data.tablesMapping[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching schema mapping:', err);
    }
  };

  useEffect(() => {
    fetchSupabaseLiveStatus();
    fetchSchemaMapping();
  }, []);

  const handleSyncToSupabase = async () => {
    setIsSyncingSupabase(true);
    setSupabaseSyncMessage(null);
    try {
      const res = await fetch('/api/supabase/sync', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSupabaseSyncMessage({
          type: 'success',
          text: data.message || 'تمت مزامنة الجداول بنجاح مع Supabase!',
        });
        fetchSupabaseLiveStatus();
      } else {
        setSupabaseSyncMessage({
          type: 'error',
          text: data.error || data.instructionAr || 'فشلت المزامنة مع Supabase.',
        });
      }
    } catch (err: any) {
      setSupabaseSyncMessage({
        type: 'error',
        text: 'حدث خطأ في الاتصال بالخادم: ' + (err?.message || ''),
      });
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  const handlePullFromSupabase = async () => {
    setIsPullingSupabase(true);
    setSupabaseSyncMessage(null);
    try {
      const res = await fetch('/api/supabase/pull', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSupabaseSyncMessage({
          type: 'success',
          text: data.message || 'تم سحب البيانات من Supabase بنجاح! جاري تحديث الصفحة...',
        });
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      } else {
        setSupabaseSyncMessage({
          type: 'error',
          text: data.error || data.instructionAr || 'فشل سحب البيانات من Supabase.',
        });
      }
    } catch (err: any) {
      setSupabaseSyncMessage({
        type: 'error',
        text: 'حدث خطأ في الاتصال بالخادم: ' + (err?.message || ''),
      });
    } finally {
      setIsPullingSupabase(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-supabase-backup-screen">
      {/* 1. Supabase Cloud Production Master Integration Card */}
      <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white border border-emerald-500/30 shadow-xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 text-xs font-black px-3 py-1 rounded-full border border-emerald-400/30">
              <Database className="w-3.5 h-3.5" />
              <span>قاعدة بيانات Supabase السحابية (Enterprise PostgreSQL Engine)</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <span>تكامل السحابة والربط المباشر مع Supabase</span>
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              تعتمد المنصة معمارية إنتاجية مزدوجة متينة: محرك خادم معزول فوري <code className="text-emerald-300 font-mono">(.data/production-live-db.json)</code> متزامن مع قاعدة بيانات Supabase السحابية الفعلية لمشروع <span className="font-bold text-amber-300">moyhiluyhjsujhwlyweuu</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={fetchSupabaseLiveStatus}
              disabled={isCheckingSupabase}
              className="bg-white/10 hover:bg-white/20 text-white font-bold text-xs px-4 py-2.5 rounded-xl border border-white/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingSupabase ? 'animate-spin' : ''}`} />
              <span>{isCheckingSupabase ? 'جارٍ الفحص...' : 'فحص الاتصال المباشر'}</span>
            </button>

            <button
              type="button"
              onClick={handleSyncToSupabase}
              disabled={isSyncingSupabase}
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Upload className={`w-3.5 h-3.5 ${isSyncingSupabase ? 'animate-bounce' : ''}`} />
              <span>{isSyncingSupabase ? 'جارٍ الرفع...' : 'رفع ومزامنة (Push)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePullFromSupabase}
              disabled={isPullingSupabase}
              className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Download className={`w-3.5 h-3.5 ${isPullingSupabase ? 'animate-bounce' : ''}`} />
              <span>{isPullingSupabase ? 'جارٍ السحب...' : 'سحب وتحديث (Pull)'}</span>
            </button>
          </div>
        </div>

        {/* Live Project Info & Status Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] text-slate-400 block font-bold">معرف المشروع (Project Ref)</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-black text-amber-300">
                {supabaseStatus?.projectRef || 'moyhiluyhjsujhwlyweuu'}
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] text-slate-400 block font-bold">رابط السحابة (Project URL)</span>
            <span className="font-mono text-xs font-bold text-slate-200 truncate block dir-ltr text-right">
              {supabaseStatus?.projectUrl || 'https://moyhiluyhjsujhwlyweuu.supabase.co'}
            </span>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] text-slate-400 block font-bold">حالة المفاتيح (Secrets / Keys)</span>
            <div className="flex items-center gap-2 text-xs font-bold">
              {supabaseStatus?.configured ? (
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>مفتاح الوصول نشط ومفعل</span>
                </span>
              ) : (
                <span className="text-amber-300 flex items-center gap-1">
                  <Key className="w-3.5 h-3.5" />
                  <span>بانتظار إضافة Key بالبيئة</span>
                </span>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <span className="text-[11px] text-slate-400 block font-bold">زمن الاستجابة (Latency)</span>
            <div className="flex items-center gap-2 text-xs font-mono font-bold">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {supabaseStatus?.liveProbe?.latencyMs
                  ? `${supabaseStatus.liveProbe.latencyMs} ms`
                  : 'جاهز للاختبار'}
              </span>
            </div>
          </div>
        </div>

        {/* Live Probe Banner */}
        {supabaseStatus?.liveProbe && (
          <div
            className={`p-4 rounded-2xl text-xs font-bold border flex items-start gap-3 ${
              supabaseStatus.liveProbe.success
                ? 'bg-emerald-950/70 text-emerald-200 border-emerald-500/40'
                : 'bg-amber-950/70 text-amber-200 border-amber-500/40'
            }`}
          >
            {supabaseStatus.liveProbe.success ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="font-black text-sm">
                {supabaseStatus.liveProbe.success
                  ? 'تم التحقق من الاتصال بقاعدة بيانات Supabase بنجاح'
                  : 'حالة الاتصال بمشروع Supabase'}
              </div>
              <p className="font-normal text-xs leading-relaxed opacity-90">
                {supabaseStatus.liveProbe.message}
              </p>
            </div>
          </div>
        )}

        {/* Supabase Sync Feedback Banner */}
        {supabaseSyncMessage && (
          <div
            className={`p-4 rounded-2xl text-xs font-bold border ${
              supabaseSyncMessage.type === 'success'
                ? 'bg-emerald-900/80 text-emerald-100 border-emerald-500/60'
                : 'bg-rose-900/80 text-rose-100 border-rose-500/60'
            }`}
          >
            {supabaseSyncMessage.text}
          </div>
        )}

        {/* Schema Mapping & RLS Policy Explorer */}
        <div className="space-y-4 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setIsSchemaExpanded(!isSchemaExpanded)}
              className="flex items-center gap-2 text-sm font-black text-white hover:text-emerald-300 transition-colors cursor-pointer"
            >
              <Layers className="w-4 h-4 text-emerald-400" />
              <span>مخطط الجداول وسياسات الأمان RLS المدمجة (11 جداول مهيأة)</span>
              {isSchemaExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            <a
              href="/api/supabase/schema"
              download="mantiqatix_master_production_schema.sql"
              className="text-amber-400 hover:text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تنزيل ملف SQL المعتمد</span>
            </a>
          </div>

          {isSchemaExpanded && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
              {/* Tables List */}
              <div className="lg:col-span-1 bg-black/30 rounded-2xl p-3 border border-white/10 space-y-1.5 max-h-80 overflow-y-auto">
                <span className="text-[11px] font-black text-slate-400 block px-2 mb-1">
                  الجداول المعتمدة بقاعدة البيانات:
                </span>
                {schemaMapping.map((item) => (
                  <button
                    key={item.table}
                    type="button"
                    onClick={() => setSelectedTableDetails(item)}
                    className={`w-full text-right px-3 py-2 rounded-xl transition-all flex items-center justify-between cursor-pointer ${
                      selectedTableDetails?.table === item.table
                        ? 'bg-emerald-500 text-slate-950 font-black shadow-xs'
                        : 'bg-white/5 hover:bg-white/10 text-slate-200 font-bold'
                    }`}
                  >
                    <span className="font-mono text-xs">{item.table}</span>
                    <ShieldCheck className="w-3.5 h-3.5 opacity-80" />
                  </button>
                ))}
              </div>

              {/* Selected Table Details & RLS */}
              <div className="lg:col-span-2 bg-black/40 rounded-2xl p-4 border border-white/10 space-y-3">
                {selectedTableDetails ? (
                  <>
                    <div className="flex items-center justify-between border-b border-white/10 pb-2">
                      <div className="space-y-0.5">
                        <span className="font-mono font-black text-base text-emerald-300">
                          {selectedTableDetails.table}
                        </span>
                        <p className="text-xs text-slate-300">
                          {selectedTableDetails.description}
                        </p>
                      </div>
                      <span className="bg-white/10 text-white font-mono text-[11px] px-2.5 py-1 rounded-lg">
                        PK: {selectedTableDetails.primaryKey}
                      </span>
                    </div>

                    {selectedTableDetails.foreignKey && (
                      <div className="text-[11px] text-amber-300 font-mono bg-amber-950/40 p-2 rounded-lg border border-amber-500/20">
                        العلاقة والربط الأجنبي: {selectedTableDetails.foreignKey}
                      </div>
                    )}

                    {selectedTableDetails.defaultCommissionPolicy && (
                      <div className="text-[11px] text-emerald-300 font-bold bg-emerald-950/40 p-2 rounded-lg border border-emerald-500/20">
                        قاعدة العمولة الافتراضية: {selectedTableDetails.defaultCommissionPolicy}
                      </div>
                    )}

                    <div className="space-y-2">
                      <span className="text-[11px] font-black text-slate-400 block">
                        سياسات حماية البيانات على مستوى الصفوف (Row Level Security - RLS):
                      </span>
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                        <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-slate-400 block text-[10px]">القراءة (SELECT)</span>
                          <span className="text-emerald-400 font-bold">
                            {selectedTableDetails.rls.select}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-slate-400 block text-[10px]">الإضافة (INSERT)</span>
                          <span className="text-amber-300 font-bold">
                            {selectedTableDetails.rls.insert || 'authenticated_only'}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-slate-400 block text-[10px]">التعديل (UPDATE)</span>
                          <span className="text-cyan-300 font-bold">
                            {selectedTableDetails.rls.update || 'owner_or_admin'}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-slate-400 block text-[10px]">الحذف (DELETE)</span>
                          <span className="text-rose-400 font-bold">
                            {selectedTableDetails.rls.delete || 'super_admin_only'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    حدد جدولاً من القائمة الجانبية لعرض تفاصيل الـ Schema وسياسات الـ RLS.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Backup & Restore Cards (Export / Import JSON) */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs space-y-6">
        <div>
          <h3 className="font-extrabold text-base sm:text-lg text-slate-900">
            النسخ الاحتياطي واستعادة قاعدة بيانات MantiqatiX
          </h3>
          <p className="text-xs text-slate-500">
            تصدير واستيراد شامل لكافة المشتركين، كلمات المرور المشفرة، الأنشطة، الكتالوجات (حتى 150 صنف)، والتصنيف الوظيفي مع ضمان سلامة البيانات.
          </p>
        </div>

        {backupFeedback && (
          <div
            className={`p-4 rounded-2xl text-xs font-bold ${
              backupFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                : 'bg-rose-50 text-rose-800 border border-rose-300'
            }`}
          >
            {backupFeedback.message}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-4">
            <h4 className="font-black text-sm text-amber-950 flex items-center gap-2">
              <Download className="w-4 h-4 text-amber-600" />
              <span>تصدير نسخة احتياطية كاملة (Export JSON)</span>
            </h4>
            <p className="text-xs text-amber-900 leading-relaxed">
              حفظ ملف JSON كامل على جهازك يشمل كافة بيانات الأنشطة، المشتركين، كلمات المرور، والعمولات بنقرة واحدة.
            </p>
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={downloadBackupFile}
                className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تنزيل ملف النسخة الاحتياطية (.json)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const text = exportBackupJSON();
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(text);
                    setIsCopiedBackupJson(true);
                    setTimeout(() => setIsCopiedBackupJson(false), 2000);
                  }
                }}
                className="bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs px-3 py-2.5 rounded-xl cursor-pointer"
              >
                {isCopiedBackupJson ? 'تم النسخ!' : 'نسخ نص JSON'}
              </button>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <h4 className="font-black text-sm text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-emerald-600" />
              <span>استعادة نسخة احتياطية (Import JSON)</span>
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              الصق نص النسخة الاحتياطية لاسترجاع كافة الأنشطة والمشتركين بدقة وبدون أي فقدان.
            </p>
            <textarea
              rows={3}
              value={backupPasteText}
              onChange={(e) => setBackupPasteText(e.target.value)}
              placeholder="الصق محتوى ملف JSON هنا..."
              className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-[11px] font-mono"
            />
            <button
              type="button"
              onClick={() => {
                if (!backupPasteText.trim()) {
                  setBackupFeedback({ type: 'error', message: 'يرجى لصق كود النسخة الاحتياطية أولاً.' });
                  return;
                }
                const res = importBackupJSON(backupPasteText);
                if (res.success && res.counts) {
                  setBackupFeedback({
                    type: 'success',
                    message: `تمت الاستعادة بنجاح! (${res.counts.businesses} نشاط، ${res.counts.products} منتج، ${res.counts.subscribers} مشترك).`,
                  });
                  setBackupPasteText('');
                } else {
                  setBackupFeedback({
                    type: 'error',
                    message: res.error || 'فشلت الاستعادة، الملف غير صالح.',
                  });
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-xs cursor-pointer"
            >
              تطبيق واستعادة البيانات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
