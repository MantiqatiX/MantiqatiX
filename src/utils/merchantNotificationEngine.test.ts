import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createMerchantNotification,
  formatNotificationSummaryText,
  formatNotificationWhatsAppDirectReplyUrl,
  filterActiveNotifications,
  MerchantToastNotification,
} from './merchantNotificationEngine';

describe('Merchant Notification & Sound Alerts Engine Tests', () => {
  it('creates normalized merchant notifications with default values', () => {
    const notif = createMerchantNotification({
      type: 'new_order',
      title: 'طلب شراء جديد',
      message: 'قام أحمد محمود بطلب 3 أصناف',
      customerName: 'أحمد محمود',
      amountEgp: 450,
      itemsCount: 3,
    });

    assert.ok(notif.id.startsWith('notif_'));
    assert.equal(notif.type, 'new_order');
    assert.equal(notif.customerName, 'أحمد محمود');
    assert.equal(notif.amountEgp, 450);
    assert.equal(notif.autoCloseMs, 6500);
    assert.equal(notif.soundPlayed, false);
  });

  it('formats direct WhatsApp reply URL correctly for Egyptian mobile numbers', () => {
    const url = formatNotificationWhatsAppDirectReplyUrl('01012345678', 'طلب كريب نوتيلا', 'مطعم البرنس');
    assert.ok(url.includes('wa.me/201012345678'));
    assert.ok(decodeURIComponent(url).includes('مطعم البرنس'));
    assert.ok(decodeURIComponent(url).includes('طلب كريب نوتيلا'));
  });

  it('formats notification summary text for different notification types', () => {
    const orderNotif = createMerchantNotification({
      type: 'new_order',
      title: 'طلب جديد',
      message: 'طلب شراء معتمد',
      customerName: 'محمود السيد',
      amountEgp: 320,
      itemsCount: 2,
    });
    const orderSummary = formatNotificationSummaryText(orderNotif);
    assert.ok(orderSummary.includes('طلب شراء جديد'));
    assert.ok(orderSummary.includes('محمود السيد'));

    const msgNotif = createMerchantNotification({
      type: 'whatsapp_message',
      title: 'رسالة واتساب',
      message: 'هل يتوفر مقاس كبير؟',
      customerName: 'سارة إبراهيم',
    });
    const msgSummary = formatNotificationSummaryText(msgNotif);
    assert.ok(msgSummary.includes('استفسار جديد عبر واتساب'));
    assert.ok(msgSummary.includes('سارة إبراهيم'));

    const bookingNotif = createMerchantNotification({
      type: 'new_booking',
      title: 'حجز موعد كشف',
      message: 'كشف عيادة باطنة',
      customerName: 'د. خالد علي',
      amountEgp: 200,
    });
    const bookingSummary = formatNotificationSummaryText(bookingNotif);
    assert.ok(bookingSummary.includes('حجز موعد/خدمة جديد'));
  });

  it('limits active visible notifications to maximum specified threshold', () => {
    const dummyList: MerchantToastNotification[] = [
      createMerchantNotification({ id: '1', type: 'new_order', title: '1', message: '1' }),
      createMerchantNotification({ id: '2', type: 'new_order', title: '2', message: '2' }),
      createMerchantNotification({ id: '3', type: 'new_order', title: '3', message: '3' }),
      createMerchantNotification({ id: '4', type: 'new_order', title: '4', message: '4' }),
      createMerchantNotification({ id: '5', type: 'new_order', title: '5', message: '5' }),
    ];

    const filtered = filterActiveNotifications(dummyList, 3);
    assert.equal(filtered.length, 3);
    assert.equal(filtered[0].id, '3');
    assert.equal(filtered[1].id, '4');
    assert.equal(filtered[2].id, '5');
  });
});
