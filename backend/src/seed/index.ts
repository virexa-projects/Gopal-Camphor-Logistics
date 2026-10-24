import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

// Load environment variables from backend .env
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "backend/.env") });

import { User } from "../models/user.model.js";
import { Product } from "../models/product.model.js";

import { MOCK_USERS } from "./mock-users.js";
import { MOCK_PRODUCTS } from "./mock-products.js";

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

const DEFAULT_PASSWORD = "Password@123";

/**
 * Primary Database Seeder for Gopal Camphor Logistics (Rule 1, Rule 8, Rule 9)
 * Seeds Users and Products as core operational data for npm run seed.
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

  // 2. Seed Products
  console.log("▶ Seeding Products (Camphor, Incense, Pooja Essentials)...");
  let productsSeeded = 0;
  for (const p of MOCK_PRODUCTS) {
    await Product.findOneAndUpdate(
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
    productsSeeded++;
  }
  console.log(`   ✔ ${productsSeeded} products successfully seeded/updated.\n`);

  // Summary
  console.log("=================================================");
  console.log("🎉 USERS & PRODUCTS SEEDING COMPLETED!");
  console.log(`   Users:    ${usersSeeded}`);
  console.log(`   Products: ${productsSeeded}`);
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
