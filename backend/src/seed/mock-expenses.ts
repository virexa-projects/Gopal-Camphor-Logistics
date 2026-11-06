import { Expense, ExpenseType, ExpenseStatus } from "../models/expense.model.js";
import { User } from "../models/user.model.js";

/**
 * Returns a recent date string (YYYY-MM-DD) and a Date object.
 * Keeps expenses distributed within the current month so Admin Expenses table shows them by default (Rule 9).
 */
function getRecentDate(daysAgo: number): { dateStr: string; dateObj: Date } {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(8 + (daysAgo % 10), (daysAgo * 19) % 60, 0, 0);
  const dateStr = d.toISOString().slice(0, 10);
  return { dateStr, dateObj: d };
}

// Authentic sample receipt photos for bill preview inspection modal
const RECEIPT_PHOTOS = {
  petrol: "https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=600&q=80",
  food: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=600&q=80",
  other: "https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=600&q=80",
};

/**
 * Seeds a comprehensive, realistic set of field marketing and operational expenses (Rule 1, Rule 9, Rule 10).
 */
export async function seedMockExpenses(): Promise<number> {
  const users = await User.find({ status: "active" }).lean();
  if (users.length === 0) {
    console.warn("⚠️ Cannot seed expenses: Users missing from DB.");
    return 0;
  }

  const ramesh = users.find((u) => u.phone === "9876543211") || users[2] || users[0]!;
  const priya = users.find((u) => u.phone === "9876543212") || users[3] || users[0]!;
  const anand = users.find((u) => u.phone === "9876543213") || users[4] || users[0]!;
  const adminApprover = users.find((u) => u.role === "admin")?.name || "Ragu Admin";

  // Clean previous mock expenses for idempotent fresh seed
  await Expense.deleteMany({});

  const expenseTemplates: Array<{
    daysAgo: number;
    staff: any;
    type: ExpenseType;
    amount: number;
    remark: string;
    photoKey: "petrol" | "food" | "other";
    status: ExpenseStatus;
    rejectionReason?: string;
  }> = [
    {
      daysAgo: 0, // Today
      staff: ramesh,
      type: "Petrol",
      amount: 450,
      remark: "Field travel fuel from Coimbatore Peelamedu to Pollachi temple retail outlets.",
      photoKey: "petrol",
      status: "pending",
    },
    {
      daysAgo: 0, // Today
      staff: priya,
      type: "Tea / food",
      amount: 220,
      remark: "Client refreshments & tea meeting with Chennai Velachery supermarket buyers.",
      photoKey: "food",
      status: "pending",
    },
    {
      daysAgo: 1, // Yesterday
      staff: ramesh,
      type: "Tea / food",
      amount: 340,
      remark: "Lunch during full day dealer onboarding in Tiruppur textile market area.",
      photoKey: "food",
      status: "approved",
    },
    {
      daysAgo: 1, // Yesterday
      staff: priya,
      type: "Petrol",
      amount: 680,
      remark: "Two-wheeler fuel for T. Nagar to Tambaram wholesale camphor distribution visits.",
      photoKey: "petrol",
      status: "approved",
    },
    {
      daysAgo: 2,
      staff: anand,
      type: "Other",
      amount: 150,
      remark: "Printing of revised wholesale pooja price lists and laminated product charts.",
      photoKey: "other",
      status: "pending",
    },
    {
      daysAgo: 2,
      staff: ramesh,
      type: "Petrol",
      amount: 520,
      remark: "Fuel for Erode & Bhavani regional pooja stores route visit.",
      photoKey: "petrol",
      status: "approved",
    },
    {
      daysAgo: 3,
      staff: priya,
      type: "Tea / food",
      amount: 180,
      remark: "Evening refreshments with dealer partners at Parrys Corner, Chennai.",
      photoKey: "food",
      status: "approved",
    },
    {
      daysAgo: 4,
      staff: ramesh,
      type: "Other",
      amount: 80,
      remark: "Vehicle parking slip at wholesale market complex.",
      photoKey: "other",
      status: "rejected",
      rejectionReason: "Invalid / unclear receipt",
    },
    {
      daysAgo: 5,
      staff: anand,
      type: "Petrol",
      amount: 380,
      remark: "Delivery dispatch travel to Madurai Simmakkal retail agencies.",
      photoKey: "petrol",
      status: "approved",
    },
    {
      daysAgo: 6,
      staff: priya,
      type: "Other",
      amount: 450,
      remark: "Courier dispatch charges for urgent camphor sample parcels to Bengaluru.",
      photoKey: "other",
      status: "approved",
    },
    {
      daysAgo: 7,
      staff: ramesh,
      type: "Tea / food",
      amount: 290,
      remark: "Breakfast and tea during early morning Palani temple foot-hill store visits.",
      photoKey: "food",
      status: "approved",
    },
    {
      daysAgo: 8,
      staff: priya,
      type: "Petrol",
      amount: 600,
      remark: "Sales route fuel coverage across Kanchipuram and Chengalpattu agencies.",
      photoKey: "petrol",
      status: "approved",
    },
    {
      daysAgo: 9,
      staff: anand,
      type: "Tea / food",
      amount: 420,
      remark: "Special team dinner after long inventory audit.",
      photoKey: "food",
      status: "rejected",
      rejectionReason: "Personal expense / not approved",
    },
    {
      daysAgo: 11,
      staff: ramesh,
      type: "Petrol",
      amount: 490,
      remark: "Roundtrip fuel: Coimbatore Gandhipuram to Annur retail clusters.",
      photoKey: "petrol",
      status: "approved",
    },
  ];

  let expenseCount = 0;

  for (const t of expenseTemplates) {
    const { dateStr, dateObj } = getRecentDate(t.daysAgo);
    const staffId = t.staff.staffId || `STF-${String(t.staff._id).slice(-4).toUpperCase()}`;

    await Expense.create({
      staffId,
      staffName: t.staff.name,
      type: t.type,
      amount: t.amount,
      date: dateStr,
      remark: t.remark,
      photo: RECEIPT_PHOTOS[t.photoKey],
      status: t.status,
      approvedBy: t.status === "approved" || t.status === "rejected" ? adminApprover : "",
      approvedAt: t.status === "approved" || t.status === "rejected" ? dateObj : undefined,
      rejectionReason: t.rejectionReason || "",
      createdAt: dateObj,
      updatedAt: dateObj,
    });

    expenseCount++;
  }

  return expenseCount;
}
