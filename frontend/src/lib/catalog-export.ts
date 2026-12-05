import type { ProductItem } from "@/lib/product-api";

/**
 * Generates and triggers download of Excel-compatible CSV for the product catalog.
 * Outputs standard headers: CODE, CATEGORY, PRODUCT, PACK, BASIC RATE, GST.
 */
export function exportCatalogCsv(products: ProductItem[]): void {
  const rows = [
    ["CODE", "CATEGORY", "PRODUCT", "PRODUCT NO", "PACK", "BASIC RATE", "GST"],
    ...products.map((product) => {
      const basicRate = typeof product.basicRate === "number" ? product.basicRate.toFixed(2) : "0.00";
      const gstRate = typeof product.gstRate === "number" ? product.gstRate.toString() : "0";

      return [
        product.code || "",
        product.category || "",
        product.name || "",
        product.productNo || "",
        product.pack || product.unit || "",
        basicRate,
        gstRate,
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
