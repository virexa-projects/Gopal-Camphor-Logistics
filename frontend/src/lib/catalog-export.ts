import type { RegionalPrice } from "@/lib/workspace-data";
import type { ProductItem } from "@/lib/product-api";

/**
 * Generates and triggers download of Excel-compatible CSV for the product catalog.
 * Strictly outputs the 5 standard headers: CODE, CATEGORY, PRODUCT, PACK, BASIC RATE.
 */
export function exportCatalogCsv(products: ProductItem[], prices: RegionalPrice[]): void {
  const rows = [
    ["CODE", "CATEGORY", "PRODUCT", "PACK", "BASIC RATE"],
    ...products.map((product) => {
      const priceRule =
        prices.find((p) => p.productId === product.id && p.state === "All states") ||
        prices.find((p) => p.productId === product.id);
      const basicRate = priceRule && priceRule.amount != null ? Number(priceRule.amount).toFixed(2) : "";

      return [
        product.code || "",
        product.category || "",
        product.name || "",
        product.pack || product.unit || "",
        basicRate,
      ];
    }),
  ];

  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "Gopal_Camphor_Pricing.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}
