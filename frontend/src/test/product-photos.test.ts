import { describe, expect, it } from "vitest";
import { productPhotos } from "@/lib/product-photos";
import camphorImage from "@/assets/product-camphor-tablets.jpg";

describe("productPhotos", () => {
  it("keeps older single-photo products usable", () => {
    expect(productPhotos({ image: "/custom-photo.jpg" })).toEqual(["/custom-photo.jpg"]);
  });
  it("keeps configured photos in order and removes duplicates and empty photos", () => {
    expect(productPhotos({ image: "/front.jpg", images: ["/back.jpg", "/front.jpg", ""] })).toEqual(["/front.jpg", "/back.jpg"]);
  });
  it("adds an alternate photo to the existing example product", () => {
    const photos = productPhotos({ image: camphorImage });
    expect(photos).toHaveLength(2);
    expect(photos[0]).toBe(camphorImage);
    expect(photos[1]).not.toBe(camphorImage);
  });
});