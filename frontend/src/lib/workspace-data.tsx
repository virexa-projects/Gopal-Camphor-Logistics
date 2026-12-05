import type { Coupon } from "@/lib/coupons";
import { nextOrderNumber, type Order } from "@/lib/orders";
import { createContext, useContext, useEffect, useMemo, useState, type Context, type ReactNode } from "react";
import { matchLocationName } from "@/lib/price-resolver";
import { resolveApiUrl } from "@/lib/config";

export type Product = {
  id: string;
  name: string;
  code?: string | undefined;
  productNo?: string | undefined;
  description: string;
  category: string;
  unit: string;
  pack?: string | undefined;
  basicRate?: number | undefined;
  gstRate?: number | undefined;
  image: string;
  images?: string[] | undefined;
  active: boolean;
};

export type Store = {
  id: string;
  name: string;
  code?: string | undefined;
  state: string;
  /** Used for district-wise pricing. Older outlets may not have one yet. */
  district?: string | undefined;
  city: string;
  area: string;
  address: string;
  contactPhone?: string | undefined;
  gst?: string | undefined;
  type?: ("agency" | "store") | undefined;
  status?: ("active" | "inactive") | undefined;
  camphorDiscount?: number | undefined;
  otherDiscount?: number | undefined;
  otherProductDiscount?: number | undefined;
};

export type RegionalPrice = {
  id: string;
  productId: string;
  state: string;
  /** "All districts" (or missing) means the price applies across the state. */
  district?: string;
  agency: string;
  amount: number;
  gstRate: number;
};

export type StaffMember = {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: StaffRole;
  agency: string;
  permissions: string[];
  status: StaffStatus;
};

export const STAFF_ROLES = ["Admin", "Marketing person"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type StaffStatus = "Active" | "Inactive";

export const STAFF_PERMISSIONS = [
  "Create orders",
  "Edit orders",
  "View catalog",
  "Manage products",
  "Manage pricing",
  "Manage stores",
  "Manage team",
] as const;

export const ROLE_PERMISSIONS: Record<StaffRole, string[]> = {
  Admin: [...STAFF_PERMISSIONS],
  "Marketing person": ["Create orders", "View catalog"],
};

export const ALL_DISTRICTS = "All districts";
export const ALL_AGENCIES = "All agencies";

export function priceDistrict(price: RegionalPrice) {
  return price.district?.trim() || ALL_DISTRICTS;
}

/**
 * Most specific rule wins: district+agency, district+all agencies,
 * all districts+agency, all districts+all agencies. Newest wins within a level.
 * Falls back to "All states" if no state-specific price exists.
 */
export function resolveProductPrice(
  prices: RegionalPrice[],
  productId: string,
  state: string,
  district: string | undefined,
  agency: string,
  productCode?: string,
) {
  if (!prices || !Array.isArray(prices) || prices.length === 0) return undefined;
  const outletDistrict = district?.trim() || "";

  const matchProd = (pricePid: string) => {
    const p = pricePid.trim().toLowerCase();
    return p === productId.trim().toLowerCase() || (productCode && p === productCode.trim().toLowerCase());
  };

  // 1. First search in prices matching the specific state (using phonetic & suffix-tolerant location match)
  const statePrices = prices
    .filter(
      (price) =>
        matchProd(price.productId) &&
        matchLocationName(price.state, state)
    )
    .reverse();

  const levels: Array<[string, string]> = [
    ...(outletDistrict ? ([[outletDistrict, agency], [outletDistrict, ALL_AGENCIES]] as Array<[string, string]>) : []),
    [ALL_DISTRICTS, agency],
    [ALL_DISTRICTS, ALL_AGENCIES],
  ];

  for (const [d, a] of levels) {
    const match = statePrices.find(
      (price) =>
        matchLocationName(priceDistrict(price), d) &&
        matchLocationName(price.agency || "", a)
    );
    if (match) return match;
  }

  // 2. If state was not "All states", fall back to "All states" baseline prices
  if (!matchLocationName(state, "all states")) {
    const allStatesPrices = prices
      .filter(
        (price) =>
          matchProd(price.productId) &&
          matchLocationName(price.state, "all states")
      )
      .reverse();

    for (const [d, a] of levels) {
      const match = allStatesPrices.find(
        (price) =>
          matchLocationName(priceDistrict(price), d) &&
          matchLocationName(price.agency || "", a)
      );
      if (match) return match;
    }
  }

  return undefined;
}

/** Finds another rule for the same product, state, district and agency. */
export function findDuplicatePrice(prices: RegionalPrice[], candidate: Omit<RegionalPrice, "id"> & { id?: string }) {
  const district = candidate.district?.trim() || ALL_DISTRICTS;
  return prices.find(
    (price) =>
      price.id !== candidate.id &&
      price.productId === candidate.productId &&
      price.state.trim().toLowerCase() === candidate.state.trim().toLowerCase() &&
      priceDistrict(price).toLowerCase() === district.toLowerCase() &&
      price.agency.trim().toLowerCase() === candidate.agency.trim().toLowerCase(),
  );
}

type WorkspaceContextValue = {
  products: Product[];
  stores: Store[];
  prices: RegionalPrice[];
  staff: StaffMember[];
  coupons: Coupon[];
  addCoupon: (coupon: Omit<Coupon, "id">) => void;
  updateCoupon: (coupon: Coupon) => void;
  deleteCoupon: (id: string) => void;
  orders: Order[];
  addOrder: (order: Omit<Order, "id" | "number" | "createdAt"> & { orderNumber?: string }) => Order;
  updateOrder: (order: Order) => void;
  deleteOrder: (id: string) => void;
  sessionReady: boolean;
  currentStaff: StaffMember | null;
  signIn: (staffId: string) => void;
  signOut: () => void;
  addProduct: (product: Omit<Product, "id">) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  addStore: (store: Omit<Store, "id">) => void;
  updateStore: (store: Store) => void;
  deleteStore: (id: string) => void;
  addPrice: (price: Omit<RegionalPrice, "id">) => void;
  updatePrice: (price: RegionalPrice) => void;
  deletePrice: (id: string) => void;
  addStaff: (person: Omit<StaffMember, "id">) => void;
  updateStaff: (person: StaffMember) => void;
  deleteStaff: (id: string) => void;
};

const STORAGE_KEY = "gopal-karpooram-workspace-v2";
const SESSION_KEY = "gopal-karpooram-preview-session";

const initialProducts: Product[] = [];

const initialStores: Store[] = [
  { id: "str-1001", name: "DMart Peelamedu", code: "STR-1001", city: "Coimbatore", state: "Tamil Nadu", area: "Peelamedu", district: "Coimbatore", address: "Avinashi Road, Near PSG Tech, Peelamedu, Coimbatore - 641004", contactPhone: "98765 11001", type: "store", status: "active" },
  { id: "str-1002", name: "Reliance Smart Bazaar", code: "STR-1002", city: "Chennai", state: "Tamil Nadu", area: "Velachery", district: "Chennai", address: "100 Feet Bypass Road, Velachery, Chennai - 600042", contactPhone: "98765 11002", type: "store", status: "active" },
  { id: "str-1003", name: "Sri Krishna Pooja Stores", code: "STR-1003", city: "Madurai", state: "Tamil Nadu", area: "Meenakshi Bazaar", district: "Madurai", address: "East Chithirai Street, Meenakshi Amman Temple Zone, Madurai - 625001", contactPhone: "98765 11003", type: "agency", status: "active" },
  { id: "str-1004", name: "Saravana Supermarket", code: "STR-1004", city: "Tiruppur", state: "Tamil Nadu", area: "Tiruppur North", district: "Tiruppur", address: "Kumaran Road, Near Railway Station, Tiruppur - 641601", contactPhone: "98765 11004", type: "agency", status: "active" },
  { id: "str-1005", name: "Nilgiris Supermarket", code: "STR-1005", city: "Bengaluru", state: "Karnataka", area: "Indiranagar", district: "Bengaluru Urban", address: "100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru - 560038", contactPhone: "98765 11005", type: "store", status: "active" },
  { id: "str-1006", name: "Malabar Pooja Mart", code: "STR-1006", city: "Kochi", state: "Kerala", area: "Edappally", district: "Ernakulam", address: "Toll Junction, Edappally, Kochi - 682024", contactPhone: "98765 11006", type: "agency", status: "active" },
  { id: "str-1007", name: "Sri Venkateswara Stores", code: "STR-1007", city: "Tirupati", state: "Andhra Pradesh", area: "Balaji Colony", district: "Chittoor", address: "Bhavani Nagar Main Road, Tirupati - 517501", contactPhone: "98765 11007", type: "agency", status: "active" },
  { id: "str-1008", name: "Jio Mart Wholesale", code: "STR-1008", city: "Salem", state: "Tamil Nadu", area: "Fairlands", district: "Salem", address: "Brindavan Road, Fairlands, Salem - 636016", contactPhone: "98765 11008", type: "store", status: "active" },
  { id: "str-1009", name: "Kovai Murugan Agency", code: "STR-1009", city: "Coimbatore", state: "Tamil Nadu", area: "Gandhipuram", district: "Coimbatore", address: "Cross Cut Road, Gandhipuram, Coimbatore - 641012", contactPhone: "98765 11009", type: "agency", status: "active" },
  { id: "str-1010", name: "Cauvery Pooja Emporium", code: "STR-1010", city: "Tiruchirappalli", state: "Tamil Nadu", area: "Srirangam", district: "Tiruchirappalli", address: "South Chithra Street, Srirangam, Trichy - 620006", contactPhone: "98765 11010", type: "agency", status: "active" },
];

const initialPrices: RegionalPrice[] = [];

const initialStaff: StaffMember[] = [];

/** Upgrades older saved team records to the two-role, Active/Inactive model. */
export function normalizeStaff(person: StaffMember): StaffMember {
  const oldRole = String(person.role ?? "");
  const role: StaffRole = oldRole === "Admin" || oldRole === "Administrator" || oldRole === "Owner" ? "Admin" : "Marketing person";
  const status: StaffStatus = String(person.status) === "Inactive" ? "Inactive" : "Active";
  return {
    ...person,
    role,
    status,
    phone: person.phone ?? "",
    password: person.password ?? "",
    permissions: Array.isArray(person.permissions) ? person.permissions : [...ROLE_PERMISSIONS[role]],
  };
}

type StoredWorkspace = {
  products: Product[];
  stores: Store[];
  prices: RegionalPrice[];
  staff: StaffMember[];
  coupons?: Coupon[];
  orders?: Order[];
};

function readWorkspace(): StoredWorkspace | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as Partial<StoredWorkspace>;
    if (
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.stores) ||
      !Array.isArray(parsed.prices) ||
      !Array.isArray(parsed.staff)
    ) {
      return null;
    }
    return parsed as StoredWorkspace;
  } catch {
    return null;
  }
}

// Reuse one context across hot reloads so the root provider and pages never hold different instances.
const contextStore = globalThis as typeof globalThis & {
  __gkWorkspaceContext?: Context<WorkspaceContextValue | null>;
};
const WorkspaceContext =
  contextStore.__gkWorkspaceContext ??
  (contextStore.__gkWorkspaceContext = createContext<WorkspaceContextValue | null>(null));

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState(initialProducts);
  const [stores, setStores] = useState<Store[]>(initialStores);
  const [prices, setPrices] = useState(initialPrices);
  const [staff, setStaff] = useState(initialStaff);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [currentStaffId, setCurrentStaffId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      // Clear legacy mock stores and prices from browser cache
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }

    const saved = readWorkspace();
    if (saved) {
      setProducts(saved.products);
      setStores([]);
      setPrices([]);
      setStaff(saved.staff.map(normalizeStaff));
      setCoupons(Array.isArray(saved.coupons) ? saved.coupons : []);
      setOrders(Array.isArray(saved.orders) ? saved.orders : []);
    } else {
      setStores([]);
      setPrices([]);
    }
    try {
      setCurrentStaffId(window.localStorage.getItem(SESSION_KEY));
    } catch {
      setCurrentStaffId(null);
    }
    setHydrated(true);

    // Live backend store sync via API (Rule 10)
    fetch(resolveApiUrl("/api/stores?limit=1000"), { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data && Array.isArray(json.data)) {
          const synced: Store[] = json.data.map((item: any) => ({
            id: item.id || item._id,
            name: item.name,
            state: item.state,
            district: item.district,
            city: item.city,
            area: item.area,
            address: item.address || `${item.area}, ${item.city}`,
            type: item.type,
          }));
          setStores(synced);
        }
      })
      .catch(() => {
        // Keep existing stores if offline or unauthenticated
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ products, stores, prices, staff, coupons, orders } satisfies StoredWorkspace),
      );
    } catch {
      // The working screen remains usable if this browser blocks local storage.
    }
  }, [hydrated, products, stores, prices, staff, coupons, orders]);

  const currentStaff = staff.find((person) => person.id === currentStaffId && person.status === "Active") ?? null;

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      orders,
      addOrder: (order) => {
        const num = order.orderNumber || nextOrderNumber(orders);
        const saved: Order = { ...order, id: crypto.randomUUID(), number: num, createdAt: new Date().toISOString() };
        setOrders((current) => [...current, saved]);
        return saved;
      },
      updateOrder: (order) => setOrders((current) => current.map((item) => (item.id === order.id ? order : item))),
      deleteOrder: (id) => setOrders((current) => current.filter((item) => item.id !== id)),
      sessionReady: hydrated,
      currentStaff,
      signIn: (staffId) => {
        setCurrentStaffId(staffId);
        try { window.localStorage.setItem(SESSION_KEY, staffId); } catch { /* preview only */ }
      },
      signOut: () => {
        setCurrentStaffId(null);
        try { window.localStorage.removeItem(SESSION_KEY); } catch { /* preview only */ }
      },
      products,
      stores,
      prices,
      staff,
      coupons,
      addCoupon: (coupon) => setCoupons((current) => [...current, { ...coupon, id: crypto.randomUUID() }]),
      updateCoupon: (coupon) => setCoupons((current) => current.map((item) => (item.id === coupon.id ? coupon : item))),
      deleteCoupon: (id) => setCoupons((current) => current.filter((item) => item.id !== id)),
      addProduct: (product) => {
        const id = crypto.randomUUID();
        setProducts((current) => [...current, { ...product, id }]);
        setPrices((current) => [
          ...current,
          { id: crypto.randomUUID(), productId: id, state: "", agency: "All agencies", amount: 0, gstRate: 0 },
        ]);
      },
      updateProduct: (product) =>
        setProducts((current) => current.map((item) => (item.id === product.id ? product : item))),
      deleteProduct: (id) => {
        setProducts((current) => current.filter((item) => item.id !== id));
        setPrices((current) => current.filter((item) => item.productId !== id));
      },
      addStore: (store) => setStores((current) => [...current, { ...store, id: crypto.randomUUID() }]),
      updateStore: (store) =>
        setStores((current) => current.map((item) => (item.id === store.id ? store : item))),
      deleteStore: (id) => setStores((current) => current.filter((item) => item.id !== id)),
      addPrice: (price) => setPrices((current) => [...current, { ...price, id: crypto.randomUUID() }]),
      updatePrice: (price) => setPrices((current) => current.map((item) => item.id === price.id ? price : item)),
      deletePrice: (id) => setPrices((current) => current.filter((item) => item.id !== id)),
      addStaff: (person) =>
        setStaff((current) => [...current, { ...person, id: crypto.randomUUID() }]),
      updateStaff: (person) =>
        setStaff((current) => current.map((item) => (item.id === person.id ? person : item))),
      deleteStaff: (id) => setStaff((current) => current.filter((item) => item.id !== id)),
    }),
    [products, stores, prices, staff, coupons, orders, hydrated, currentStaff],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspaceData() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Workspace data must be used inside WorkspaceProvider.");
  return value;
}


export const sampleProductImages = [
  { label: "Pouch Pack", src: "/uploads/products/gk-prd-02.webp" },
  { label: "Numbered Series", src: "/uploads/products/gk-prd-10.webp" },
  { label: "Tablets Bottle", src: "/uploads/products/gk-prd-18.webp" },
  { label: "Pure Bhimseni", src: "/uploads/products/gk-prd-23.webp" },
];

export function formatRupees(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}