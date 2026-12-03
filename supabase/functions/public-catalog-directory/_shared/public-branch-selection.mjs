export function selectPublicBranch(branches, requestedBranchId = "") {
  const rows = Array.isArray(branches) ? branches : [];
  const requested = typeof requestedBranchId === "string" ? requestedBranchId.trim().slice(0, 128) : "";
  if (!requested) return rows[0] || null;
  return rows.find((branch) => branch && String(branch.id || "") === requested) || null;
}
