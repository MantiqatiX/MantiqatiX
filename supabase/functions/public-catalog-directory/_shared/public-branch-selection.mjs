export function selectPublicBranch(branches, requestedBranchId = "") {
  const rows = Array.isArray(branches) ? branches : [];
  const activeRows = rows.filter((branch) => branch && String(branch.status || "").toUpperCase() === "ACTIVE");
  const requested = typeof requestedBranchId === "string" ? requestedBranchId.trim().slice(0, 128) : "";
  if (!requested) return activeRows[0] || null;
  return activeRows.find((branch) => String(branch.id || "") === requested) || null;
}
