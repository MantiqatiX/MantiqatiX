export interface DemoCustomerOrderHistoryEntry {
  status: string;
  reason: string | null;
  createdAt: string;
}

export interface DemoCustomerOrder {
  id: string;
  status: string;
  totalAmount: number;
  currency: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
  history: DemoCustomerOrderHistoryEntry[];
}

type UnknownRecord = Record<string, unknown>;

const asRecord = (value: unknown): UnknownRecord =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value as UnknownRecord
    : {};

const cleanText = (value: unknown, maxLength = 160): string =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, maxLength) : "";

const isValidDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

const getItemCount = (value: unknown): number => {
  if (!Array.isArray(value)) return 0;
  return value.reduce((total, raw) => {
    const item = asRecord(raw);
    const quantity = Number(item.quantity ?? item.qty ?? 1);
    return total + (Number.isInteger(quantity) && quantity > 0 && quantity <= 1000 ? quantity : 1);
  }, 0);
};

export function mapDemoCustomerOrders(
  orderRows: unknown,
  historyRows: unknown,
): DemoCustomerOrder[] {
  if (!Array.isArray(orderRows)) return [];

  const historyByOrder = new Map<string, DemoCustomerOrderHistoryEntry[]>();
  if (Array.isArray(historyRows)) {
    for (const raw of historyRows) {
      const row = asRecord(raw);
      const orderId = cleanText(row.order_id, 64);
      const status = cleanText(row.new_status, 48);
      if (!orderId || !status || !isValidDate(row.created_at)) continue;
      const entries = historyByOrder.get(orderId) || [];
      if (entries.length >= 20) continue;
      entries.push({
        status,
        reason: cleanText(row.reason, 240) || null,
        createdAt: row.created_at,
      });
      historyByOrder.set(orderId, entries);
    }
  }

  return orderRows.flatMap((raw) => {
    const row = asRecord(raw);
    const id = cleanText(row.id, 64);
    const status = cleanText(row.status, 48);
    const totalAmount = Number(row.total_amount);
    const currency = cleanText(row.currency, 12) || "EGP";
    if (
      !id ||
      !status ||
      !Number.isFinite(totalAmount) ||
      totalAmount < 0 ||
      !isValidDate(row.created_at) ||
      !isValidDate(row.updated_at)
    ) return [];

    return [{
      id,
      status,
      totalAmount,
      currency,
      itemCount: getItemCount(row.items_json),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      history: historyByOrder.get(id) || [],
    }];
  });
}
