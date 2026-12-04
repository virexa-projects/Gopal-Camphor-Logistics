export interface StaffItem {
  id: string;
  staffId?: string;
  name: string;
  role: "admin" | "marketing" | "shop" | "agency" | "account";
  phone: string;
  address?: string;
  photo?: string;
  state?: string;
  district?: string;
  status: "active" | "inactive";
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffListResponse {
  success: boolean;
  data: StaffItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateStaffPayload {
  name: string;
  role: "admin" | "marketing" | "shop" | "agency" | "account";
  phone: string;
  password: string;
  address?: string | undefined;
  photo?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  status?: "active" | "inactive" | undefined;
}

export interface UpdateStaffPayload {
  name?: string | undefined;
  role?: ("admin" | "marketing" | "shop" | "agency" | "account") | undefined;
  address?: string | undefined;
  photo?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  status?: ("active" | "inactive") | undefined;
}

const API_BASE = (import.meta.env["VITE_API_URL"] as string | undefined) || "";

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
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
 * Fetch paginated staff directory with indexed search (Rule 10).
 */
export async function getStaffList(params: {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: string;
} = {}): Promise<StaffListResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  if (params.search) query.set("search", params.search);
  if (params.role && params.role !== "all") query.set("role", params.role);
  if (params.status && params.status !== "all") query.set("status", params.status);

  const qs = query.toString();
  return apiFetch<StaffListResponse>(`/api/staff${qs ? `?${qs}` : ""}`);
}

/**
 * Create a new staff member.
 */
export async function createStaff(payload: CreateStaffPayload): Promise<{ success: boolean; message: string; data: StaffItem }> {
  return apiFetch("/api/staff", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Update general staff details (name, role, address, photo, status).
 */
export async function updateStaff(id: string, payload: UpdateStaffPayload): Promise<{ success: boolean; message: string; data: StaffItem }> {
  return apiFetch(`/api/staff/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * Reset a staff member's password.
 */
export async function resetStaffPassword(id: string, payload: { password: string }): Promise<{ success: boolean; message: string }> {
  return apiFetch(`/api/staff/${id}/reset-password`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * Reset/update a staff member's phone number.
 */
export async function resetStaffPhone(id: string, payload: { phone: string }): Promise<{ success: boolean; message: string; phone: string }> {
  return apiFetch(`/api/staff/${id}/reset-phone`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * Remove a staff member.
 */
export async function deleteStaff(id: string): Promise<{ success: boolean; message: string }> {
  return apiFetch(`/api/staff/${id}`, {
    method: "DELETE",
  });
}

/**
 * Upload staff profile picture via Multer.
 */
export async function uploadStaffPhoto(file: File): Promise<{ success: boolean; photoUrl: string; message: string }> {
  const formData = new FormData();
  formData.append("photo", file);

  const response = await fetch(`${API_BASE}/api/staff/upload-photo`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Failed to upload profile photo");
  }

  return data;
}

