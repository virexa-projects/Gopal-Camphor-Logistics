import camphorImage from "@/assets/product-camphor-tablets.jpg";
import incenseImage from "@/assets/product-incense-sticks.jpg";
import oilImage from "@/assets/product-pooja-oil.jpg";
import cottonImage from "@/assets/product-cotton-wicks.jpg";
import camphorDetail from "@/assets/product-camphor-detail.jpg";
import incenseDetail from "@/assets/product-incense-detail.jpg";
import oilDetail from "@/assets/product-oil-detail.jpg";
import cottonDetail from "@/assets/product-wicks-detail.jpg";

const exampleDetails: Record<string, string> = {
  [camphorImage]: camphorDetail,
  [incenseImage]: incenseDetail,
  [oilImage]: oilDetail,
  [cottonImage]: cottonDetail,
};

export function productPhotos(product: { image: string; images?: string[] | undefined }) {
  const additional = product.images ?? [exampleDetails[product.image] ?? ""];
  return Array.from(new Set([product.image, ...additional].filter((image) => image.trim())));
}