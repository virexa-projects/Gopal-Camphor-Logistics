import { priceDistrict, type RegionalPrice } from "@/lib/workspace-data";
import type { ProductItem } from "@/lib/product-api";

/**
 * Helper to generate and trigger download of Excel-compatible CSV for the product catalog.
 */
export function exportCatalogCsv(products: ProductItem[], prices: RegionalPrice[]): void {
  const rows = [
    ["Product", "Category", "Unit", "State", "District", "Agency", "Unit price (INR)", "GST %"],
    ...products.flatMap((product) => {
      const rules = prices.filter((price) => price.productId === product.id);
      return rules.map((price) => [
        product.name,
        product.category,
        product.unit,
        price.state,
        priceDistrict(price),
        price.agency,
        String(price.amount),
        String(price.gstRate),
      ]);
    }),
  ];

  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "camphor-product-catalog.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}
