import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { MerchantToastNotification } from '../../utils/merchantNotificationEngine';
import {
  ShoppingBag,
  MessageCircle,
  CalendarCheck,
  Bell,
  X,
  Volume2,
  VolumeX,
  ExternalLink,
  Sparkles,
  Phone,
} from 'lucide-react';

export const MerchantToastContainer: React.FC = () => {
  const {
    merchantNotifications,
    dismissMerchantNotification,
    clearAllMerchantNotifications,
    isSoundAlertEnabled,
    toggleSoundAlert,
    playNotificationSound,
    simulateTestMerchantNotification,
    setCurrentView,
  } = useApp();

  // Keep track of active toasts
  const activeToasts = merchantNotifications.slice(-4);

  if (activeToasts.length === 0) return null;

  return (
    <div
      data-testid="merchant-toast-container"
      className="fixed top-4 left-4 z-[9999] max-w-sm sm:max-w-md w-full space-y-3 pointer-events-none"
      dir="rtl"
    >
      {/* Toast Bar Controls (Sound Alert Toggle & Clear All) */}
      <div className="flex items-center justify-between bg-slate-950/90 backdrop-blur-md text-white text-[11px] font-bold px-3 py-1.5 rounded-2xl border border-slate-800 shadow-xl pointer-events-auto">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-slate-200">تنبيهات المتجر الحية ({activeToasts.length})</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Sound Toggle Button */}
          <button
            type="button"
            data-testid="toast-toggle-sound-btn"
            onClick={toggleSoundAlert}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
              isSoundAlertEnabled
                ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/50'
                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/40'
            }`}
            title={isSoundAlertEnabled ? 'تعطيل التنبيه الصوتي' : 'تفعيل التنبيه الصوتي'}
          >
            {isSoundAlertEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[10px] font-black">صوت التنبيه: مفعّل</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-[10px] font-black">صوت التنبيه: صامت</span>
              </>
            )}
          </button>

          {/* Test Sound Bell */}
          <button
            type="button"
            onClick={playNotificationSound}
            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
            title="تجربة رنة التنبيه 🔔"
          >
            🔔
          </button>

          {/* Clear All */}
          <button
            type="button"
            onClick={clearAllMerchantNotifications}
            className="text-[10px] text-slate-400 hover:text-slate-200 underline cursor-pointer"
          >
            إغلاق الكل
          </button>
        </div>
      </div>

      {/* Individual Toast Cards */}
      <div className="space-y-2.5">
        {activeToasts.map((notif) => (
          <ToastCard
            key={notif.id}
            notif={notif}
            onDismiss={() => dismissMerchantNotification(notif.id)}
            onViewSales={() => setCurrentView('merchant_admin')}
          />
        ))}
      </div>
    </div>
  );
};

interface ToastCardProps {
  notif: MerchantToastNotification;
  onDismiss: () => void;
  onViewSales: () => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ notif, onDismiss, onViewSales }) => {
  const [remainingPercent, setRemainingPercent] = useState(100);

  useEffect(() => {
    const duration = notif.autoCloseMs || 6500;
    const interval = 50;
    const step = (interval / duration) * 100;

    const timer = setInterval(() => {
      setRemainingPercent((prev) => {
        if (prev <= step) {
          clearInterval(timer);
          return 0;
        }
        return prev - step;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [notif.autoCloseMs]);

  useEffect(() => {
    if (remainingPercent <= 0) {
      onDismiss();
    }
  }, [remainingPercent, onDismiss]);

  const getBadgeStyle = () => {
    switch (notif.type) {
      case 'new_order':
        return {
          bg: 'bg-gradient-to-r from-emerald-950/95 via-slate-900/95 to-slate-900/95',
          border: 'border-emerald-500/50 shadow-emerald-900/20',
          iconBg: 'bg-emerald-500 text-slate-950',
          icon: <ShoppingBag className="w-4 h-4" />,
          accentText: 'text-emerald-400',
          typeLabel: 'طلب شراء جديد',
        };
      case 'whatsapp_message':
        return {
          bg: 'bg-gradient-to-r from-teal-950/95 via-slate-900/95 to-slate-900/95',
          border: 'border-teal-500/50 shadow-teal-900/20',
          iconBg: 'bg-teal-500 text-slate-950',
          icon: <MessageCircle className="w-4 h-4" />,
          accentText: 'text-teal-400',
          typeLabel: 'رسالة واتساب',
        };
      case 'new_booking':
        return {
          bg: 'bg-gradient-to-r from-indigo-950/95 via-slate-900/95 to-slate-900/95',
          border: 'border-indigo-500/50 shadow-indigo-900/20',
          iconBg: 'bg-indigo-500 text-white',
          icon: <CalendarCheck className="w-4 h-4" />,
          accentText: 'text-indigo-400',
          typeLabel: 'حجز موعد/خدمة',
        };
      default:
        return {
          bg: 'bg-slate-900/95',
          border: 'border-amber-500/50 shadow-amber-900/20',
          iconBg: 'bg-amber-500 text-slate-950',
          icon: <Bell className="w-4 h-4" />,
          accentText: 'text-amber-400',
          typeLabel: 'تنبيه تشغيلي',
        };
    }
  };

  const style = getBadgeStyle();

  return (
    <div
      data-testid={`merchant-toast-${notif.id}`}
      className={`relative overflow-hidden rounded-2xl border ${style.border} ${style.bg} backdrop-blur-xl p-3.5 shadow-2xl text-white pointer-events-auto transform transition-all duration-300 animate-in slide-in-from-top-3`}
    >
      {/* Top Header */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black shrink-0 ${style.iconBg} shadow-md`}>
            {style.icon}
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-black text-xs text-white tracking-tight">{notif.title}</span>
              <span className={`text-[9px] font-black px-2 py-0.5 rounded-md bg-white/10 ${style.accentText}`}>
                {style.typeLabel}
              </span>
            </div>
            {notif.customerName && (
              <p className="text-[11px] text-slate-300 font-bold mt-0.5">
                العميل: <span className="text-white">{notif.customerName}</span>
                {notif.amountEgp !== undefined && notif.amountEgp > 0 && (
                  <span className="text-emerald-400 mr-1.5 font-black">
                    • {notif.amountEgp.toLocaleString('ar-EG')} ج.م
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
          title="إغلاق التنبيه"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Message Content */}
      <p className="text-xs text-slate-300 leading-relaxed font-medium mb-3">
        {notif.message}
      </p>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 pt-1 border-t border-white/10">
        {notif.whatsappLink && (
          <a
            href={notif.whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-1.5 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>رد عبر واتساب 💬</span>
          </a>
        )}

        {notif.customerPhone && !notif.whatsappLink && (
          <a
            href={`tel:${notif.customerPhone}`}
            className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-black text-xs py-1.5 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 text-blue-400" />
            <span>اتصال بالعميل</span>
          </a>
        )}

        <button
          type="button"
          onClick={() => {
            onDismiss();
            onViewSales();
          }}
          className="bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-xs py-1.5 px-3 rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <span>لوحة التحكم</span>
          <ExternalLink className="w-3 h-3 text-slate-400" />
        </button>
      </div>

      {/* Auto-Dismiss Progress Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-75 ease-linear"
          style={{ width: `${remainingPercent}%` }}
        />
      </div>
    </div>
  );
};
