import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

// Load environment variables from backend .env
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "backend/.env") });

import { User } from "../models/user.model.js";
import { Product } from "../models/product.model.js";
import { Store } from "../models/store.model.js";
import { Price } from "../models/price.model.js";
import { Coupon } from "../models/coupon.model.js";

import { MOCK_USERS } from "./mock-users.js";
import { MOCK_PRODUCTS } from "./mock-products.js";
import { MOCK_STORES } from "./mock-stores.js";
import { MOCK_COUPONS } from "./mock-coupons.js";
import { seedLocationsFromCsv } from "./seed-locations.js";
import { seedMockOrders } from "./mock-orders.js";
import { seedMockExpenses } from "./mock-expenses.js";

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

const DEFAULT_PASSWORD = "Password@123";

/**
 * Main Database Seeder for `npm run dev:seed` (Rule 1, Rule 8, Rule 9, Rule 10).
 * Safely seeds: Users, Profile, Products, Pricing, Offers, Stores, and Master Locations.
 */
export async function seedDevDatabase() {
  console.log("=================================================");
  console.log("🌱 Gopal Camphor Logistics — Dev Database Seeder");
  console.log("=================================================");
  console.log(`Connecting to MongoDB at: ${MONGO_URI}`);

  await mongoose.connect(MONGO_URI);
  console.log("✅ MongoDB connected successfully!\n");

  const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  // 1. Seed Users & Profile
  console.log("▶ 1/6 Seeding Users & Company Profiles (Admin, Marketing, Shop, Agency, Account)...");
  let usersSeeded = 0;
  for (const u of MOCK_USERS) {
    await User.findOneAndUpdate(
      { phone: u.phone },
      {
        $set: {
          staffId: u.staffId,
          name: u.name,
          phone: u.phone,
          role: u.role,
          companyName: u.companyName,
          email: u.email,
          gstin: u.gstin,
          tagline: u.tagline,
          address: u.address,
          status: u.status,
          password: hashedPassword,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    usersSeeded++;
  }
  console.log(`   ✔ ${usersSeeded} users & profiles successfully seeded.`);
  console.log(`   🔑 Default login password: ${DEFAULT_PASSWORD}\n`);

  // 2. Seed Products
  console.log("▶ 2/6 Seeding Products (Camphor, Incense, Pooja Essentials, Dhoop, Oils)...");
  const createdProducts: Array<{ id: string; name: string; category: string; basePrice: number }> = [];
  for (const p of MOCK_PRODUCTS) {
    const doc = await Product.findOneAndUpdate(
      { code: p.code },
      {
        $set: {
          name: p.name,
          code: p.code,
          category: p.category,
          unit: p.unit,
          description: p.description,
          image: p.image,
          images: p.images || [p.image],
          active: p.active,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    createdProducts.push({
      id: doc._id.toString(),
      name: p.name,
      category: p.category,
      basePrice: p.basePrice,
    });
  }
  console.log(`   ✔ ${createdProducts.length} products successfully seeded.\n`);

  // 3. Seed Stores & Outlets
  console.log("▶ 3/6 Seeding Stores (Agencies & Store Outlets across South India)...");
  let storesSeeded = 0;
  for (const s of MOCK_STORES) {
    await Store.findOneAndUpdate(
      { code: s.code },
      {
        $set: {
          name: s.name,
          code: s.code,
          city: s.city,
          state: s.state,
          area: s.area,
          district: s.district,
          address: s.address,
          contactPhone: s.contactPhone,
          type: s.type,
          status: s.status,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    storesSeeded++;
  }
  console.log(`   ✔ ${storesSeeded} stores & outlets successfully seeded.\n`);

  // 4. Seed Regional Pricing
  console.log("▶ 4/6 Seeding Regional Pricing Rules dynamically...");
  await Price.deleteMany({});
  let pricesSeeded = 0;
  const GST_RATES_LIST = [0, 5, 12, 18, 28];
  const getProductBaseGst = (category: string, name: string): number => {
    if (name.toLowerCase().includes("cotton wicks")) return 0;
    if (name.toLowerCase().includes("oil")) return 5;
    if (name.toLowerCase().includes("akhand jyot")) return 5;
    if (category === "Incense") return 12;
    if (category === "Camphor") return 18;
    return 12;
  };
  const uniqueStates = Array.from(new Set(MOCK_STORES.map((s) => s.state)));

  for (let pIdx = 0; pIdx < createdProducts.length; pIdx++) {
    const prod = createdProducts[pIdx]!;
    const baseGst = getProductBaseGst(prod.category, prod.name);

    for (let sIdx = 0; sIdx < uniqueStates.length; sIdx++) {
      const state = uniqueStates[sIdx]!;
      const stateGst = GST_RATES_LIST[(pIdx + sIdx) % GST_RATES_LIST.length] ?? baseGst;

      await Price.create({
        productId: prod.id,
        state,
        district: "All districts",
        agency: "All agencies",
        amount: prod.basePrice,
        gstRate: stateGst,
      });
      pricesSeeded++;
    }

    for (let sIdx = 0; sIdx < MOCK_STORES.length; sIdx++) {
      const store = MOCK_STORES[sIdx]!;
      const storeGst = GST_RATES_LIST[(pIdx + sIdx * 2 + 1) % GST_RATES_LIST.length] ?? baseGst;
      const discountFactor = 0.9 + (sIdx % 4) * 0.03;
      const amount = Math.round(prod.basePrice * discountFactor);

      await Price.create({
        productId: prod.id,
        state: store.state,
        district: store.district,
        agency: store.name,
        amount,
        gstRate: storeGst,
      });
      pricesSeeded++;
    }
  }
  console.log(`   ✔ ${pricesSeeded} regional pricing rules dynamically seeded.\n`);

  // 5. Seed Offers & Coupons
  console.log("▶ 5/6 Seeding Offers & Coupons (GOPAL10, FESTIVE500, POOJA5, WELCOME100)...");
  let offersSeeded = 0;
  for (const c of MOCK_COUPONS) {
    await Coupon.findOneAndUpdate(
      { code: c.code },
      {
        $set: {
          code: c.code,
          title: c.title,
          minOrder: c.minOrder,
          maxOrder: c.maxOrder,
          type: c.type,
          value: c.value,
          maxDiscount: c.maxDiscount,
          validFrom: c.validFrom,
          validTill: c.validTill,
          agencies: c.agencies,
          active: c.active,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    offersSeeded++;
  }
  console.log(`   ✔ ${offersSeeded} promotional offers successfully seeded.\n`);

  // 6. Seed Master Locations
  console.log("▶ 6/8 Seeding Master Locations from CSV & Modern Geography...");
  const locStats = await seedLocationsFromCsv();

  // 7. Seed Mock Orders
  console.log("▶ 7/8 Seeding Field Sales Orders (Status: pending, approved, processing, completed)...");
  const ordersSeeded = await seedMockOrders();
  console.log(`   ✔ ${ordersSeeded} field sales orders successfully seeded.\n`);

  // 8. Seed Mock Expenses
  console.log("▶ 8/8 Seeding Field Marketing Expenses (Petrol, Tea/Food, Other)...");
  const expensesSeeded = await seedMockExpenses();
  console.log(`   ✔ ${expensesSeeded} field expenses successfully seeded.\n`);

  // Summary
  console.log("=================================================");
  console.log("🎉 DEV DATABASE SEEDING COMPLETED SUCCESSFULLY!");
  console.log("=================================================");
  console.log(`   1. Users & Profile:  ${usersSeeded}`);
  console.log(`   2. Products:         ${createdProducts.length}`);
  console.log(`   3. Stores:           ${storesSeeded}`);
  console.log(`   4. Pricing Rules:    ${pricesSeeded}`);
  console.log(`   5. Offers & Coupons: ${offersSeeded}`);
  console.log(`   6. Master Locations: ${locStats.uniqueLocations} (${locStats.uniqueStates} States & ${locStats.uniqueDistricts} Districts)`);
  console.log(`   7. Field Orders:     ${ordersSeeded}`);
  console.log(`   8. Field Expenses:   ${expensesSeeded}`);
  console.log("=================================================");
  console.log("Sample Login Credentials:");
  console.log("  Admin:     Phone: 9876543210   Password: Password@123");
  console.log("  Marketing: Phone: 9876543211   Password: Password@123");
  console.log("  Shop:      Phone: 9876543213   Password: Password@123");
  console.log("  Agency:    Phone: 9876543214   Password: Password@123");
  console.log("  Account:   Phone: 9876543215   Password: Password@123");
  console.log("=================================================\n");

  await mongoose.disconnect();
}

// Execute if run directly from CLI
seedDevDatabase().catch((error) => {
  console.error("❌ Dev seeding failed with error:", error);
  process.exit(1);
});
