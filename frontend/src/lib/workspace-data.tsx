import camphorImage from "@/assets/product-camphor-tablets.jpg";
import cottonImage from "@/assets/product-cotton-wicks.jpg";
import incenseImage from "@/assets/product-incense-sticks.jpg";
import oilImage from "@/assets/product-pooja-oil.jpg";
import type { Coupon } from "@/lib/coupons";
import type { Expense } from "@/lib/expenses";
import { nextOrderNumber, type Order } from "@/lib/orders";
import { createContext, useContext, useEffect, useMemo, useState, type Context, type ReactNode } from "react";

export type Product = {
  id: string;
  name: string;
  description: string;
  category: string;
  unit: string;
  image: string;
  images?: string[];
  active: boolean;
};

export type Store = {
  id: string;
  city: string;
  state: string;
  name: string;
  area: string;
  address: string;
  /** Used for district-wise pricing. Older outlets may not have one yet. */
  district?: string;
  type?: "retail" | "store";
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
  "Edit expenses",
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
 * Never falls back to another agency's or state's price.
 */
export function resolveProductPrice(
  prices: RegionalPrice[],
  productId: string,
  state: string,
  district: string | undefined,
  agency: string,
) {
  const newestFirst = prices.filter((price) => price.productId === productId && price.state === state).reverse();
  const outletDistrict = district?.trim();
  const levels: Array<[string, string]> = [
    ...(outletDistrict ? ([[outletDistrict, agency], [outletDistrict, ALL_AGENCIES]] as Array<[string, string]>) : []),
    [ALL_DISTRICTS, agency],
    [ALL_DISTRICTS, ALL_AGENCIES],
  ];
  for (const [d, a] of levels) {
    const match = newestFirst.find((price) => priceDistrict(price) === d && price.agency === a);
    if (match) return match;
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
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, "id" | "createdAt">) => void;
  updateExpense: (expense: Expense) => void;
  deleteExpense: (id: string) => void;
  orders: Order[];
  addOrder: (order: Omit<Order, "id" | "number" | "createdAt">) => Order;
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

const STORAGE_KEY = "gopal-karpooram-workspace-demo-v1";
const SESSION_KEY = "gopal-karpooram-preview-session";

const initialProducts: Product[] = [
  {
    id: "demo-camphor",
    name: "Camphor tablets",
    description: "Pure camphor · devotional use",
    category: "Camphor",
    unit: "1 jar",
    image: camphorImage,
    active: true,
  },
  {
    id: "demo-incense",
    name: "Incense sticks",
    description: "Daily pooja · assorted fragrance",
    category: "Incense",
    unit: "1 box",
    image: incenseImage,
    active: true,
  },
  {
    id: "demo-oil",
    name: "Pooja oil",
    description: "Traditional lamp oil",
    category: "Pooja essentials",
    unit: "500 ml",
    image: oilImage,
    active: true,
  },
  {
    id: "demo-wicks",
    name: "Cotton wicks",
    description: "Hand-rolled cotton · daily use",
    category: "Pooja essentials",
    unit: "1 pack",
    image: cottonImage,
    active: true,
  },
];

const initialStores: Store[] = [
  {
    id: "demo-store-cbe",
    city: "Coimbatore",
    state: "Tamil Nadu",
    name: "DMart",
    area: "Peelamedu",
    address: "Illustrative outlet · Peelamedu, Coimbatore",
    district: "Coimbatore",
  },
  {
    id: "demo-store-che",
    city: "Chennai",
    state: "Tamil Nadu",
    name: "DMart",
    area: "Velachery",
    address: "Illustrative outlet · Velachery, Chennai",
    district: "Chennai",
  },
  {
    id: "demo-store-tir",
    city: "Tiruppur",
    state: "Tamil Nadu",
    name: "Local retail store",
    area: "Tiruppur North",
    address: "Illustrative outlet · Tiruppur North",
    district: "Tiruppur",
  },
];

const initialPrices: RegionalPrice[] = initialProducts.map((product) => ({
  id: `demo-price-${product.id}`,
  productId: product.id,
  state: "Tamil Nadu",
  district: ALL_DISTRICTS,
  agency: "All agencies",
  amount: { "demo-camphor": 180, "demo-incense": 95, "demo-oil": 120, "demo-wicks": 45 }[
    product.id as "demo-camphor" | "demo-incense" | "demo-oil" | "demo-wicks"
  ] ?? 0,
  gstRate: 0,
}));

const initialStaff: StaffMember[] = [
  {
    id: "demo-team-owner",
    name: "Workspace owner",
    email: "owner@example.test",
    phone: "",
    password: "",
    role: "Admin",
    agency: "All agencies",
    permissions: [...STAFF_PERMISSIONS],
    status: "Active",
  },
  {
    id: "demo-team-field",
    name: "Field sales · sample",
    email: "field@example.test",
    phone: "",
    password: "",
    role: "Marketing person",
    agency: "Coimbatore agency",
    permissions: ["Create orders", "View catalog"],
    status: "Active",
  },
];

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
    permissions: Array.isArray(person.permissions)
      ? role === "Admin" && !person.permissions.includes("Edit expenses")
        ? [...person.permissions, "Edit expenses"]
        : person.permissions
      : [...ROLE_PERMISSIONS[role]],
  };
}

type StoredWorkspace = {
  products: Product[];
  stores: Store[];
  prices: RegionalPrice[];
  staff: StaffMember[];
  coupons?: Coupon[];
  expenses?: Expense[];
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
  const [stores, setStores] = useState(initialStores);
  const [prices, setPrices] = useState(initialPrices);
  const [staff, setStaff] = useState(initialStaff);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [currentStaffId, setCurrentStaffId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = readWorkspace();
    if (saved) {
      setProducts(saved.products);
      setStores(saved.stores);
      setPrices(saved.prices);
      setStaff(saved.staff.map(normalizeStaff));
      setCoupons(Array.isArray(saved.coupons) ? saved.coupons : []);
      setExpenses(Array.isArray(saved.expenses) ? saved.expenses : []);
      setOrders(Array.isArray(saved.orders) ? saved.orders : []);
    }
    try {
      setCurrentStaffId(window.localStorage.getItem(SESSION_KEY));
    } catch {
      setCurrentStaffId(null);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ products, stores, prices, staff, coupons, expenses, orders } satisfies StoredWorkspace),
      );
    } catch {
      // The working screen remains usable if this browser blocks local storage.
    }
  }, [hydrated, products, stores, prices, staff, coupons, expenses, orders]);

  const currentStaff = staff.find((person) => person.id === currentStaffId && person.status === "Active") ?? null;

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      expenses,
      addExpense: (expense) =>
        setExpenses((current) => [...current, { ...expense, id: crypto.randomUUID(), createdAt: new Date().toISOString() }]),
      updateExpense: (expense) => setExpenses((current) => current.map((item) => (item.id === expense.id ? expense : item))),
      deleteExpense: (id) => setExpenses((current) => current.filter((item) => item.id !== id)),
      orders,
      addOrder: (order) => {
        const saved: Order = { ...order, id: crypto.randomUUID(), number: nextOrderNumber(orders), createdAt: new Date().toISOString() };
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
          { id: crypto.randomUUID(), productId: id, state: "Tamil Nadu", agency: "All agencies", amount: 0, gstRate: 0 },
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
    [products, stores, prices, staff, coupons, expenses, orders, hydrated, currentStaff],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspaceData() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Workspace data must be used inside WorkspaceProvider.");
  return value;
}

export const sampleCities = ["Coimbatore", "Chennai", "Tiruppur"];
export const sampleAgencies = ["All agencies", "Coimbatore agency", "Chennai agency", "Tiruppur agency"];
export const sampleStates = ["Tamil Nadu", "Kerala", "Karnataka"];
export const sampleProductImages = [
  { label: "Camphor", src: camphorImage },
  { label: "Incense", src: incenseImage },
  { label: "Pooja oil", src: oilImage },
  { label: "Cotton wicks", src: cottonImage },
];

export function formatRupees(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}