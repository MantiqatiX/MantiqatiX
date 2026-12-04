# P5 Purchase Orders — Implementation
## Added
- Merchant navigation item and workspace view in the existing admin/merchant dashboard.
- Responsive list/detail layout with loading, empty, error, and success states.
- Create draft form with idempotency key, order number, supplier identifier, tax, discount and reason.
- Draft line form sourced from active `catalog_items`.
- Submit/approve actions with role-aware visibility; backend enforces the final decision.
- Receipt form per approved order line, using an active warehouse and a positive quantity no greater than the remaining quantity.
- Caller-JWT invocation adapter and exact-business membership resolver.

## Data integrity
Order totals are not calculated or trusted by the browser. Receiving does not accept a client-entered cost; the backend derives unit cost from the persisted order line. Repeated or conflicting operations are handled by server idempotency constraints.

## Known product boundary
The live schema inspection found `supplier_id` as a varchar field on purchase orders but did not establish a supplier master table. Therefore the UI collects an explicit supplier identifier rather than fabricating supplier records or presenting a fake dropdown.
