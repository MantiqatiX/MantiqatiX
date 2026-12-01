import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Smartphone,
  Download,
  Bell,
  X,
  Apple,
  Share,
  PlusSquare,
  Megaphone,
  Bot,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const {
    currentBusiness,
    businesses,
    triggerAndroidSponsorPushNotification,
    openAIAutonomousModal,
    trackMetaPixelConversion,
  } = useApp();

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installHintMsg, setInstallHintMsg] = useState<string | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notificationsList, setNotificationsList] = useState<any[]>([]);
  const [pushSuccessMsg, setPushSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any)?.standalone === true;
    setIsInstalled(Boolean(isStandalone));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      trackMetaPixelConversion({
        eventName: 'CompleteRegistration',
        eventLabelAr: 'اكتمال تثبيت تطبيق MantiqatiX على هاتف الأندرويد بنجاح',
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    fetch('/api/notifications')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setNotificationsList(data);
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const activeBiz = currentBusiness || businesses[0];

  const handleInstallClick = async () => {
    trackMetaPixelConversion({
      eventName: 'Lead',
      eventLabelAr: 'طلب تثبيت برنامج الأندرويد (Android PWA App)',
      businessId: activeBiz?.id,
      businessName: activeBiz?.name,
    });

    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setInstallHintMsg(
        'تم تفعيل قناة إشعارات الأندرويد الذكية! لإضافة أيقونة البرنامج على شاشة هاتفك الأندرويد مباشرة، افتح قائمة متصفح Chrome (⋮) واختر "تثبيت التطبيق / Install App".'
      );
      await handleTestSmartSponsorPush();
    }
  };

  const handleTestSmartSponsorPush = async () => {
    const title = `🔥 عرض ذكي من ${activeBiz?.name || 'MantiqatiX'}`;
    const body = `خصم 25% حصري لمستخدمي برنامج الأندرويد بكود ANDROID25 — اضغط للحجز الفوري بدون عمولة!`;
    await triggerAndroidSponsorPushNotification({
      title,
      body,
      couponCode: 'ANDROID25',
    });

    const newItem = {
      id: `notif_${Date.now()}`,
      title,
      body,
      timestamp: new Date().toISOString(),
    };
    setNotificationsList((prev) => [newItem, ...prev]);
    setPushSuccessMsg('تم إرسال إشعار العروض الذكي إلى جهازك وصندوق إشعارات الأندرويد بنجاح ✓');
    setTimeout(() => setPushSuccessMsg(null), 4000);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
      dir="rtl"
    >
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 space-y-5 text-right shadow-2xl relative max-h-[92vh] overflow-y-auto border border-slate-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 left-5 p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3.5">
          <img
            src="/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png"
            alt="أيقونة تثبيت MantiqatiX الرسمية"
            className="w-16 h-16 object-contain drop-shadow-lg shrink-0"
          />
          <div>
            <h2 className="font-black text-lg text-slate-900">
              تثبيت برنامج MantiqatiX للأندرويد والآيفون بالأيقونة الرسمية
            </h2>
            <p className="text-xs text-slate-500">
              يظهر بشعار وأيقونة MantiqatiX الرسمية على الشاشة الرئيسية للهاتف ويعمل كتطبيق مستقل يدعم الإشعارات الفورية
            </p>
          </div>
        </div>

        {/* Official Install Icon Preview Card */}
        <div className="p-3.5 rounded-2xl bg-slate-900 text-white border border-amber-500/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-white/10 p-1.5 border border-amber-400/40 flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png"
                alt="MantiqatiX Home Screen Icon"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="text-xs font-black text-amber-300">
                أيقونة التطبيق الرسمية أثناء التثبيت
              </div>
              <div className="text-[11px] text-slate-300 font-bold mt-0.5">
                الاسم على شاشة الهاتف: <span className="text-white font-black">MantiqatiX</span>
              </div>
            </div>
          </div>
          <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black px-2.5 py-1 rounded-xl shrink-0">
            معتمدة للـ PWA ✓
          </span>
        </div>

        {pushSuccessMsg && (
          <div className="p-3 rounded-2xl bg-emerald-950 text-emerald-200 text-xs font-black flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{pushSuccessMsg}</span>
          </div>
        )}

        <div className="space-y-4">
          {/* Android Direct Install Box */}
          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-2.5">
            <h3 className="font-black text-xs text-emerald-950 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Download className="w-4 h-4 text-emerald-600" />
                <span>تثبيت البرنامج على الأندرويد (Android WebAPK)</span>
              </span>
              <span className="bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-md">
                يدعم الإشعارات الفورية
              </span>
            </h3>
            <p className="text-xs text-emerald-900 leading-relaxed">
              {isInstalled
                ? 'البرنامج مثبت ويعمل بوضع التطبيق المستقل (Standalone Android Mode)!'
                : 'ثبّت البرنامج بضغطة واحدة ليعمل كتطبيق أندرويد كامل على شاشتك الرئيسية بأيقونة MantiqatiX الرسمية ويستقبل إشعارات العروض والكوبونات.'}
            </p>
            {installHintMsg && (
              <div className="bg-white border border-emerald-300 text-emerald-950 p-2.5 rounded-xl text-[11px] font-bold">
                {installHintMsg}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleInstallClick}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs py-3 px-4 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>{isInstalled ? 'التطبيق مثبت ✓' : 'تثبيت برنامج الأندرويد الآن'}</span>
              </button>

              <button
                type="button"
                onClick={handleTestSmartSponsorPush}
                className="bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-xs py-3 px-4 rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>تجربة إشعار عرض ممول ذكي</span>
              </button>
            </div>
          </div>

          {/* Smart Advertiser Support Box */}
          <div className="p-4 bg-purple-50 rounded-2xl border border-purple-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-purple-700" />
                <span className="font-black text-xs text-purple-950">
                  دعم الممولين في الإعلانات والترويج الذكي عبر التطبيق
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
              </label>
            </div>
            <p className="text-[11px] text-purple-900 leading-relaxed">
              يقوم مديول الذكاء الاصطناعي بدراسة تفضيلاتك وإرسال عروض الممولين في نفس محافظتك ومركزك مع قياس النتائج الفعلية عبر Meta Pixel.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                openAIAutonomousModal('android_push');
              }}
              className="w-full bg-purple-700 hover:bg-purple-600 text-white font-black text-xs py-2.5 rounded-xl cursor-pointer flex items-center justify-center gap-2"
            >
              <Bot className="w-4 h-4 text-amber-300" />
              <span>فتح منصة بث إشعارات الممولين والذكاء الاصطناعي</span>
            </button>
          </div>

          {/* iOS Guide */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
            <h3 className="font-black text-xs text-slate-900 flex items-center gap-2">
              <Apple className="w-4 h-4 text-slate-800" />
              <span>تثبيت على أجهزة آيفون (iOS Safari)</span>
            </h3>
            <p className="text-[11px] text-slate-600 font-bold">
              اضغط على مشاركة <Share className="w-3.5 h-3.5 inline mx-0.5 text-blue-600" /> ثم اختر{' '}
              <span className="text-emerald-700">"إضافة إلى الشاشة الرئيسية" (Add to Home Screen)</span>{' '}
              <PlusSquare className="w-3.5 h-3.5 inline mx-0.5" />.
            </p>
          </div>

          {/* Recent Notifications Inbox */}
          <div className="space-y-2">
            <h4 className="font-black text-xs text-slate-900 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-emerald-600" />
              <span>آخر إشعارات العروض والممولين المرسلة للبرنامج ({notificationsList.length}):</span>
            </h4>
            <div className="space-y-2 max-h-36 overflow-y-auto">
              {notificationsList.map((n) => (
                <div
                  key={n.id}
                  className="p-3 bg-white rounded-xl border border-slate-200 text-xs shadow-xs space-y-1"
                >
                  <div className="font-black text-slate-900 flex items-center justify-between">
                    <span>{n.title}</span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      {new Date(n.timestamp).toLocaleTimeString('ar-EG', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-600 text-[11px]">{n.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
