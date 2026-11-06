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
import { Order } from "../models/order.model.js";

import { MOCK_PRODUCTS } from "./mock-products.js";
import { seedLocationsFromCsv } from "./seed-locations.js";
import { generateAllProductImages } from "./generate-product-images.js";

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

const DEFAULT_PASSWORD = "Password@123";

/**
 * Essential System Administrators for initial setup & management (Rule 8 & Rule 9).
 * Team members, marketing staff, and mock company profiles are removed per specification.
 */
const SYSTEM_ADMINS = [
  {
    staffId: "EMP-001",
    name: "Sivabalan M",
    phone: "+919080256542",
    role: "admin" as const,
    email: "sivabalan@gopalkarpooram.com",
    status: "active" as const,
  },
  {
    staffId: "EMP-002",
    name: "Admin",
    phone: "9876543210",
    role: "admin" as const,
    email: "admin@gopalkarpooram.com",
    status: "active" as const,
  },
];

/**
 * Streamlined Database Seeder for `npm run dev:seed` (Rule 1, Rule 8, Rule 9, Rule 10).
 * Removed: orders, team members, mock company profiles, stores, mock pricing, and offers.
 * Retained: Admin authentication accounts, authentic Products catalog, and Master Locations.
 */
export async function seedDevDatabase() {
  console.log("=================================================");
  console.log("🌱 Gopal Camphor Logistics — Clean Database Seeder");
  console.log("=================================================");
  console.log(`Connecting to MongoDB at: ${MONGO_URI}`);

  await mongoose.connect(MONGO_URI);
  console.log("✅ MongoDB connected successfully!\n");

  // 1. Clean up removed collections (orders, mock stores, mock prices, offers, non-admin team)
  console.log("▶ 1/4 Purging mock orders, team, stores, pricing, and offers...");
  const [deletedOrders, deletedStores, deletedPrices, deletedCoupons, deletedTeam] = await Promise.all([
    Order.deleteMany({}),
    Store.deleteMany({}),
    Price.deleteMany({}),
    Coupon.deleteMany({}),
    User.deleteMany({ role: { $ne: "admin" } }),
  ]);
  console.log(`   ✔ Purged ${deletedOrders.deletedCount} orders`);
  console.log(`   ✔ Purged ${deletedTeam.deletedCount} non-admin team members`);
  console.log(`   ✔ Purged ${deletedStores.deletedCount} stores`);
  console.log(`   ✔ Purged ${deletedPrices.deletedCount} pricing rules`);
  console.log(`   ✔ Purged ${deletedCoupons.deletedCount} offers & coupons\n`);

  // 2. Ensure essential Admin accounts exist with clean baseline fields (no mock company profile)
  console.log("▶ 2/4 Seeding System Admin Accounts...");
  const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  for (const admin of SYSTEM_ADMINS) {
    await User.findOneAndUpdate(
      { phone: admin.phone },
      {
        $set: {
          staffId: admin.staffId,
          name: admin.name,
          phone: admin.phone,
          role: admin.role,
          email: admin.email,
          status: admin.status,
          password: hashedPassword,
        },
        $unset: {
          companyName: "",
          gstin: "",
          tagline: "",
          address: "",
          state: "",
          district: "",
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
  console.log(`   ✔ ${SYSTEM_ADMINS.length} Admin accounts verified.`);
  console.log(`   🔑 Default login password: ${DEFAULT_PASSWORD}\n`);

  // 3. Seed Products (Authentic Gopal Camphor Catalog) & Branded Images
  console.log("▶ 3/4 Generating product images & seeding authentic products catalog...");
  await generateAllProductImages();
  await Product.deleteMany({});
  const createdProducts: Array<{ id: string; name: string; code: string }> = [];
  for (const p of MOCK_PRODUCTS) {
    const doc = await Product.create({
      name: p.name,
      code: p.code,
      category: p.category,
      unit: p.unit,
      pack: p.unit,
      description: p.description,
      image: p.image,
      images: p.images || [p.image],
      active: p.active,
    });
    createdProducts.push({
      id: doc._id.toString(),
      name: p.name,
      code: p.code,
    });
  }
  console.log(`   ✔ ${createdProducts.length} authentic Gopal Camphor products seeded.\n`);

  // 4. Seed Master Locations (Indian States, Districts & Cities for Geographic Routing)
  console.log("▶ 4/4 Seeding Master Locations from CSV & Modern Geography...");
  const locStats = await seedLocationsFromCsv();

  // Summary
  console.log("=================================================");
  console.log("🎉 DATABASE SEEDING COMPLETED SUCCESSFULLY!");
  console.log("=================================================");
  console.log(`   1. Admin Accounts:   ${SYSTEM_ADMINS.length}`);
  console.log(`   2. Products Seeded:  ${createdProducts.length}`);
  console.log(`   3. Master Locations: ${locStats.uniqueLocations} (${locStats.uniqueStates} States, ${locStats.uniqueDistricts} Districts)`);
  console.log(`   4. Orders / Stores / Pricing / Offers / Team: CLEAN (Removed)`);
  console.log("=================================================");
  console.log("Admin Login Credentials:");
  console.log("  Phone: 9876543210 (or +919080256542)");
  console.log("  Password: Password@123");
  console.log("=================================================\n");

  await mongoose.disconnect();
}

// Execute if run directly from CLI
seedDevDatabase().catch((error) => {
  console.error("❌ Dev seeding failed with error:", error);
  process.exit(1);
});
