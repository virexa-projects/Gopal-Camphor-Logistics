export interface AuthUser {
  id: string;
  phone: string;
  name?: string;
  role: "admin" | "marketing" | "shop" | "agency" | "account";
}

export interface AuthStatusResponse {
  success: boolean;
  hasAdmin: boolean;
  hasUsers: boolean;
  userCount: number;
  adminCount?: number;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: AuthUser;
}

const API_BASE = (import.meta.env["VITE_API_URL"] as string | undefined) || "";

/**
 * Common fetch helper ensuring HTTP-only cookies are passed and errors are thrown
 * with descriptive human-readable messages (Rules 8 & 9).
 */
async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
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
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    (error as any).errors = data.errors;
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
