type Row = Record<string, unknown>;

const asRecord = (value: unknown): Row =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value as Row
    : {};

/** Only published, available, explicitly priced synthetic DEMO items are shown
 * by this fixed-price purchase catalogue. Quote-only items use the main public
 * catalog API and are not exposed through this order-oriented endpoint.
 */
export function isPublicDemoPurchaseItem(
  item: unknown,
  scope: { tenantId: string; businessId: string; branchId: string },
): boolean {
  if (!scope.tenantId || !scope.businessId || !scope.branchId) return false;
  const row = asRecord(item);
  const metadata = asRecord(row.metadata);
  const publicMetadata = asRecord(metadata.catalog_public);
  return String(row.tenant_id || "") === scope.tenantId
    && String(row.business_id || "") === scope.businessId
    && String(row.branch_id || "") === scope.branchId
    && String(row.status || "").toUpperCase() === "ACTIVE"
    && metadata.environment === "DEMO"
    && metadata.synthetic_only === true
    && publicMetadata.is_available === true
    && publicMetadata.show_price === true;
}

export function findCurrentPublicDemoPrice(
  prices: unknown,
  catalogItemId: string,
  branchId: string,
  now: string,
): Row | null {
  if (!Array.isArray(prices) || !catalogItemId || !branchId) return null;
  const nowMs = new Date(now).getTime();
  if (!Number.isFinite(nowMs)) return null;
  const candidates = prices.filter((value) => {
    const row = asRecord(value);
    const effectiveFrom = new Date(String(row.effective_from || "")).getTime();
    const effectiveTo = row.effective_to == null || row.effective_to === ""
      ? null
      : new Date(String(row.effective_to)).getTime();
    return String(row.catalog_item_id || "") === catalogItemId
      && (row.branch_id == null || String(row.branch_id) === branchId)
      && String(row.status || "").toUpperCase() === "ACTIVE"
      && Number.isFinite(effectiveFrom)
      && effectiveFrom <= nowMs
      && (effectiveTo === null || (Number.isFinite(effectiveTo) && effectiveTo > nowMs));
  });
  candidates.sort((left, right) => {
    const leftRow = asRecord(left);
    const rightRow = asRecord(right);
    const branchPreference = Number(rightRow.branch_id === branchId) - Number(leftRow.branch_id === branchId);
    if (branchPreference !== 0) return branchPreference;
    const versionPreference = Number(rightRow.version || 0) - Number(leftRow.version || 0);
    if (versionPreference !== 0) return versionPreference;
    return new Date(String(rightRow.effective_from)).getTime() - new Date(String(leftRow.effective_from)).getTime();
  });
  return candidates.length ? asRecord(candidates[0]) : null;
}
