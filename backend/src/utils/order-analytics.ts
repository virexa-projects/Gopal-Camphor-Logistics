import { Order } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { Store } from "../models/store.model.js";
import { User } from "../models/user.model.js";
import { getTodayIstIso } from "./order-pricing.js";

export interface DashboardAnalyticsData {
  kpis: {
    netRevenue: number;
    ordersCount: number;
    visitsCount: number;
    avgOrderValue: number;
    todayRevenue: number;
    todayOrders: number;
    todayVisits: number;
    storesCovered: number;
    activeProducts: number;
    activeStores: number;
    activeStaff: number;
  };
  dailyTrend: Array<{
    date: string;
    label: string;
    revenue: number;
    orders: number;
    visits: number;
  }>;
  statusBreakdown: Array<{
    key: string;
    label: string;
    count: number;
    revenue: number;
  }>;
  topCities: Array<{
    city: string;
    revenue: number;
    orders: number;
    visits: number;
  }>;
  topStaff: Array<{
    staffId: string;
    staffName: string;
    staffPhone?: string;
    staffCode?: string;
    revenue: number;
    orders: number;
    visits: number;
  }>;
  topProducts: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
  recentActivity: Array<{
    id: string;
    orderNumber: string;
    storeName: string;
    city: string;
    staffName: string;
    total: number;
    orderType: "order" | "visit";
    date: string;
    createdAt: string;
  }>;
}

const HEX_OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
const PHONE_ONLY_RE = /^\+?\d{7,15}$/;

interface ResolvedStaffInfo {
  name: string;
  phone: string;
  code: string;
}

/**
 * Resolves live staff names, employee codes, and phones from the indexed User collection
 * for the compact leaderboard/activity subset (max ~10 entries) so old orders stay up to date.
 */
async function buildStaffLookupMap(
  topStaffRows: Array<{ _id?: unknown; staffName?: unknown; staffNames?: unknown[] }>,
  recentRows: Array<{ staffId?: unknown; staffName?: unknown }>
): Promise<Map<string, ResolvedStaffInfo>> {
  const objectIds = new Set<string>();
  const lookupKeys = new Set<string>();

  for (const row of topStaffRows) {
    const id = String(row._id || "").trim();
    const rawName = String(row.staffName || "").trim();
    if (id && HEX_OBJECT_ID_RE.test(id)) objectIds.add(id);
    if (id) lookupKeys.add(id);
    if (rawName) lookupKeys.add(rawName);
    if (Array.isArray(row.staffNames)) {
      for (const candidate of row.staffNames) {
        const text = String(candidate || "").trim();
        if (text) lookupKeys.add(text);
      }
    }
  }

  for (const row of recentRows) {
    const id = String(row.staffId || "").trim();
    const rawName = String(row.staffName || "").trim();
    if (id && HEX_OBJECT_ID_RE.test(id)) objectIds.add(id);
    if (id) lookupKeys.add(id);
    if (rawName) lookupKeys.add(rawName);
  }

  const orClauses: Array<Record<string, unknown>> = [];
  if (objectIds.size > 0) orClauses.push({ _id: { $in: [...objectIds] } });
  if (lookupKeys.size > 0) {
    const keys = [...lookupKeys];
    orClauses.push({ staffId: { $in: keys } }, { phone: { $in: keys } });
  }

  const map = new Map<string, ResolvedStaffInfo>();
  if (orClauses.length === 0) return map;

  const users = await User.find({ $or: orClauses })
    .select("name phone staffId")
    .lean();

  for (const u of users) {
    const info: ResolvedStaffInfo = {
      name: (u.name || "").trim(),
      phone: (u.phone || "").trim(),
      code: (u.staffId || "").trim(),
    };
    map.set(String(u._id), info);
    if (info.code) map.set(info.code, info);
    if (info.phone) map.set(info.phone, info);
  }

  return map;
}

function resolveDisplayStaffName(
  staffMap: Map<string, ResolvedStaffInfo>,
  staffId: string,
  candidates: string[]
): { name: string; phone: string; code: string } {
  const matched =
    (staffId && staffMap.get(staffId)) ||
    candidates.map((c) => staffMap.get(c)).find(Boolean);

  const cleanUserName =
    matched?.name && !PHONE_ONLY_RE.test(matched.name) ? matched.name : "";
  const nonPhoneCandidate = candidates.find((c) => c && !PHONE_ONLY_RE.test(c));
  const rawPhoneCandidate = candidates.find((c) => c && PHONE_ONLY_RE.test(c)) || "";
  const resolvedName =
    cleanUserName || nonPhoneCandidate || matched?.code || "Field Staff";

  return {
    name: resolvedName,
    phone: matched?.phone || rawPhoneCandidate,
    code: matched?.code || "",
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  });
}

function fillDailyGap(
  rows: Array<{ _id: string; revenue: number; orders: number; visits: number }>,
  from?: string,
  to?: string
): DashboardAnalyticsData["dailyTrend"] {
  const byDate = new Map(rows.map((r) => [r._id, r]));

  if (from && to) {
    const startMs = Date.parse(`${from}T00:00:00Z`);
    const endMs = Date.parse(`${to}T00:00:00Z`);
    const dayMs = 24 * 60 * 60 * 1000;
    const spanDays = Math.floor((endMs - startMs) / dayMs) + 1;

    if (!isNaN(startMs) && !isNaN(endMs) && spanDays >= 1 && spanDays <= 62) {
      const filled: DashboardAnalyticsData["dailyTrend"] = [];
      for (let i = 0; i < spanDays; i++) {
        const iso = new Date(startMs + i * dayMs).toISOString().slice(0, 10);
        const match = byDate.get(iso);
        filled.push({
          date: iso,
          label: formatShortDate(iso),
          revenue: round2(match?.revenue ?? 0),
          orders: match?.orders ?? 0,
          visits: match?.visits ?? 0,
        });
      }
      return filled;
    }
  }

  return rows.map((r) => ({
    date: r._id,
    label: formatShortDate(r._id),
    revenue: round2(r.revenue),
    orders: r.orders,
    visits: r.visits,
  }));
}

/**
 * Computes scalable executive analytics using a single indexed MongoDB $facet pipeline
 * plus parallel master countDocuments calls (Rule 10 - 1M+ Records Scalability).
 */
export async function fetchDashboardAnalytics(
  filter: Record<string, unknown>,
  range: { from?: string | undefined; to?: string | undefined }
): Promise<DashboardAnalyticsData> {
  const todayIso = getTodayIstIso();
  const isOrderExpr = {
    $and: [{ $ne: ["$orderType", "visit"] }, { $gt: [{ $size: { $ifNull: ["$lines", []] } }, 0] }],
  };
  const isVisitExpr = { $not: [isOrderExpr] };

  const [facetResults, todayAgg, activeProducts, activeStores, activeStaff] = await Promise.all([
    Order.aggregate([
      { $match: filter },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                netRevenue: { $sum: { $cond: [isOrderExpr, "$total", 0] } },
                ordersCount: { $sum: { $cond: [isOrderExpr, 1, 0] } },
                visitsCount: { $sum: { $cond: [isVisitExpr, 1, 0] } },
                uniqueStores: { $addToSet: "$storeId" },
              },
            },
          ],
          dailyTrend: [
            {
              $group: {
                _id: "$date",
                revenue: { $sum: { $cond: [isOrderExpr, "$total", 0] } },
                orders: { $sum: { $cond: [isOrderExpr, 1, 0] } },
                visits: { $sum: { $cond: [isVisitExpr, 1, 0] } },
              },
            },
            { $sort: { _id: 1 } },
          ],
          topCities: [
            { $match: { city: { $nin: ["", null] } } },
            {
              $group: {
                _id: "$city",
                revenue: { $sum: { $cond: [isOrderExpr, "$total", 0] } },
                orders: { $sum: { $cond: [isOrderExpr, 1, 0] } },
                visits: { $sum: { $cond: [isVisitExpr, 1, 0] } },
              },
            },
            { $sort: { revenue: -1, orders: -1, visits: -1 } },
            { $limit: 6 },
          ],
          topStaff: [
            {
              $group: {
                _id: "$staffId",
                staffName: { $last: "$staffName" },
                staffNames: { $addToSet: "$staffName" },
                revenue: { $sum: { $cond: [isOrderExpr, "$total", 0] } },
                orders: { $sum: { $cond: [isOrderExpr, 1, 0] } },
                visits: { $sum: { $cond: [isVisitExpr, 1, 0] } },
              },
            },
            { $sort: { revenue: -1, orders: -1, visits: -1 } },
            { $limit: 5 },
          ],
          topProducts: [
            { $match: { orderType: { $ne: "visit" } } },
            { $unwind: "$lines" },
            {
              $group: {
                _id: "$lines.name",
                quantity: { $sum: "$lines.quantity" },
                revenue: { $sum: { $ifNull: ["$lines.lineTotal", 0] } },
              },
            },
            { $sort: { revenue: -1, quantity: -1 } },
            { $limit: 6 },
          ],
          recentActivity: [
            { $sort: { createdAt: -1, orderNumber: -1 } },
            { $limit: 5 },
            {
              $project: {
                _id: 1,
                orderNumber: 1,
                storeName: 1,
                city: 1,
                staffId: 1,
                staffName: 1,
                total: 1,
                orderType: 1,
                lineCount: { $size: { $ifNull: ["$lines", []] } },
                date: 1,
                createdAt: 1,
              },
            },
          ],
        },
      },
    ]),
    Order.aggregate([
      { $match: { date: todayIso } },
      {
        $group: {
          _id: null,
          revenue: { $sum: { $cond: [isOrderExpr, "$total", 0] } },
          orders: { $sum: { $cond: [isOrderExpr, 1, 0] } },
          visits: { $sum: { $cond: [isVisitExpr, 1, 0] } },
        },
      },
    ]),
    Product.countDocuments({ active: true }),
    Store.countDocuments({ status: "active" }),
    User.countDocuments({ role: { $ne: "admin" }, status: "active" }),
  ]);

  const facet = facetResults[0] || {};
  const summary = facet.summary?.[0] || {
    netRevenue: 0,
    ordersCount: 0,
    visitsCount: 0,
    uniqueStores: [],
  };

  const topStaffRows = facet.topStaff || [];
  const recentRows = facet.recentActivity || [];
  const staffMap = await buildStaffLookupMap(topStaffRows, recentRows);

  const netRevenue = round2(summary.netRevenue || 0);
  const ordersCount = summary.ordersCount || 0;
  const visitsCount = summary.visitsCount || 0;
  const storesCovered = Array.isArray(summary.uniqueStores)
    ? summary.uniqueStores.filter(Boolean).length
    : 0;
  const avgOrderValue = ordersCount > 0 ? round2(netRevenue / ordersCount) : 0;

  return {
    kpis: {
      netRevenue,
      ordersCount,
      visitsCount,
      avgOrderValue,
      todayRevenue: round2(todayAgg[0]?.revenue || 0),
      todayOrders: todayAgg[0]?.orders || 0,
      todayVisits: todayAgg[0]?.visits || 0,
      storesCovered,
      activeProducts,
      activeStores,
      activeStaff,
    },
    dailyTrend: fillDailyGap(facet.dailyTrend || [], range.from, range.to),
    statusBreakdown: [
      { key: "orders", label: "Field Orders", count: ordersCount, revenue: netRevenue },
      { key: "visits", label: "Store Visits", count: visitsCount, revenue: 0 },
    ].filter((item) => item.count > 0),
    topCities: (facet.topCities || []).map((c: any) => ({
      city: c._id || "Unknown",
      revenue: round2(c.revenue || 0),
      orders: c.orders || 0,
      visits: c.visits || 0,
    })),
    topStaff: topStaffRows.map((s: any) => {
      const staffId = String(s._id || "");
      const candidates = [
        ...(Array.isArray(s.staffNames) ? s.staffNames.map((n: unknown) => String(n || "").trim()) : []),
        String(s.staffName || "").trim(),
      ].filter(Boolean);
      const resolved = resolveDisplayStaffName(staffMap, staffId, candidates);

      return {
        staffId,
        staffName: resolved.name,
        ...(resolved.phone ? { staffPhone: resolved.phone } : {}),
        ...(resolved.code ? { staffCode: resolved.code } : {}),
        revenue: round2(s.revenue || 0),
        orders: s.orders || 0,
        visits: s.visits || 0,
      };
    }),
    topProducts: (facet.topProducts || []).map((p: any) => ({
      name: p._id || "Product",
      quantity: round2(p.quantity || 0),
      revenue: round2(p.revenue || 0),
    })),
    recentActivity: recentRows.map((r: any) => {
      const staffId = String(r.staffId || "");
      const rawName = String(r.staffName || "").trim();
      const resolved = resolveDisplayStaffName(staffMap, staffId, rawName ? [rawName] : []);

      return {
        id: String(r._id),
        orderNumber: r.orderNumber,
        storeName: r.storeName,
        city: r.city || "",
        staffName: resolved.name,
        total: r.orderType === "visit" || r.lineCount === 0 ? 0 : round2(r.total || 0),
        orderType: r.orderType === "visit" || r.lineCount === 0 ? "visit" : "order",
        date: r.date || "",
        createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : "",
      };
    }),
  };
}

