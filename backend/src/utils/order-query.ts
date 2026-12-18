import type { OrderReportQueryInput } from "../schemas/order.schema.js";

function escapeRegex(val: string): string {
  return val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Shared MongoDB filter builder for order listing and date-range Excel reporting (Rule 8 & Rule 10).
 * Ensures strict RBAC ownership scoping so field users only access their own records.
 */
export function buildOrderFilter(
  params: OrderReportQueryInput,
  user?: { id: string; role: string }
): Record<string, unknown> {
  const { search, storeId, store, staffId, status, orderType, city, agency, from, to } = params;
  const filter: Record<string, unknown> = {};

  // Strict RBAC ownership scoping: only Admins can query across staff members
  if (user?.role === "admin") {
    if (staffId) filter["staffId"] = staffId;
  } else if (user) {
    filter["staffId"] = user.id;
  }

  if (storeId) filter["storeId"] = storeId;
  if (store && store !== "All" && store !== "All stores") {
    filter["storeName"] = new RegExp(`^${escapeRegex(store)}$`, "i");
  }
  if (status) filter["status"] = status;
  if (orderType) filter["orderType"] = orderType;
  if (city && city !== "All" && city !== "All cities") {
    filter["city"] = new RegExp(`^${escapeRegex(city)}$`, "i");
  }
  if (agency && agency !== "All agencies") {
    filter["agency"] = agency;
  }

  if (from || to) {
    const dateFilter: Record<string, string> = {};
    if (from) dateFilter["$gte"] = from;
    if (to) dateFilter["$lte"] = to;
    filter["date"] = dateFilter;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter["$or"] = [
      { orderNumber: regex },
      { storeName: regex },
      { city: regex },
      { staffName: regex },
    ];
  }

  return filter;
}

