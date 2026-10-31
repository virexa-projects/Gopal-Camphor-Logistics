import { Order, IOrderLine, OrderStatus } from "../models/order.model.js";
import { Product } from "../models/product.model.js";
import { Store } from "../models/store.model.js";
import { User } from "../models/user.model.js";

/**
 * City GPS coordinates for high-accuracy Proof of Visit (Rule 1 & Rule 9).
 */
const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  coimbatore: { lat: 11.016844, lng: 76.955832 },
  chennai: { lat: 13.08268, lng: 80.270718 },
  madurai: { lat: 9.925201, lng: 78.119775 },
  salem: { lat: 11.664325, lng: 78.146011 },
  tiruchirappalli: { lat: 10.790483, lng: 78.704673 },
  tiruppur: { lat: 11.108524, lng: 77.341066 },
  bengaluru: { lat: 12.971599, lng: 77.594566 },
  kochi: { lat: 9.931233, lng: 76.267303 },
  tirupati: { lat: 13.628756, lng: 79.419179 },
};

/**
 * Returns a recent date string (YYYY-MM-DD) and a Date object.
 * Ensures orders are distributed across current month and recent days (Rule 9).
 */
function getRecentDate(daysAgo: number): { dateStr: string; dateObj: Date } {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(9 + (daysAgo % 9), (daysAgo * 13) % 60, 0, 0);
  const dateStr = d.toISOString().slice(0, 10);
  return { dateStr, dateObj: d };
}

/**
 * Seeds a comprehensive, realistic set of mock field sales orders (Rule 1, Rule 9, Rule 10).
 * Connects directly to seeded products, stores, users, and regional prices.
 */
export async function seedMockOrders(): Promise<number> {
  // Fetch required reference entities from database
  const products = await Product.find({ active: true }).lean();
  const stores = await Store.find({ status: "active" }).lean();
  const users = await User.find({ status: "active" }).lean();

  if (products.length === 0 || stores.length === 0 || users.length === 0) {
    console.warn("⚠️ Cannot seed orders: Products, Stores, or Users missing from DB.");
    return 0;
  }

  // Marketing staff who visit field stores
  const marketingStaff = users.filter((u) => u.role === "marketing" || u.role === "admin");
  const adminApprover = users.find((u) => u.role === "admin")?.name || "Ragu Admin";

  // Clean previous mock orders for idempotent fresh seed
  await Order.deleteMany({});

  // Defined mock order templates with varying statuses, quantities and discounts
  const orderTemplates: Array<{
    daysAgo: number;
    storeIdx: number;
    staffIdx: number;
    prodIndices: Array<{ idx: number; qty: number; unitPrice?: number; gstRate: number }>;
    coupon?: { code: string; title: string; type: "percent" | "flat"; value: number; maxDiscount?: number };
    status: OrderStatus;
    remark: string;
    rejectionReason?: string;
  }> = [
    {
      daysAgo: 0, // Today
      storeIdx: 0, // DMart Peelamedu
      staffIdx: 0, // Ramesh Kumar
      prodIndices: [
        { idx: 0, qty: 10, gstRate: 18 },
        { idx: 1, qty: 5, gstRate: 18 },
        { idx: 3, qty: 20, gstRate: 12 },
      ],
      coupon: { code: "GOPAL10", title: "10% Festive Off", type: "percent", value: 10, maxDiscount: 500 },
      status: "pending",
      remark: "Urgent delivery needed for upcoming weekend festival rush.",
    },
    {
      daysAgo: 0, // Today
      storeIdx: 2, // Sri Krishna Pooja Stores, Madurai
      staffIdx: 1, // Priya Sundaram
      prodIndices: [
        { idx: 1, qty: 12, gstRate: 18 },
        { idx: 2, qty: 8, gstRate: 18 },
        { idx: 5, qty: 15, gstRate: 12 },
      ],
      status: "pending",
      remark: "Wholesale stock order placed directly at temple bazaar counter.",
    },
    {
      daysAgo: 1, // Yesterday
      storeIdx: 1, // Reliance Smart Bazaar, Chennai
      staffIdx: 1, // Priya Sundaram
      prodIndices: [
        { idx: 0, qty: 25, gstRate: 18 },
        { idx: 4, qty: 30, gstRate: 12 },
        { idx: 6, qty: 15, gstRate: 5 },
      ],
      coupon: { code: "FESTIVE500", title: "Flat ₹500 Discount", type: "flat", value: 500 },
      status: "approved",
      remark: "Monthly scheduled corporate retail replenishment.",
    },
    {
      daysAgo: 1, // Yesterday
      storeIdx: 3, // Saravana Supermarket, Tiruppur
      staffIdx: 0, // Ramesh Kumar
      prodIndices: [
        { idx: 2, qty: 15, gstRate: 18 },
        { idx: 3, qty: 40, gstRate: 12 },
        { idx: 7, qty: 50, gstRate: 0 },
      ],
      status: "approved",
      remark: "Regular restocking order for cotton wicks and camphor cubes.",
    },
    {
      daysAgo: 2,
      storeIdx: 4, // Nilgiris Supermarket, Bengaluru
      staffIdx: 0, // Ramesh Kumar
      prodIndices: [
        { idx: 0, qty: 12, gstRate: 18 },
        { idx: 1, qty: 8, gstRate: 18 },
      ],
      status: "processing",
      remark: "Inter-state dispatch from central warehouse required.",
    },
    {
      daysAgo: 3,
      storeIdx: 5, // Malabar Pooja Mart, Kochi
      staffIdx: 1, // Priya Sundaram
      prodIndices: [
        { idx: 5, qty: 20, gstRate: 12 },
        { idx: 6, qty: 10, gstRate: 5 },
      ],
      coupon: { code: "WELCOME100", title: "Flat ₹100 Welcome Discount", type: "flat", value: 100 },
      status: "completed",
      remark: "Delivered and verified by store manager.",
    },
    {
      daysAgo: 4,
      storeIdx: 6, // Sri Venkateswara Stores, Tirupati
      staffIdx: 0, // Ramesh Kumar
      prodIndices: [
        { idx: 0, qty: 30, gstRate: 18 },
        { idx: 1, qty: 15, gstRate: 18 },
        { idx: 3, qty: 25, gstRate: 12 },
      ],
      status: "completed",
      remark: "High pilgrimage volume season requirement.",
    },
    {
      daysAgo: 5,
      storeIdx: 7, // Jio Mart Wholesale, Salem
      staffIdx: 1, // Priya Sundaram
      prodIndices: [
        { idx: 2, qty: 10, gstRate: 18 },
        { idx: 7, qty: 40, gstRate: 0 },
      ],
      status: "pending",
      remark: "Awaiting credit approval from accounts team.",
    },
    {
      daysAgo: 6,
      storeIdx: 8, // Kovai Murugan Agency, Coimbatore
      staffIdx: 0, // Ramesh Kumar
      prodIndices: [
        { idx: 0, qty: 20, gstRate: 18 },
        { idx: 4, qty: 15, gstRate: 12 },
      ],
      status: "rejected",
      remark: "Store requested cancellation due to surplus existing inventory.",
      rejectionReason: "Agency overstocked; order cancelled per customer request.",
    },
    {
      daysAgo: 7,
      storeIdx: 9, // Cauvery Pooja Emporium, Trichy
      staffIdx: 1, // Priya Sundaram
      prodIndices: [
        { idx: 1, qty: 6, gstRate: 18 },
        { idx: 3, qty: 18, gstRate: 12 },
        { idx: 6, qty: 8, gstRate: 5 },
      ],
      status: "completed",
      remark: "Special temple festival order, successfully fulfilled.",
    },
    {
      daysAgo: 8,
      storeIdx: 0, // DMart Peelamedu
      staffIdx: 0, // Ramesh Kumar
      prodIndices: [
        { idx: 2, qty: 14, gstRate: 18 },
        { idx: 5, qty: 12, gstRate: 12 },
      ],
      status: "approved",
      remark: "Bi-weekly regular shipment.",
    },
    {
      daysAgo: 10,
      storeIdx: 2, // Sri Krishna Pooja Stores, Madurai
      staffIdx: 1, // Priya Sundaram
      prodIndices: [
        { idx: 0, qty: 15, gstRate: 18 },
        { idx: 6, qty: 12, gstRate: 5 },
      ],
      status: "completed",
      remark: "Completed and paid via RTGS.",
    },
  ];

  let orderCount = 0;

  for (let i = 0; i < orderTemplates.length; i++) {
    const t = orderTemplates[i]!;
    const store = stores[t.storeIdx % stores.length]!;
    const staff = marketingStaff[t.staffIdx % marketingStaff.length]!;
    const { dateStr, dateObj } = getRecentDate(t.daysAgo);
    const orderNumber = `GK-${String(i + 1).padStart(4, "0")}`;

    // Resolve accurate order line items
    const lines: IOrderLine[] = [];
    let subtotal = 0;
    let unroundedGst = 0;

    for (const pItem of t.prodIndices) {
      const prod = products[pItem.idx % products.length]!;
      const unitPrice = pItem.unitPrice || (prod as any).basePrice || 180;
      const lineTotal = Math.round(unitPrice * pItem.qty * 100) / 100;
      const gstRate = pItem.gstRate;

      lines.push({
        productId: prod._id.toString(),
        code: prod.code,
        name: prod.name,
        unit: prod.unit,
        quantity: pItem.qty,
        unitPrice,
        gstRate,
        lineTotal,
      });

      subtotal += lineTotal;
      unroundedGst += lineTotal * (gstRate / 100);
    }

    subtotal = Math.round(subtotal * 100) / 100;

    // Calculate coupon & discount
    let discount = 0;
    let discountDetails: any = undefined;

    if (t.coupon) {
      const rawDiscount =
        t.coupon.type === "percent"
          ? (subtotal * t.coupon.value) / 100
          : t.coupon.value;
      const capped = t.coupon.maxDiscount ? Math.min(rawDiscount, t.coupon.maxDiscount) : rawDiscount;
      discount = Math.round(Math.min(capped, subtotal) * 100) / 100;

      discountDetails = {
        code: t.coupon.code,
        title: t.coupon.title,
        type: t.coupon.type,
        value: t.coupon.value,
        amount: discount,
        subtotalBeforeDiscount: subtotal,
        netSubtotal: Math.round((subtotal - discount) * 100) / 100,
        appliedAt: dateObj.toISOString(),
      };
    }

    const gstAfterDiscount = subtotal > 0 ? unroundedGst * (1 - discount / subtotal) : 0;
    const total = Math.round((subtotal - discount + gstAfterDiscount) * 100) / 100;
    const gstRounded = Math.round(gstAfterDiscount * 100) / 100;

    // Resolve GPS coordinates for Store Proof of Visit
    const cityKey = (store.city || "coimbatore").toLowerCase().trim();
    const coords = CITY_COORDINATES[cityKey] || { lat: 11.016844, lng: 76.955832 };

    await Order.create({
      orderNumber,
      staffId: staff.staffId || `STF-${String(staff._id).slice(-4).toUpperCase()}`,
      staffName: staff.name,
      date: dateStr,
      storeId: store._id.toString(),
      storeName: store.name,
      state: store.state,
      district: store.district,
      city: store.city,
      area: store.area,
      agency: store.type === "agency" ? store.name : "All agencies",
      lines,
      subtotal,
      discount,
      gst: gstRounded,
      total,
      couponCode: t.coupon?.code,
      couponTitle: t.coupon?.title,
      discountType: t.coupon?.type,
      discountValue: t.coupon?.value,
      discountDetails,
      remark: t.remark,
      status: t.status,
      approvedBy: t.status === "approved" || t.status === "completed" ? adminApprover : undefined,
      approvedAt: t.status === "approved" || t.status === "completed" ? dateObj : undefined,
      rejectionReason: t.rejectionReason,
      visitLocation: `${store.name}, ${store.area ? `${store.area}, ` : ""}${store.city}`,
      latitude: coords.lat,
      longitude: coords.lng,
      accuracy: 14,
      mapsUrl: `https://www.google.com/maps?q=${coords.lat},${coords.lng}`,
      createdAt: dateObj,
      updatedAt: dateObj,
    });

    orderCount++;
  }

  return orderCount;
}
