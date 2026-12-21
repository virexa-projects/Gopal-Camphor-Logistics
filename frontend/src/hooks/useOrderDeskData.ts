import { useMemo } from "react";
import type { Coupon } from "@/lib/coupons";
import { matchAnyLocation } from "@/lib/price-resolver";
import { useWorkspaceData, type Product, type RegionalPrice, type Store } from "@/lib/workspace-data";
import { useAuthStore } from "@/store/useAuthStore";
import { useCouponsQuery } from "@/hooks/useCoupons";
import { useProductCategoriesQuery, useProductsQuery } from "@/hooks/useProducts";
import { useStoreFilterOptionsQuery, useStoresQuery } from "@/hooks/useStores";

type StoreRecord = {
  id?: string;
  _id?: string;
  code?: string;
  name: string;
  state: string;
  district: string;
  city: string;
  area?: string;
  address?: string;
  type: Store["type"];
  contactPhone: string;
  contactPhone2?: string;
  gst?: string;
  status: Store["status"];
  camphorDiscount?: number;
  otherDiscount?: number;
  otherProductDiscount?: number;
};

const FALLBACK_CATEGORIES = [
  "Camphor",
  "Borneal",
  "Pooja Powder",
  "Pooja Tablets",
  "Kumkum",
  "Rose Water",
  "Vibuthi",
  "Sambrani",
];

/** Resolves baseline GST pricing for a product line. */
export function resolveProductPrice(product: Product): RegionalPrice | undefined {
  if (product && typeof product.basicRate === "number") {
    return {
      id: product.id,
      productId: product.id,
      state: "All states",
      district: "All districts",
      agency: "All agencies",
      amount: product.basicRate,
      gstRate: typeof product.gstRate === "number" ? product.gstRate : 0,
    };
  }
  return undefined;
}

/**
 * Coordinates Order Desk catalog, store, category, and coupon queries with
 * lazy enabling on Step 1 so initial outlet selection loads fast (Rule 1 & Rule 7).
 */
export function useOrderDeskData({
  urlStoreId,
  needCatalogData,
  needCategories,
}: {
  urlStoreId?: string | undefined;
  needCatalogData: boolean;
  needCategories: boolean;
}) {
  const { products, prices, coupons, currentStaff, addOrder } = useWorkspaceData();
  const { user } = useAuthStore();
  const assignedState = (user?.state || "").trim();
  const assignedDistrict = (user?.district || "").trim();

  const productsQuery = useProductsQuery(
    { limit: 1000, status: "active" },
    { enabled: needCatalogData }
  );
  const categoriesQuery = useProductCategoriesQuery({ enabled: needCategories });
  const storesQuery = useStoresQuery({ limit: 1000, status: "active" });
  const filterOptionsQuery = useStoreFilterOptionsQuery();
  const couponsQuery = useCouponsQuery(
    { active: "true", limit: 200 },
    { enabled: needCatalogData }
  );

  const availableProducts: Product[] = useMemo(() => {
    const list = productsQuery.data?.data;
    if (list && Array.isArray(list) && list.length > 0) {
      return list.map((item) => ({
        id: item.id,
        name: item.name,
        code: item.code,
        productNo: item.productNo,
        description: item.description,
        category: item.category,
        unit: item.unit,
        pack: item.pack,
        basicRate: item.basicRate,
        gstRate: item.gstRate,
        image: item.image,
        active: item.active,
        ...(item.images ? { images: item.images } : {}),
      }));
    }
    return products.filter((product) => product.active);
  }, [productsQuery.data?.data, products]);

  const stores: Store[] = useMemo(() => {
    if (!storesQuery.isSuccess || !storesQuery.data?.data) return [];
    let list = storesQuery.data.data as StoreRecord[];
    if (assignedState) {
      list = list.filter((s) => matchAnyLocation(s.state, assignedState));
    }
    if (assignedDistrict) {
      list = list.filter((s) => matchAnyLocation(s.district, assignedDistrict));
    }
    // Guarantee a store linked from the URL stays visible even across territory filters
    if (urlStoreId) {
      const urlStore = (storesQuery.data.data as StoreRecord[]).find(
        (s) => (s.id || s._id) === urlStoreId
      );
      if (urlStore && !list.some((s) => (s.id || s._id) === (urlStore.id || urlStore._id))) {
        list = [urlStore, ...list];
      }
    }
    return list.map((item) => ({
      id: item.id || item._id || "",
      code: item.code,
      name: item.name,
      state: item.state,
      district: item.district,
      city: item.city,
      area: item.area || "",
      address: item.address || `${item.area || ""}, ${item.city}`,
      type: item.type,
      contactPhone: item.contactPhone,
      contactPhone2: item.contactPhone2,
      gst: item.gst,
      status: item.status,
      camphorDiscount: item.camphorDiscount ?? 0,
      otherDiscount: item.otherDiscount ?? item.otherProductDiscount ?? 0,
    }));
  }, [storesQuery.data?.data, storesQuery.isSuccess, assignedState, assignedDistrict, urlStoreId]);

  const filterStates = useMemo(
    () =>
      assignedState
        ? assignedState
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : filterOptionsQuery.data?.states,
    [assignedState, filterOptionsQuery.data?.states]
  );

  const categories = useMemo(() => {
    const dynamicCats = Array.from(
      new Set(
        availableProducts
          .map((p) => p.category?.trim())
          .filter((c): c is string => Boolean(c && c.length > 0))
      )
    ).sort((a, b) => a.localeCompare(b));

    if (dynamicCats.length > 0) return dynamicCats;

    const apiCategories = categoriesQuery.data?.data;
    if (apiCategories && Array.isArray(apiCategories) && apiCategories.length > 0) {
      return apiCategories
        .map((c) => c?.trim())
        .filter((c): c is string => Boolean(c && c.length > 0));
    }
    return FALLBACK_CATEGORIES;
  }, [availableProducts, categoriesQuery.data?.data]);

  const liveCoupons: Coupon[] = useMemo(() => {
    if (couponsQuery.isSuccess && Array.isArray(couponsQuery.data?.data)) {
      return couponsQuery.data.data.map((c) => ({
        id: c.id,
        code: c.code,
        title: c.title,
        minOrder: c.minOrder,
        maxOrder: c.maxOrder ?? null,
        type: c.type,
        value: c.value,
        maxDiscount: c.maxDiscount ?? null,
        validFrom: c.validFrom,
        validTill: c.validTill,
        agencies: c.agencies || [],
        active: c.active,
      }));
    }
    return couponsQuery.isError ? coupons : [];
  }, [couponsQuery.isSuccess, couponsQuery.isError, couponsQuery.data?.data, coupons]);

  return {
    assignedState,
    assignedDistrict,
    filterStates,
    availableProducts,
    stores,
    categories,
    liveCoupons,
    prices: prices || [],
    currentStaff,
    addOrder,
  };
}

