import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

// Load environment variables from backend .env
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "backend/.env") });

import { User } from "../models/user.model.js";
import { Store } from "../models/store.model.js";
import { Product } from "../models/product.model.js";
import { Price } from "../models/price.model.js";

import { MOCK_USERS } from "./mock-users.js";
import { MOCK_STORES } from "./mock-stores.js";
import { MOCK_PRODUCTS } from "./mock-products.js";
import { seedLocationsFromCsv } from "./seed-locations.js";

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

const DEFAULT_PASSWORD = "Password@123";

/**
 * Complete Full Database Seeder (Users, Stores, Products, Pricing, Locations).
 */
export async function seedAll() {
  console.log("=================================================");
  console.log("🌱 Gopal Camphor Logistics — Complete Full Seeder");
  console.log("=================================================");
  console.log(`Connecting to MongoDB at: ${MONGO_URI}`);

  await mongoose.connect(MONGO_URI);
  console.log("✅ MongoDB connected successfully!\n");

  const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  // 1. Seed Users
  console.log("▶ Seeding Users (Roles: admin, marketing, shop, agency, account)...");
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
          address: u.address,
          status: u.status,
          password: hashedPassword,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    usersSeeded++;
  }
  console.log(`   ✔ ${usersSeeded} users successfully seeded/updated.`);

  // 2. Seed Stores
  console.log("▶ Seeding Stores (Retail & Store Outlets)...");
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
  console.log(`   ✔ ${storesSeeded} stores successfully seeded/updated.`);

  // 3. Seed Products
  console.log("▶ Seeding Products (Camphor, Incense, Pooja Essentials)...");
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
  console.log(`   ✔ ${createdProducts.length} products successfully seeded/updated.`);

  // 4. Seed Regional Pricing
  console.log("▶ Seeding Regional Pricing Rules dynamically...");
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
      const discountFactor = 0.90 + ((sIdx % 4) * 0.03);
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
  console.log(`   ✔ ${pricesSeeded} regional pricing rules dynamically seeded.`);

  // 5. Seed Master Locations
  console.log("▶ Seeding Master Locations from CSV...");
  try {
    await seedLocationsFromCsv();
  } catch (err) {
    console.warn("   ⚠ Master Location CSV seeding notice:", err);
  }

  console.log("=================================================");
  console.log("🎉 ALL SEEDING COMPLETED SUCCESSFULLY!");
  console.log("=================================================\n");

  await mongoose.disconnect();
}

seedAll().catch((error) => {
  console.error("❌ Full seeding failed with error:", error);
  process.exit(1);
});
