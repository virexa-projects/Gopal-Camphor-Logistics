import { resolveApiUrl } from "@/lib/config";

export type StoreType = "agency" | "store";

export interface StoreItem {
  id: string;
  name: string;
  code?: string;
  city: string;
  state: string;
  area: string;
  district?: string;
  address?: string;
  contactPhone?: string;
  contactPhone2?: string;
  gst?: string | undefined;
  type?: StoreType | undefined;
  status: "active" | "inactive";
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  otherProductDiscount?: number | undefined;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreListResponse {
  success: boolean;
  data: StoreItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface StoreFilterOptionsResponse {
  success: boolean;
  states: string[];
  districts: string[];
  cities: string[];
  areas?: string[] | undefined;
  names?: string[] | undefined;
  stores?: Array<{
    name: string;
    state: string;
    district: string;
    city: string;
    area?: string | undefined;
  }> | undefined;
}

export interface CreateStorePayload {
  name: string;
  city: string;
  state: string;
  area: string;
  district?: string | undefined;
  address?: string | undefined;
  contactPhone?: string | undefined;
  contactPhone2?: string | undefined;
  gst?: string | undefined;
  type?: StoreType | undefined;
  status?: ("active" | "inactive") | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  otherProductDiscount?: number | undefined;
}

export interface UpdateStorePayload {
  name?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  area?: string | undefined;
  district?: string | undefined;
  address?: string | undefined;
  contactPhone?: string | undefined;
  contactPhone2?: string | undefined;
  gst?: string | undefined;
  type?: StoreType | undefined;
  status?: ("active" | "inactive") | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  otherProductDiscount?: number | undefined;
}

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
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    (error as any).errors = data.errors;
    throw error;
  }

  return data as T;
}

/**
 * Fetch paginated stores directory with indexed search (Rule 10).
 */
export async function getStores(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  area?: string | undefined;
  type?: string | undefined;
  status?: string | undefined;
} = {}): Promise<StoreListResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  if (params.search) query.set("search", params.search);
  if (params.city && params.city !== "All" && params.city !== "All cities") query.set("city", params.city);
  if (params.state && params.state !== "All" && params.state !== "All states") query.set("state", params.state);
  if (params.district && params.district !== "All" && params.district !== "All districts") query.set("district", params.district);
  if (params.area && params.area !== "All" && params.area !== "All areas") query.set("area", params.area);
  if (params.type && params.type !== "All" && params.type !== "all") query.set("type", params.type);
  if (params.status && params.status !== "All" && params.status !== "all") query.set("status", params.status);

  const qs = query.toString();
  return apiFetch<StoreListResponse>(`/api/stores${qs ? `?${qs}` : ""}`);
}

/**
 * Fetch distinct city and state filter options.
 */
export async function getStoreFilterOptions(): Promise<StoreFilterOptionsResponse> {
  return apiFetch<StoreFilterOptionsResponse>("/api/stores/filter-options");
}

/**
 * Create a new store outlet.
 */
export async function createStore(payload: CreateStorePayload): Promise<{ success: boolean; message: string; data: StoreItem }> {
  return apiFetch("/api/stores", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Update store outlet details.
 */
export async function updateStore(id: string, payload: UpdateStorePayload): Promise<{ success: boolean; message: string; data: StoreItem }> {
  return apiFetch(`/api/stores/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * Remove a store outlet.
 */
export async function deleteStore(id: string): Promise<{ success: boolean; message: string }> {
  return apiFetch(`/api/stores/${id}`, {
    method: "DELETE",
  });
}

/**
 * Bulk import stores from spreadsheet file (.xlsx, .csv).
 */
export async function importStores(file: File): Promise<{
  success: boolean;
  message: string;
  created: number;
  updated: number;
  skipped?: number;
  total: number;
  errors?: string[];
}> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(resolveApiUrl("/api/stores/import"), {
    method: "POST",
    body: formData,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to import stores spreadsheet");
  }
  return data;
}
