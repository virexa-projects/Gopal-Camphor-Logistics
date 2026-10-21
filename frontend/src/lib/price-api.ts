import { APP_CONFIG } from "@/lib/config";

const API_BASE = APP_CONFIG.apiUrl;

export interface PriceItem {
  id: string;
  productId: string;
  state: string;
  district: string;
  agency: string;
  amount: number;
  gstRate: number;
  product?: {
    id?: string | undefined;
    name: string;
    code?: string | undefined;
    unit: string;
    image?: string | undefined;
  } | null | undefined;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
}

export interface PriceListResponse {
  success: boolean;
  data: PriceItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PriceFilterOptionsResponse {
  success: boolean;
  states: string[];
  districts: string[];
  agencies: string[];
}

export interface CreatePricePayload {
  productId: string;
  state: string;
  district?: string | undefined;
  agency?: string | undefined;
  amount: number;
  gstRate?: number | undefined;
}

export interface UpdatePricePayload {
  state?: string | undefined;
  district?: string | undefined;
  agency?: string | undefined;
  amount?: number | undefined;
  gstRate?: number | undefined;
}

export interface BatchSavePriceRow {
  id?: string | undefined;
  state: string;
  district?: string | undefined;
  agency?: string | undefined;
  amount: number;
  gstRate?: number | undefined;
}

export interface BatchSavePricesPayload {
  productId: string;
  added?: BatchSavePriceRow[] | undefined;
  updated?: (BatchSavePriceRow & { id: string })[] | undefined;
  deleted?: (BatchSavePriceRow & { id: string })[] | undefined;
}

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || `Request failed with status ${response.status}`;
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    (error as any).data = data;
    throw error;
  }

  return data as T;
}

/**
 * Fetch paginated list of pricing rules with optional search, state, district, and agency filters.
 */
export async function getPrices(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  productId?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  agency?: string | undefined;
} = {}): Promise<PriceListResponse> {
  const searchParams = new URLSearchParams();
  if (params.page !== undefined) searchParams.set("page", String(params.page));
  if (params.limit !== undefined) searchParams.set("limit", String(params.limit));
  if (params.search) searchParams.set("search", params.search);
  if (params.productId) searchParams.set("productId", params.productId);
  if (params.state && params.state !== "All states") searchParams.set("state", params.state);
  if (params.district && params.district !== "All") searchParams.set("district", params.district);
  if (params.agency && params.agency !== "All") searchParams.set("agency", params.agency);

  const query = searchParams.toString();
  return apiFetch<PriceListResponse>(`/api/prices${query ? `?${query}` : ""}`);
}

/**
 * Fetch filter options for states, districts, and agencies.
 */
export async function getPriceFilterOptions(): Promise<PriceFilterOptionsResponse> {
  return apiFetch<PriceFilterOptionsResponse>("/api/prices/filter-options");
}

/**
 * Create a single regional price rule.
 */
export async function createPrice(
  payload: CreatePricePayload
): Promise<{ success: boolean; message: string; data: PriceItem }> {
  return apiFetch<{ success: boolean; message: string; data: PriceItem }>("/api/prices", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Update an existing price rule.
 */
export async function updatePrice(
  id: string,
  payload: UpdatePricePayload
): Promise<{ success: boolean; message: string; data: PriceItem }> {
  return apiFetch<{ success: boolean; message: string; data: PriceItem }>(`/api/prices/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * Delete a price rule by ID.
 */
export async function deletePrice(id: string): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>(`/api/prices/${id}`, {
    method: "DELETE",
  });
}

/**
 * Batch save prices (added, updated, deleted) for a product.
 */
export async function batchSavePrices(
  payload: BatchSavePricesPayload
): Promise<{ success: boolean; message: string; data: PriceItem[] }> {
  return apiFetch<{ success: boolean; message: string; data: PriceItem[] }>("/api/prices/batch-save", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
