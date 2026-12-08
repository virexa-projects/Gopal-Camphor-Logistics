import { resolveApiUrl } from "@/lib/config";

export interface ProductItem {
  id: string;
  name: string;
  code?: string | undefined;
  productNo?: string | undefined;
  description: string;
  category: string;
  unit: string;
  pack?: string | undefined;
  basicRate: number;
  gstRate: number;
  image: string;
  images?: string[] | undefined;
  active: boolean;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
}

export interface ProductListResponse {
  success: boolean;
  data: ProductItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ProductCategoriesResponse {
  success: boolean;
  data: string[];
}

export interface CreateProductPayload {
  name: string;
  productNo?: string | undefined;
  category: string;
  unit: string;
  description?: string | undefined;
  basicRate?: number | undefined;
  gstRate?: number | undefined;
  image: string;
  images?: string[] | undefined;
  active?: boolean | undefined;
}

export interface UpdateProductPayload {
  name?: string | undefined;
  productNo?: string | undefined;
  category?: string | undefined;
  unit?: string | undefined;
  description?: string | undefined;
  basicRate?: number | undefined;
  gstRate?: number | undefined;
  image?: string | undefined;
  images?: string[] | undefined;
  active?: boolean | undefined;
}

export interface UploadImageResponse {
  success: boolean;
  message: string;
  data: {
    url: string;
    filename: string;
    mimetype: string;
  };
}

export interface UploadImagesResponse {
  success: boolean;
  message: string;
  data: {
    urls: string[];
    url: string;
  };
}

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(resolveApiUrl(endpoint), {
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

/**
 * Fetch paginated products directory with indexed search (Rule 10).
 */
export async function getProducts(params: {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  category?: string | undefined;
  status?: string | undefined;
} = {}): Promise<ProductListResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  if (params.search) query.set("search", params.search);
  if (params.category && params.category !== "All" && params.category !== "All categories") {
    query.set("category", params.category);
  }
  if (params.status && params.status !== "All" && params.status !== "all") {
    query.set("status", params.status);
  }

  const qs = query.toString();
  return apiFetch<ProductListResponse>(`/api/products${qs ? `?${qs}` : ""}`);
}

/**
 * Fetch distinct product categories for filter toolbar.
 */
export async function getProductCategories(): Promise<ProductCategoriesResponse> {
  return apiFetch<ProductCategoriesResponse>("/api/products/categories");
}

/**
 * Create a new catalog product.
 */
export async function createProduct(payload: CreateProductPayload): Promise<{
  success: boolean;
  message: string;
  data: ProductItem;
}> {
  return apiFetch("/api/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Update product details.
 */
export async function updateProduct(
  id: string,
  payload: UpdateProductPayload
): Promise<{ success: boolean; message: string; data: ProductItem }> {
  return apiFetch(`/api/products/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

/**
 * Toggle active / hidden status of a product.
 */
export async function toggleProductActive(
  id: string
): Promise<{ success: boolean; message: string; data: { id: string; active: boolean } }> {
  return apiFetch(`/api/products/${id}/toggle-active`, {
    method: "PATCH",
  });
}

/**
 * Remove a catalog product.
 */
export async function deleteProduct(
  id: string
): Promise<{ success: boolean; message: string }> {
  return apiFetch(`/api/products/${id}`, {
    method: "DELETE",
  });
}

/**
 * Upload an image file (PNG, JPG, etc.) and convert it to WebP format via backend Sharp pipeline.
 */
export async function uploadProductImage(file: File): Promise<UploadImageResponse> {
  const formData = new FormData();
  formData.append("image", file);

  const response = await fetch(resolveApiUrl("/api/products/upload-image"), {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || `Image upload failed with status ${response.status}`;
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    throw error;
  }

  return data as UploadImageResponse;
}

/**
 * Upload multiple image files (2 to 6 images) and convert them to WebP format via backend Sharp pipeline.
 */
export async function uploadProductImages(files: File[]): Promise<UploadImagesResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("images", file);
  }

  const response = await fetch(resolveApiUrl("/api/products/upload-images"), {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.message || `Image upload failed with status ${response.status}`;
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    throw error;
  }

  return data as UploadImagesResponse;
}

export interface ImportProductsResponse {
  success: boolean;
  message: string;
  data: {
    totalRows: number;
    createdCount: number;
    updatedCount: number;
    skippedCount?: number;
    products: Array<{ id: string; name: string; code: string; isNew: boolean }>;
  };
}

/**
 * Bulk import catalog products from CSV or Excel (.xlsx) spreadsheet (Rule 1 & Rule 8).
 */
export async function importProductsApi(file: File): Promise<ImportProductsResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(resolveApiUrl("/api/products/import"), {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    const errorMsg = data.message || `Product import failed with status ${response.status}`;
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    throw error;
  }

  return data as ImportProductsResponse;
}

