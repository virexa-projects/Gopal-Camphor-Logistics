import { resolveApiUrl } from "@/lib/config";

export interface AuthUser {
  id: string;
  phone: string;
  name?: string;
  companyName?: string;
  email?: string;
  gstin?: string;
  tagline?: string;
  role: "admin" | "marketing" | "shop" | "agency" | "account";
  address?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  district?: string;
  pan?: string;
  photo?: string;
  staffId?: string;
  createdAt?: string;
}

export interface AuthStatusResponse {
  success: boolean;
  hasAdmin: boolean;
  hasUsers: boolean;
  userCount: number;
  adminCount?: number;
  company?: {
    name: string;
    logo: string;
    tagline: string;
  };
}

export interface CompanyProfileResponse {
  success: boolean;
  company: {
    name: string;
    logo: string;
    tagline: string;
    address?: string;
    city?: string;
    state?: string;
    stateCode?: string;
    email?: string;
    phone?: string;
    gstin?: string;
    pan?: string;
  };
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: AuthUser;
  /** "device": password accepted, the passkey step must run before any session exists. */
  step?: "device";
  deviceMode?: "authenticate" | "register";
}

export interface UpdateProfilePayload {
  name?: string;
  companyName?: string;
  email?: string;
  gstin?: string;
  tagline?: string;
  address?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  district?: string;
  pan?: string;
  photo?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

/** Error thrown for non-2xx responses; `code` is the backend's machine-readable reason. */
export type ApiError = Error & { status?: number; code?: string; errors?: unknown };

export async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(resolveApiUrl(endpoint), {
    ...options,
    credentials: "include", // Send and receive HTTP-only cookies
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || `Request failed with status ${response.status}`;
    const error = new Error(errorMsg) as ApiError;
    error.status = response.status;
    error.code = typeof data.code === "string" ? data.code : undefined;
    error.errors = data.errors;
    throw error;
  }

  return data as T;
}

/**
 * Check if the user collection is empty (e.g. system setup state).
 */
export async function getAuthStatus(): Promise<AuthStatusResponse> {
  return apiFetch<AuthStatusResponse>("/api/auth/status");
}

/**
 * Register a user. The very first user will automatically become 'admin'.
 */
export async function registerUser(payload: {
  phone: string;
  password: string;
  name?: string | undefined;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Sign in user using phone and password. Sets HTTP-only cookie.
 */
export async function loginUser(payload: {
  phone: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Sign out and clear HTTP-only cookie.
 */
export async function logoutUser(): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>("/api/auth/logout", {
    method: "POST",
  });
}

/**
 * Fetch current authenticated user profile from HTTP-only cookie session.
 */
export async function getCurrentUser(): Promise<{ success: boolean; user: AuthUser }> {
  return apiFetch<{ success: boolean; user: AuthUser }>("/api/auth/me");
}

/**
 * Verify whether current session has admin privileges.
 */
export async function verifyAdminAccess(): Promise<{ success: boolean; user: AuthUser }> {
  return apiFetch<{ success: boolean; user: AuthUser }>("/api/auth/verify-admin");
}

/**
 * Update authenticated user profile (name, address, photo).
 */
export async function updateUserProfile(payload: UpdateProfilePayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * Change authenticated user password with current password verification.
 */
export async function changeUserPassword(payload: ChangePasswordPayload): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>("/api/auth/change-password", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * Upload profile photo with Multer and Sharp WebP conversion.
 */
export async function uploadProfilePhoto(file: File): Promise<{ success: boolean; photoUrl: string }> {
  const formData = new FormData();
  formData.append("photo", file);

  const response = await fetch(resolveApiUrl("/api/auth/upload-photo"), {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Failed to upload photo");
  }
  return data;
}

/**
  * Fetch public enterprise company profile (Rule 10).
  */
export async function getCompanyProfile(): Promise<CompanyProfileResponse> {
  return apiFetch<CompanyProfileResponse>("/api/auth/company");
}
