import { z } from "zod";

/**
 * Zod schema for individual order product line on the frontend.
 */
export const clientOrderLineSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  code: z.string().optional(),
  productNo: z.string().optional(),
  category: z.string().optional(),
  name: z.string().min(1, "Product name is required"),
  unit: z.string().default("pack"),
  quantity: z
    .number()
    .min(0.1, "Quantity must be at least 0.1")
    .refine((value) => Math.abs(Math.round(value * 10) - value * 10) < 1e-6, {
      message: "Quantity can have at most 1 decimal place (e.g., 1.1, 1.9, 2, 2.1)",
    }),
  unitPrice: z.number().nonnegative("Unit price cannot be negative"),
  gstRate: z.number().nonnegative().default(0),
  specification: z.string().max(500, "Specification cannot exceed 500 characters").optional(),
});

/**
 * Zod schema for placing an order from the field desk (Rule 8 & Rule 10).
 */
export const clientCreateOrderSchema = z
  .object({
    storeId: z.string().min(1, "Store is required"),
    storeName: z.string().min(1, "Store name is required"),
    state: z.string().optional(),
    district: z.string().optional(),
    city: z.string().min(1, "City is required"),
    area: z.string().optional(),
    agency: z.string().default("All agencies"),
    orderType: z.enum(["order", "visit"]).optional().default("order"),
    lines: z.array(clientOrderLineSchema).optional().default([]),
    discount: z.number().nonnegative().optional(),
    camphorDiscount: z.number().nonnegative().optional(),
    otherDiscount: z.number().nonnegative().optional(),
    couponDiscount: z.number().nonnegative().optional(),
    couponCode: z.string().optional(),
    couponTitle: z.string().optional(),
    discountType: z.enum(["percent", "flat"]).optional(),
    discountValue: z.number().nonnegative().optional(),
    remark: z.string().max(500).optional(),
    visitLocation: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    accuracy: z.number().optional(),
    mapsUrl: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.orderType !== "visit" && data.lines.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lines"],
        message: "At least one item is required in cart",
      });
    }
  });

export type ClientCreateOrderInput = z.infer<typeof clientCreateOrderSchema>;

export interface OrderItem {
  id?: string;
  _id?: string;
  orderNumber: string;
  shareToken?: string | undefined;
  staffId: string;
  staffName: string;
  date: string;
  storeId: string;
  storeName: string;
  state?: string;
  district?: string;
  city: string;
  area?: string;
  agency: string;
  orderType?: "order" | "visit" | undefined;
  lines: Array<{
    productId: string;
    code?: string;
    productNo?: string;
    name: string;
    unit: string;
    quantity: number;
    unitPrice: number;
    gstRate: number;
    lineTotal: number;
    specification?: string | undefined;
  }>;
  subtotal: number;
  discount: number;
  camphorDiscount?: number;
  otherDiscount?: number;
  camphorDiscountRate?: number;
  otherDiscountRate?: number;
  couponDiscount?: number;
  gst: number;
  roundOff?: number;
  total: number;
  couponCode?: string;
  couponTitle?: string;
  remark?: string;
  status: "pending" | "approved" | "rejected" | "submitted" | "processing" | "completed" | "cancelled";
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  visitLocation?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  mapsUrl?: string;
  createdAt?: string;
}

export interface OrderListResponse {
  success: boolean;
  data: OrderItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    totalAmount?: number;
  };
}

import { resolveApiUrl } from "@/lib/config";
import { downloadAuthenticatedFile } from "@/lib/file-download";

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(resolveApiUrl(endpoint), {
    ...options,
    credentials: "include", // Send & receive HTTP-only cookies
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || `Request failed with status ${response.status}`;
    const error = new Error(errorMsg) as Error & { status?: number; errors?: unknown };
    error.status = response.status;
    error.errors = data.errors;
    throw error;
  }

  return data as T;
}

/**
 * Submit an order to the backend API with Zod pre-validation (Rule 8).
 */
export async function createOrder(payload: ClientCreateOrderInput): Promise<{
  success: boolean;
  message: string;
  data: OrderItem;
}> {
  // Validate with Zod before network request
  const validated = clientCreateOrderSchema.parse(payload);
  return apiFetch("/api/orders", {
    method: "POST",
    body: JSON.stringify(validated),
  });
}

interface OrderQueryFilterParams {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  storeId?: string | undefined;
  store?: string | undefined;
  staffId?: string | undefined;
  city?: string | undefined;
  agency?: string | undefined;
  status?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
}

function buildOrderQueryParams(params: OrderQueryFilterParams): URLSearchParams {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.search) qs.set("search", params.search);
  if (params.storeId) qs.set("storeId", params.storeId);
  if (params.store && params.store !== "All" && params.store !== "All stores") {
    qs.set("store", params.store);
  }
  if (params.staffId) qs.set("staffId", params.staffId);
  if (params.city && params.city !== "All" && params.city !== "All cities") {
    qs.set("city", params.city);
  }
  if (params.agency && params.agency !== "All agencies") qs.set("agency", params.agency);
  if (params.status) qs.set("status", params.status);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  return qs;
}

/**
 * Fetch orders list with indexed pagination and filters (Rule 10).
 */
export async function getOrders(params: OrderQueryFilterParams = {}): Promise<OrderListResponse> {
  const queryStr = buildOrderQueryParams(params).toString();
  return apiFetch<OrderListResponse>(`/api/orders${queryStr ? `?${queryStr}` : ""}`);
}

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

/**
 * Fetch admin dashboard KPIs, charts, and leaderboards from MongoDB $facet endpoint (Rule 10).
 */
export async function getOrderDashboardAnalytics(
  params: { from?: string | undefined; to?: string | undefined } = {}
): Promise<{ success: boolean; data: DashboardAnalyticsData }> {
  const qs = buildOrderQueryParams(params).toString();
  return apiFetch(`/api/orders/analytics${qs ? `?${qs}` : ""}`);
}

/**
 * Generate and download a date-range Excel report (.xlsx) of orders & store visits (Rule 8 & Rule 10).
 */
export async function downloadOrdersExcelReport(
  params: Omit<OrderQueryFilterParams, "page" | "limit"> = {}
): Promise<string> {
  const queryStr = buildOrderQueryParams(params).toString();
  const fromTag = params.from || "all";
  const toTag = params.to || "all";
  const fallbackFilename = `Gopal_Camphor_Orders_${fromTag}_to_${toTag}.xlsx`;
  return downloadAuthenticatedFile(
    `/api/orders/report/excel${queryStr ? `?${queryStr}` : ""}`,
    fallbackFilename
  );
}

/**
 * Update order status (Admin accept / reject) with reason note (Rule 8 & Rule 9).
 */
export async function updateOrderStatus(
  id: string,
  status: "approved" | "rejected" | "pending",
  rejectionReason?: string
): Promise<{
  success: boolean;
  message: string;
  data: OrderItem;
}> {
  return apiFetch(`/api/orders/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({
      status,
      rejectionReason: rejectionReason?.trim() || undefined,
    }),
  });
}
