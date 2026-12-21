import { keepPreviousData, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getProducts,
  getProductCategories,
  createProduct,
  updateProduct,
  toggleProductActive,
  deleteProduct,
  uploadProductImage,
  uploadProductImages,
  importProductsApi,
  type CreateProductPayload,
  type UpdateProductPayload,
} from "@/lib/product-api";
import { toast } from "sonner";

export const PRODUCTS_QUERY_KEY = ["products"] as const;
export const PRODUCT_CATEGORIES_KEY = ["product-categories"] as const;

/**
 * Hook to fetch paginated and filtered product catalog via TanStack Query (Rule 7).
 */
export function useProductsQuery(
  params: {
    page?: number | undefined;
    limit?: number | undefined;
    search?: string | undefined;
    category?: string | undefined;
    status?: string | undefined;
  } = {},
  options?: { enabled?: boolean | undefined }
) {
  return useQuery({
    queryKey: [...PRODUCTS_QUERY_KEY, params],
    queryFn: () => getProducts(params),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 3, // 3 minutes cache (WebSocket keeps catalog fresh)
    placeholderData: keepPreviousData,
  });
}

/**
 * Hook to fetch distinct product categories.
 */
export function useProductCategoriesQuery(options?: { enabled?: boolean | undefined }) {
  return useQuery({
    queryKey: PRODUCT_CATEGORIES_KEY,
    queryFn: () => getProductCategories(),
    enabled: options?.enabled ?? true,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

/**
 * Hook to create a new product.
 */
export function useCreateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateProductPayload) => createProduct(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCT_CATEGORIES_KEY });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to create product");
    },
  });
}

/**
 * Hook to update product details.
 */
export function useUpdateProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateProductPayload }) =>
      updateProduct(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCT_CATEGORIES_KEY });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to update product");
    },
  });
}

/**
 * Hook to toggle product active status.
 */
export function useToggleProductActiveMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => toggleProductActive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to update product visibility");
    },
  });
}

/**
 * Hook to delete a product.
 */
export function useDeleteProductMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCT_CATEGORIES_KEY });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to delete product");
    },
  });
}

/**
 * Hook to upload and convert single image to WebP via Sharp pipeline.
 */
export function useUploadProductImageMutation() {
  return useMutation({
    mutationFn: (file: File) => uploadProductImage(file),
  });
}

/**
 * Hook to upload multiple images (2 to 6) and convert all to WebP via Sharp pipeline.
 */
export function useUploadProductImagesMutation() {
  return useMutation({
    mutationFn: (files: File[]) => uploadProductImages(files),
  });
}

/**
 * Hook to bulk import products from CSV or Excel spreadsheet (Rule 1 & Rule 7).
 */
export function useImportProductsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => importProductsApi(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCT_CATEGORIES_KEY });
      queryClient.invalidateQueries({ queryKey: ["prices"] });
    },
  });
}

