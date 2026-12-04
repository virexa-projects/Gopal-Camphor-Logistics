import type { Product, Store, RegionalPrice } from "@/lib/workspace-data";

export interface ResolveStoreProductPriceOptions {
  product: Product;
  outlet?: Store | null | undefined;
  livePrices: RegionalPrice[];
  agency?: string | undefined;
  state?: string | undefined;
  district?: string | undefined;
  storeName?: string | undefined;
  assignedState?: string | undefined;
  assignedDistrict?: string | undefined;
}

/**
 * Normalizes and compares geographic location strings (State, District, City).
 * Handles case-insensitivity, trailing 'district'/'state', whitespace,
 * and common Indian transliteration variations (e.g., 'andra' vs 'andhra', 'chitor' vs 'chittoor').
 */
export function matchLocationName(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const s1 = a.trim().toLowerCase();
  const s2 = b.trim().toLowerCase();
  if (s1 === s2) return true;

  const isAll1 = s1 === "all" || s1 === "all districts" || s1 === "all states" || s1 === "all agencies";
  const isAll2 = s2 === "all" || s2 === "all districts" || s2 === "all states" || s2 === "all agencies";
  if (isAll1 && isAll2) return true;

  const clean1 = s1.replace(/\s*(district|dist\.?|state)\s*$/i, "").replace(/[^a-z0-9]/g, "");
  const clean2 = s2.replace(/\s*(district|dist\.?|state)\s*$/i, "").replace(/[^a-z0-9]/g, "");
  if (!clean1 || !clean2) return false;
  if (clean1 === clean2) return true;

  if (clean1.length >= 3 && clean2.length >= 3) {
    if (clean1.includes(clean2) || clean2.includes(clean1)) return true;
    // Lenient phonetic collapse (e.g. 'andhrapradesh' -> 'andrapradesh', 'chittoor' -> 'chitor')
    const ph1 = clean1.replace(/h/g, "").replace(/(.)\1+/g, "$1");
    const ph2 = clean2.replace(/h/g, "").replace(/(.)\1+/g, "$1");
    if (ph1 === ph2) return true;
  }
  return false;
}

/**
 * Checks if a location matches any item in a target list (supports comma-separated string or array).
 */
export function matchAnyLocation(loc?: string, targets?: string | string[]): boolean {
  if (!loc || !targets) return false;
  const list = Array.isArray(targets)
    ? targets
    : targets.split(",").map((s) => s.trim()).filter(Boolean);
  return list.some((t) => matchLocationName(loc, t));
}

/**
 * Checks if a pricing rule agency matches a target store/agency name or type.
 */
function matchAgencyRule(priceAgency: string | undefined, targetAgency: string | undefined): boolean {
  const p = (priceAgency || "All agencies").trim().toLowerCase();
  const t = (targetAgency || "").trim().toLowerCase();
  if (p === t) return true;
  if (p === "all agencies" || p === "all") return t === "all agencies" || t === "all" || !t;
  const cleanP = p.replace(/[^a-z0-9]/g, "");
  const cleanT = t.replace(/[^a-z0-9]/g, "");
  return cleanP === cleanT || cleanP.includes(cleanT) || cleanT.includes(cleanP);
}

/**
 * Checks if a price rule's productId matches the target product (by MongoDB _id, id, code, or name).
 */
function matchProduct(priceProductId?: string, product?: Product): boolean {
  if (!priceProductId || !product) return false;
  const pId = priceProductId.trim().toLowerCase();
  if (product.id && pId === product.id.trim().toLowerCase()) return true;
  if (product.code && pId === product.code.trim().toLowerCase()) return true;
  if (product.name && pId === product.name.trim().toLowerCase()) return true;
  return false;
}

/**
 * Hierarchical price resolver with scoring system (Rule 1, Rule 9, Rule 10):
 * Priority:
 * 1. Specific store name in district & state (Score 100)
 * 2. Specific store name in any district of state (Score 80)
 * 3. Outlet type/agency in district (Score 70)
 * 4. Outlet type/agency in any district of state (Score 60)
 * 5. District-wide for all agencies (Score 50)
 * 6. State-wide for all agencies (Score 40)
 * 7. User assigned territory match (Score 30)
 * 8. Fallback to 'All states' baseline (Score 10)
 */
export function resolveStoreProductPrice({
  product,
  outlet,
  livePrices = [],
  agency,
  state,
  district,
  storeName,
  assignedState,
  assignedDistrict,
}: ResolveStoreProductPriceOptions): RegionalPrice | undefined {
  // If product has a direct basicRate configured, use it directly (Rule 1 & Rule 9)
  if (product && typeof product.basicRate === "number" && product.basicRate > 0) {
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

  if (!livePrices || !Array.isArray(livePrices) || livePrices.length === 0) return undefined;

  // Candidate product prices from database
  const productPrices = livePrices.filter((p) => matchProduct(p.productId, product));
  if (productPrices.length === 0) return undefined;

  // Resolve target locations
  const targetState = outlet?.state || state || "";
  const targetDistrict = outlet?.district || district || "";
  const targetStoreName = outlet?.name || storeName || "";
  const targetType = agency || (outlet?.type?.toLowerCase() === "store" ? "Store" : "Agency");

  let bestPrice: RegionalPrice | undefined;
  let bestScore = -1;

  for (const price of productPrices) {
    let score = -1;
    const priceState = price.state || "";
    const priceDist = price.district || "All districts";
    const priceAgency = price.agency || "All agencies";

    const isAllStates = matchLocationName(priceState, "All states");
    const isAllDistricts = matchLocationName(priceDist, "All districts");
    const isAllAgencies = matchLocationName(priceAgency, "All agencies");

    const matchesState = targetState && matchLocationName(priceState, targetState);
    const matchesDist = targetDistrict && matchLocationName(priceDist, targetDistrict);
    const matchesAssignedState = assignedState && matchAnyLocation(priceState, assignedState);
    const matchesAssignedDistrict = assignedDistrict && matchAnyLocation(priceDist, assignedDistrict);

    if (matchesState) {
      if (matchesDist) {
        if (targetStoreName && matchAgencyRule(priceAgency, targetStoreName)) {
          score = 100; // Exact store in district
        } else if (matchAgencyRule(priceAgency, targetType)) {
          score = 70; // Outlet type in district
        } else if (isAllAgencies) {
          score = 50; // District-wide all agencies
        }
      } else if (isAllDistricts) {
        if (targetStoreName && matchAgencyRule(priceAgency, targetStoreName)) {
          score = 80; // Exact store state-wide
        } else if (matchAgencyRule(priceAgency, targetType)) {
          score = 60; // Outlet type state-wide
        } else if (isAllAgencies) {
          score = 40; // State-wide all agencies
        }
      }
    } else if (matchesAssignedState) {
      if (matchesAssignedDistrict && isAllAgencies) {
        score = 30; // Assigned territory match
      } else if (isAllDistricts && isAllAgencies) {
        score = 25; // Assigned state all districts
      }
    } else if (isAllStates && isAllDistricts && isAllAgencies) {
      score = 10; // Baseline all states fallback
    }

    if (score > bestScore) {
      bestScore = score;
      bestPrice = price;
    }
  }

  return bestPrice;
}
