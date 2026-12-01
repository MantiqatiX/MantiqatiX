/**
 * Merchant Toast & Sound Notification Engine
 * Manages live pop-up notifications for new orders, WhatsApp inquiries, and bookings
 * with Web Audio synthesizer chimes and sound toggle preferences.
 */

export type MerchantNotificationType =
  | 'new_order'
  | 'whatsapp_message'
  | 'new_booking'
  | 'system_alert';

export interface MerchantToastNotification {
  id: string;
  type: MerchantNotificationType;
  title: string;
  message: string;
  customerName?: string;
  customerPhone?: string;
  amountEgp?: number;
  itemsCount?: number;
  businessName?: string;
  orderId?: string;
  whatsappLink?: string;
  createdAt: string;
  autoCloseMs?: number;
  soundPlayed?: boolean;
}

export const NOTIFICATION_SOUND_STORAGE_KEY = 'mantiqatix_merchant_sound_alerts_enabled';

/**
 * Creates a normalized merchant notification object
 */
export function createMerchantNotification(
  input: Partial<MerchantToastNotification> & { type: MerchantNotificationType; title: string; message: string }
): MerchantToastNotification {
  const id = input.id || `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const autoCloseMs = input.autoCloseMs !== undefined ? input.autoCloseMs : 6500;
  const createdAt = input.createdAt || new Date().toISOString();

  let whatsappLink = input.whatsappLink;
  if (!whatsappLink && input.customerPhone) {
    whatsappLink = formatNotificationWhatsAppDirectReplyUrl(
      input.customerPhone,
      input.title,
      input.businessName
    );
  }

  return {
    id,
    type: input.type,
    title: input.title,
    message: input.message,
    customerName: input.customerName || 'عميل مباشر',
    customerPhone: input.customerPhone,
    amountEgp: input.amountEgp,
    itemsCount: input.itemsCount,
    businessName: input.businessName,
    orderId: input.orderId,
    whatsappLink,
    createdAt,
    autoCloseMs,
    soundPlayed: false,
  };
}

/**
 * Generates direct WhatsApp reply URL for a notification
 */
export function formatNotificationWhatsAppDirectReplyUrl(
  customerPhone: string,
  subject: string,
  businessName?: string
): string {
  const cleanPhone = customerPhone.replace(/[^0-9]/g, '');
  const formattedPhone = cleanPhone.startsWith('0') ? `20${cleanPhone.slice(1)}` : cleanPhone;
  const bName = businessName ? `نشاط ${businessName}` : 'منصة MantiqatiX';
  const text = `مرحباً بك، نتواصل معك بخصوص طلبك/استفسارك عبر ${bName} (${subject}). كيف نخدمك؟`;
  return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(text)}`;
}

/**
 * Formats a single-line summary of notification for display
 */
export function formatNotificationSummaryText(notif: MerchantToastNotification): string {
  if (notif.type === 'new_order') {
    const amountStr = notif.amountEgp ? ` بقيمة ${notif.amountEgp.toLocaleString('ar-EG')} ج.م` : '';
    const itemsStr = notif.itemsCount ? ` (${notif.itemsCount} أصناف)` : '';
    return `طلب شراء جديد من ${notif.customerName}${amountStr}${itemsStr}`;
  }

  if (notif.type === 'new_booking') {
    const amountStr = notif.amountEgp ? ` بقيمة ${notif.amountEgp.toLocaleString('ar-EG')} ج.م` : '';
    return `حجز موعد/خدمة جديد من ${notif.customerName}${amountStr}`;
  }

  if (notif.type === 'whatsapp_message') {
    return `استفسار جديد عبر واتساب من ${notif.customerName}`;
  }

  return notif.message;
}

/**
 * Limits active visible toasts to keep the screen uncluttered
 */
export function filterActiveNotifications(
  notifications: MerchantToastNotification[],
  maxItems = 4
): MerchantToastNotification[] {
  return [...notifications].slice(-maxItems);
}

/**
 * Gets the merchant sound preference from localStorage safely
 */
export function getStoredSoundPreference(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return true; // Enabled by default
  }
  try {
    const item = window.localStorage.getItem(NOTIFICATION_SOUND_STORAGE_KEY);
    return item === null ? true : item === 'true';
  } catch {
    return true;
  }
}

/**
 * Sets the merchant sound preference in localStorage safely
 */
export function setStoredSoundPreference(enabled: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(NOTIFICATION_SOUND_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

/**
 * Plays a pleasant, two-tone chime (D5 -> A5) via standard Web Audio API
 * No external MP3 files required; works reliably offline and in all modern browsers.
 */
export function playChimeSoundWebAudio(ctxParam?: AudioContext): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const AudioCtxClass =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxClass) return false;

    const ctx = ctxParam || new AudioCtxClass();

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    // Tone 1: 587.33 Hz (D5) - gentle attack
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);

    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.28, now + 0.04);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);

    // Tone 2: 880 Hz (A5) - bell confirmation
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);

    gain2.gain.setValueAtTime(0.001, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.32, now + 0.16);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.58);

    return true;
  } catch {
    return false;
  }
}
