import { APP_CONFIG } from "@/lib/config";

export interface CouponItem {
  id: string;
  code: string;
  title: string;
  minOrder: number;
  maxOrder?: number | null | undefined;
  type: "percent" | "flat";
  value: number;
  maxDiscount?: number | null | undefined;
  validFrom?: string | undefined;
  validTill?: string | undefined;
  agencies: string[];
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CouponListResponse {
  success: boolean;
  data: CouponItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateCouponPayload {
  code: string;
  title: string;
  minOrder: number;
  maxOrder?: number | null | undefined;
  type: "percent" | "flat";
  value: number;
  maxDiscount?: number | null | undefined;
  validFrom?: string | undefined;
  validTill?: string | undefined;
  agencies?: string[] | undefined;
  active?: boolean | undefined;
}

export type UpdateCouponPayload = Partial<CreateCouponPayload>;

export interface ValidateCouponPayload {
  code: string;
  subtotal: number;
  agency?: string;
}

export interface ValidateCouponResponse {
  success: boolean;
  message: string;
  data: {
    code: string;
    title: string;
    discount: number;
    subtotal: number;
    discountedSubtotal: number;
    coupon: CouponItem;
  };
}

const API_BASE = APP_CONFIG.apiUrl;

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || `Request failed with status ${response.status}`;
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    (error as any).errors = data.errors;
    throw error;
  }

  return data as T;
}

export async function getCouponsApi(params: {
  page?: number;
  limit?: number;
  active?: "true" | "false" | "all";
  type?: "percent" | "flat" | "all";
  agency?: string;
  search?: string;
} = {}): Promise<CouponListResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  if (params.active) query.set("active", params.active);
  if (params.type) query.set("type", params.type);
  if (params.agency) query.set("agency", params.agency);
  if (params.search) query.set("search", params.search);

  const qs = query.toString();
  return apiFetch<CouponListResponse>(`/api/coupons${qs ? `?${qs}` : ""}`);
}

export async function getCouponByIdApi(id: string): Promise<{ success: boolean; data: CouponItem }> {
  return apiFetch<{ success: boolean; data: CouponItem }>(`/api/coupons/${id}`);
}

export async function createCouponApi(payload: CreateCouponPayload): Promise<{
  success: boolean;
  message: string;
  data: CouponItem;
}> {
  return apiFetch<{ success: boolean; message: string; data: CouponItem }>("/api/coupons", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateCouponApi(
  id: string,
  payload: UpdateCouponPayload
): Promise<{ success: boolean; message: string; data: CouponItem }> {
  return apiFetch<{ success: boolean; message: string; data: CouponItem }>(`/api/coupons/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteCouponApi(id: string): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>(`/api/coupons/${id}`, {
    method: "DELETE",
  });
}

export async function validateCouponApi(
  payload: ValidateCouponPayload
): Promise<ValidateCouponResponse> {
  return apiFetch<ValidateCouponResponse>("/api/coupons/validate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
