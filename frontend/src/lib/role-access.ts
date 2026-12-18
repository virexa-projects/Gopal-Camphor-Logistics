/**
 * Central role-based module access rules for the field-sales app (Rule 8: RBAC).
 *
 * Keep every "who may see which module" decision here so navigation links,
 * route guards and pages all agree. The backend enforces the same rules in
 * `backend/src/routes/order.routes.ts`; this file only controls what the UI shows.
 */

/**
 * Marketing staff only take new orders: the Order history module (list, KPIs,
 * Excel report) is hidden from them and the /orders route redirects them to "/".
 * Shop, agency and account roles keep access to their own order history.
 */
export function canViewOrderHistory(role?: string | null): boolean {
  if (!role) return true; // unknown yet (still loading): don't flash-hide; route guard re-checks
  return role.toLowerCase() !== "marketing";
}
