const text = (value) => value == null ? "" : String(value).trim();
const upper = (value) => text(value).toUpperCase();

const ORDER_READ_ROLES = new Set(["ADMIN", "OWNER", "BUSINESS_OWNER", "MANAGER", "STAFF", "CASHIER", "DELIVERY_PARTNER"]);
const PAYMENT_ROLES = new Set(["ADMIN", "OWNER", "BUSINESS_OWNER", "MANAGER", "CASHIER", "STAFF"]);

/** Resolve an ACTIVE membership against the resource being accessed. */
export function isMembershipInResourceScope(membership, scope = {}) {
  if (!membership || typeof membership !== "object") return false;
  if (upper(membership.status) !== "ACTIVE") return false;
  if (scope.userId != null && text(membership.user_id) !== text(scope.userId)) return false;
  if (scope.tenantId == null || text(membership.tenant_id) !== text(scope.tenantId)) return false;
  if (scope.businessId == null || !text(scope.businessId)) return false;

  const role = upper(membership.role);
  const memberBusiness = text(membership.business_id);
  const memberBranch = text(membership.branch_id);
  const tenantOwner = scope.allowTenantOwner === true && role === "OWNER" && !memberBusiness && !memberBranch;
  if (memberBusiness !== text(scope.businessId) && !tenantOwner) return false;

  const requestedBranch = text(scope.branchId);
  if (requestedBranch) return !memberBranch || memberBranch === requestedBranch;
  return !memberBranch;
}

function hasPermission(membership, permission) {
  const permissions = membership?.permissions;
  if (Array.isArray(permissions)) return permissions.includes(permission);
  if (permissions && typeof permissions === "object" && !Array.isArray(permissions)) {
    return permissions[permission] === true;
  }
  return false;
}

function hasScopedOperationalAccess(membership, order, userId, roles, permission) {
  if (!isMembershipInResourceScope(membership, {
    userId,
    tenantId: order.tenant_id,
    businessId: order.business_id,
    branchId: order.branch_id,
    allowTenantOwner: true,
  })) return false;
  return roles.has(upper(membership.role)) || Boolean(permission && hasPermission(membership, permission));
}

/** Platform access is never inferred from a role label or client-supplied flag. */
export function isTrustedPlatformAdmin(registryResult, registryError) {
  return !registryError && Array.isArray(registryResult);
}

const CATALOG_READ_ROLES = new Set([
  "OWNER", "BUSINESS_OWNER", "ADMIN", "MANAGER", "EMPLOYEE", "STAFF",
  "SERVICE_PROVIDER", "PROVIDER_OWNER", "PROVIDER_ADMIN", "BRANCH_MANAGER",
]);

/**
 * @param {{
 *   userId: string,
 *   business: Record<string, any>,
 *   branchId?: string | null,
 *   memberships?: Array<Record<string, any>>,
 *   isPlatformAdmin?: boolean
 * }} args
 */
export function canReadScopedCatalog({ userId, business, branchId = null, memberships = [], isPlatformAdmin = false }) {
  if (!business || !text(business.id) || !text(business.tenant_id)) return false;
  if (isPlatformAdmin === true) return true;
  return memberships.some((membership) =>
    CATALOG_READ_ROLES.has(upper(membership?.role)) &&
    isMembershipInResourceScope(membership, {
      userId,
      tenantId: business.tenant_id,
      businessId: business.id,
      branchId,
      allowTenantOwner: true,
    })
  );
}

const ORDER_CREATE_ROLES = new Set([
  "OWNER", "BUSINESS_OWNER", "ADMIN", "MANAGER", "EMPLOYEE", "STAFF",
  "CASHIER", "SERVICE_PROVIDER", "PROVIDER_OWNER", "PROVIDER_ADMIN", "BRANCH_MANAGER",
]);

/** Public customers may order from a published catalog; operational members must match its business and branch. */
/**
 * @param {{
 *   userId: string,
 *   business: Record<string, any>,
 *   branchId: string,
 *   memberships?: Array<Record<string, any>>
 * }} args
 */
export function canCreateCustomerOrder({ userId, business, branchId, memberships = [] }) {
  if (!text(userId) || !business || !text(business.id) || !text(business.tenant_id) || !text(branchId)) return false;
  return memberships.some((membership) => {
    if (upper(membership?.status) !== "ACTIVE" || text(membership?.user_id) !== text(userId)) return false;
    if (upper(membership?.role) === "CUSTOMER") return true;
    const scoped = isMembershipInResourceScope(membership, {
      userId,
      tenantId: business.tenant_id,
      businessId: business.id,
      branchId,
      allowTenantOwner: true,
    });
    return scoped && (ORDER_CREATE_ROLES.has(upper(membership?.role)) || hasPermission(membership, "ORDER_CREATE"));
  });
}

/**
 * @param {{
 *   userId: string,
 *   order: Record<string, any>,
 *   memberships?: Array<Record<string, any>>,
 *   isPlatformAdmin?: boolean
 * }} args
 */
export function canReadOperationalOrder({ userId, order, memberships = [], isPlatformAdmin = false }) {
  if (!order || !text(userId)) return false;
  if (text(order.customer_id) === text(userId) || isPlatformAdmin === true) return true;
  return memberships.some((membership) => {
    if (upper(membership?.role) === "SERVICE_PROVIDER") {
      return hasScopedOperationalAccess(membership, order, userId, new Set(["SERVICE_PROVIDER"]), null);
    }
    return hasScopedOperationalAccess(membership, order, userId, ORDER_READ_ROLES, "ORDER_READ_ALL");
  });
}

/**
 * @param {{
 *   userId: string,
 *   order: Record<string, any>,
 *   memberships?: Array<Record<string, any>>,
 *   isPlatformAdmin?: boolean
 * }} args
 */
export function canCreatePaymentIntent({ userId, order, memberships = [], isPlatformAdmin = false }) {
  if (!order || !text(userId)) return false;
  if (text(order.customer_id) === text(userId) || isPlatformAdmin === true) return true;
  return memberships.some((membership) =>
    hasScopedOperationalAccess(membership, order, userId, PAYMENT_ROLES, "PAYMENT_CREATE")
  );
}

/**
 * @param {{
 *   userId: string,
 *   order: Record<string, any>,
 *   memberships?: Array<Record<string, any>>,
 *   isPlatformAdmin?: boolean
 * }} args
 */
export function canReadPaymentIntent({ userId, order, memberships = [], isPlatformAdmin = false }) {
  if (!order || !text(userId)) return false;
  if (text(order.customer_id) === text(userId) || isPlatformAdmin === true) return true;
  return memberships.some((membership) =>
    hasScopedOperationalAccess(membership, order, userId, PAYMENT_ROLES, "PAYMENT_READ_ALL")
  );
}

/**
 * @param {{
 *   userId: string,
 *   order: Record<string, any>,
 *   memberships?: Array<Record<string, any>>,
 *   isPlatformAdmin?: boolean
 * }} args
 */
export function canConfirmCashPayment({ userId, order, memberships = [], isPlatformAdmin = false }) {
  if (!order || !text(userId)) return false;
  if (isPlatformAdmin === true) return true;
  return memberships.some((membership) =>
    hasScopedOperationalAccess(membership, order, userId, PAYMENT_ROLES, "PAYMENT_CONFIRM_CASH")
  );
}
