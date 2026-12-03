import type { CartItem, CustomerOrderData } from '../types';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DemoOrderRequestPayload {
  businessId: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  notes: string;
  clientIdempotencyKey: string;
  items: Array<{
    catalogItemId: string;
    quantity: number;
    selectedOptionIds: string[];
  }>;
}

export interface DemoOrderRequestInput {
  businessId: string;
  branchId: string;
  customer: CustomerOrderData;
  cartItems: CartItem[];
  clientIdempotencyKey: string;
}

export interface DemoOrderRequestBuildResult {
  success: boolean;
  payload?: DemoOrderRequestPayload;
  error?: string;
}

export interface DemoOrderConfirmation {
  orderId: string;
  totalAmount: number;
  currency: string;
  isIdempotentReplay: boolean;
}

const cleanText = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : '';

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};

export function buildDemoOrderRequest(input: DemoOrderRequestInput): DemoOrderRequestBuildResult {
  const businessId = cleanText(input.businessId);
  const branchId = cleanText(input.branchId);
  const customerName = cleanText(input.customer.customerName);
  const customerPhone = cleanText(input.customer.customerPhone);
  const deliveryAddress = cleanText(input.customer.customerAddress).slice(0, 500);
  const notes = cleanText(input.customer.deliveryNotes).slice(0, 2000);
  const clientIdempotencyKey = cleanText(input.clientIdempotencyKey);

  if (!UUID_PATTERN.test(businessId) || !UUID_PATTERN.test(branchId)) {
    return { success: false, error: 'DEMO_ORDER_BUSINESS_OR_BRANCH_INVALID' };
  }
  if (!customerName || customerName.length > 200 || !customerPhone || customerPhone.length > 32) {
    return { success: false, error: 'DEMO_ORDER_CUSTOMER_DETAILS_INVALID' };
  }
  if (clientIdempotencyKey.length < 8 || clientIdempotencyKey.length > 200) {
    return { success: false, error: 'DEMO_ORDER_IDEMPOTENCY_KEY_INVALID' };
  }
  if (!Array.isArray(input.cartItems) || input.cartItems.length < 1 || input.cartItems.length > 100) {
    return { success: false, error: 'DEMO_ORDER_ITEMS_INVALID' };
  }
  if (
    input.customer.paymentMethod === 'paymob' ||
    (Number(input.customer.paymobFee || 0) > 0) ||
    Boolean(input.customer.paymobTransactionRef)
  ) {
    return { success: false, error: 'DEMO_ORDER_ONLINE_PAYMENT_DISABLED' };
  }

  const items = input.cartItems.map((line) => {
    const productId = cleanText(line?.product?.id);
    const productBusinessId = cleanText(line?.product?.businessId);
    const quantity = Number(line?.quantity);
    if (
      !UUID_PATTERN.test(productId) ||
      productBusinessId !== businessId ||
      line?.product?.isAvailable !== true ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 1000
    ) {
      return null;
    }
    return {
      catalogItemId: productId,
      quantity,
      selectedOptionIds: [] as string[],
    };
  });

  if (items.some((line) => line === null)) {
    return { success: false, error: 'DEMO_ORDER_ITEM_SCOPE_INVALID' };
  }

  return {
    success: true,
    payload: {
      businessId,
      branchId,
      customerName,
      customerPhone,
      deliveryAddress,
      notes,
      clientIdempotencyKey,
      items: items as DemoOrderRequestPayload['items'],
    },
  };
}

/** Read only the server-calculated result. Browser cart totals are never authoritative. */
export function parseDemoOrderConfirmation(payload: unknown): DemoOrderConfirmation | null {
  const root = asRecord(payload);
  if (root.ok !== true) return null;
  const order = asRecord(root.order);
  const orderId = cleanText(order.id);
  const totalAmount = Number(order.total_amount);
  const currency = cleanText(order.currency) || 'EGP';
  if (!UUID_PATTERN.test(orderId) || !Number.isFinite(totalAmount) || totalAmount < 0 || currency.length > 12) {
    return null;
  }
  return {
    orderId,
    totalAmount,
    currency,
    isIdempotentReplay: order.idempotent === true,
  };
}

/** Build a click-to-send WhatsApp link after the server has accepted the order. */
export function buildDemoOrderWhatsAppUrl(input: {
  ownerPhone: string;
  businessName: string;
  orderId: string;
  customer: CustomerOrderData;
  totalAmount: number;
  currency: string;
}): string {
  const phone = String(input.ownerPhone || '').replace(/\D/g, '');
  if (phone.length < 8 || phone.length > 15 || !UUID_PATTERN.test(input.orderId)) return '';
  if (!Number.isFinite(input.totalAmount) || input.totalAmount < 0) return '';
  const lines = [
    `طلب جديد مسجل على MantiqatiX DEMO`,
    `النشاط: ${cleanText(input.businessName)}`,
    `معرف الطلب: ${input.orderId}`,
    `اسم العميل: ${cleanText(input.customer.customerName)}`,
    `هاتف العميل: ${cleanText(input.customer.customerPhone)}`,
    cleanText(input.customer.customerAddress) ? `العنوان: ${cleanText(input.customer.customerAddress)}` : '',
    cleanText(input.customer.deliveryNotes) ? `ملاحظات: ${cleanText(input.customer.deliveryNotes)}` : '',
    `الإجمالي المعتمد من الخادم: ${input.totalAmount.toFixed(2)} ${cleanText(input.currency) || 'EGP'}`,
    'لم يتم تحصيل أي مبلغ إلكتروني.',
  ].filter(Boolean);
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
