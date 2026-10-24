import { APP_CONFIG } from "@/lib/config";

export interface LocationItem {
  id: string;
  state: string;
  district: string;
  city: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocationTreeData {
  states: string[];
  districts: string[];
  cities: string[];
  districtsByState: Record<string, string[]>;
  citiesByDistrict: Record<string, string[]>;
  citiesByState?: Record<string, string[]>;
  totalLocations: number;
}

export interface LocationListResponse {
  success: boolean;
  data: LocationItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateLocationPayload {
  state: string;
  district?: string | null | undefined;
  city?: string | null | undefined;
  active?: boolean | undefined;
}

export interface QuickAddLocationPayload {
  state: string;
  district?: string | null | undefined;
  city?: string | null | undefined;
}

export interface BulkCreateLocationPayload {
  state: string;
  district?: string | null | undefined;
  cities?: string[] | undefined;
  active?: boolean | undefined;
}

export type UpdateLocationPayload = Partial<CreateLocationPayload>;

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

export async function getLocationsApi(params: {
  page?: number | undefined;
  limit?: number | undefined;
  state?: string | undefined;
  district?: string | undefined;
  search?: string | undefined;
  active?: "true" | "false" | "all" | undefined;
} = {}): Promise<LocationListResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  if (params.state) query.set("state", params.state);
  if (params.district) query.set("district", params.district);
  if (params.search) query.set("search", params.search);
  if (params.active) query.set("active", params.active);

  const qs = query.toString();
  return apiFetch<LocationListResponse>(`/api/locations${qs ? `?${qs}` : ""}`);
}

export async function getLocationTreeApi(): Promise<{ success: boolean; data: LocationTreeData }> {
  return apiFetch<{ success: boolean; data: LocationTreeData }>("/api/locations/tree");
}

export async function createLocationApi(payload: CreateLocationPayload): Promise<{
  success: boolean;
  message: string;
  data: LocationItem;
}> {
  return apiFetch<{ success: boolean; message: string; data: LocationItem }>("/api/locations", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function bulkCreateLocationsApi(payload: BulkCreateLocationPayload): Promise<{
  success: boolean;
  message: string;
  data: { state: string; district?: string | null; cities: string[]; count: number };
}> {
  return apiFetch<{
    success: boolean;
    message: string;
    data: { state: string; district?: string | null; cities: string[]; count: number };
  }>("/api/locations/bulk", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function quickAddLocationApi(payload: QuickAddLocationPayload): Promise<{
  success: boolean;
  message: string;
  data: LocationItem;
}> {
  return apiFetch<{ success: boolean; message: string; data: LocationItem }>("/api/locations/quick-add", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateLocationApi(
  id: string,
  payload: UpdateLocationPayload
): Promise<{ success: boolean; message: string; data: LocationItem }> {
  return apiFetch<{ success: boolean; message: string; data: LocationItem }>(`/api/locations/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteLocationApi(id: string): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>(`/api/locations/${id}`, {
    method: "DELETE",
  });
}
