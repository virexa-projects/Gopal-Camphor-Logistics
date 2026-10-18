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

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

const DEFAULT_PASSWORD = "Password@123";

/**
 * Main Database Seeder for Gopal Camphor Logistics (Rule 1, Rule 8, Rule 9, Rule 10)
 * Safely upserts Users, Stores, Products, and Regional Pricing into MongoDB.
 */
export async function seedDatabase() {
  console.log("=================================================");
  console.log("🌱 Gopal Camphor Logistics — Database Seeder");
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
  console.log(`   🔑 Default login password: ${DEFAULT_PASSWORD}\n`);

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
  console.log(`   🏬 Outlets distributed across Coimbatore, Chennai, Madurai, Tiruppur, Salem, Bengaluru, Kochi, Tirupati.\n`);

  // 3. Seed Products
  console.log("▶ Seeding Products (Camphor, Incense, Pooja Essentials)...");
  const createdProducts: Array<{ id: string; name: string; basePrice: number }> = [];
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
      basePrice: p.basePrice,
    });
  }
  console.log(`   ✔ ${createdProducts.length} products successfully seeded/updated.\n`);

  // 4. Seed Regional Pricing
  console.log("▶ Seeding Regional Pricing Rules...");
  let pricesSeeded = 0;
  const states = ["Tamil Nadu", "Kerala", "Karnataka"];

  for (const prod of createdProducts) {
    for (const state of states) {
      // Base state-wide price
      await Price.findOneAndUpdate(
        {
          productId: prod.id,
          state,
          district: "All districts",
          agency: "All agencies",
        },
        {
          $set: {
            productId: prod.id,
            state,
            district: "All districts",
            agency: "All agencies",
            amount: prod.basePrice,
            gstRate: 0,
          },
        },
        { upsert: true, new: true }
      );
      pricesSeeded++;
    }

    // Specific district pricing rule for Tamil Nadu (Coimbatore / DMart Peelamedu)
    await Price.findOneAndUpdate(
      {
        productId: prod.id,
        state: "Tamil Nadu",
        district: "Coimbatore",
        agency: "DMart Peelamedu",
      },
      {
        $set: {
          productId: prod.id,
          state: "Tamil Nadu",
          district: "Coimbatore",
          agency: "DMart Peelamedu",
          amount: Math.round(prod.basePrice * 0.95), // 5% bulk discount
          gstRate: 0,
        },
      },
      { upsert: true, new: true }
    );
    pricesSeeded++;
  }
  console.log(`   ✔ ${pricesSeeded} regional pricing rules seeded.\n`);

  // Summary
  console.log("=================================================");
  console.log("🎉 DATABASE SEEDING COMPLETED SUCCESSFULLY!");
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
seedDatabase().catch((error) => {
  console.error("❌ Seeding failed with error:", error);
  process.exit(1);
});
