/**
 * Product Photos Gallery Helper (Rule 1, Rule 9)
 * Returns a deduplicated array of non-empty image URLs for a product.
 */
export function productPhotos(product: { image: string; images?: string[] | undefined }): string[] {
  const additional = product.images ?? [];
  const all = [product.image, ...additional].filter((img) => Boolean(img && img.trim()));
  return Array.from(new Set(all));
}