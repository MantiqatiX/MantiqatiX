export function catalogMembershipMatchesBranch(membership, requestedBranchId) {
  const role = String(membership?.role || "").toUpperCase();
  const membershipBranchId = String(membership?.branch_id || "");
  if (["MANAGER", "BRANCH_MANAGER"].includes(role) && !membershipBranchId) return false;
  return !membershipBranchId || membershipBranchId === String(requestedBranchId || "");
}
