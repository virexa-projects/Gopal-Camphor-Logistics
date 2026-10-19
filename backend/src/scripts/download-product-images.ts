import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import sharp from "sharp";
import { Product } from "../models/product.model.js";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "backend/.env") });

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb://127.0.0.1:27017/gopal_camphor_logistics";

const uploadDir = path.join(process.cwd(), "uploads", "products");

// Ensure upload directory exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

interface ProductImageSpec {
  code: string;
  name: string;
  photoIds: string[];
}

const PRODUCT_SPECS: ProductImageSpec[] = [
  {
    code: "PRD-1001",
    name: "Camphor Tablets (Pure Ritual Jar)",
    photoIds: [
      "1608571423902-eed4a5ad8108",
      "1615397349754-cfa2066a298e",
      "1596755094514-f87e34085b2c",
      "1507652313519-d4e9174996dd",
      "1544816155-12df9643f363",
      "1518709268805-4e9042af9f23",
    ],
  },
  {
    code: "PRD-1002",
    name: "Pure Bhimseni Camphor Crystals",
    photoIds: [
      "1615397349754-cfa2066a298e",
      "1608571423902-eed4a5ad8108",
      "1596755094514-f87e34085b2c",
      "1518709268805-4e9042af9f23",
      "1507652313519-d4e9174996dd",
      "1584992236310-6edddc08acff",
    ],
  },
  {
    code: "PRD-1003",
    name: "Gopal Premium Camphor Cubes",
    photoIds: [
      "1596755094514-f87e34085b2c",
      "1608571423902-eed4a5ad8108",
      "1615397349754-cfa2066a298e",
      "1584992236310-6edddc08acff",
      "1544816155-12df9643f363",
      "1507652313519-d4e9174996dd",
    ],
  },
  {
    code: "PRD-1004",
    name: "Sandalwood Incense Sticks (Chandan)",
    photoIds: [
      "1602928321679-560bb453f190",
      "1517841905240-472988babdf9",
      "1506880018603-83d5b814b5a6",
      "1541781774459-bb2af2f05b55",
      "1528722828814-77b9b83aafb2",
      "1598300042247-d088f8ab3a91",
    ],
  },
  {
    code: "PRD-1005",
    name: "Rose & Jasmine Agarbatti Combo",
    photoIds: [
      "1517841905240-472988babdf9",
      "1602928321679-560bb453f190",
      "1541781774459-bb2af2f05b55",
      "1506880018603-83d5b814b5a6",
      "1528722828814-77b9b83aafb2",
      "1598300042247-d088f8ab3a91",
    ],
  },
  {
    code: "PRD-1006",
    name: "Traditional Pancha Deepam Pooja Oil",
    photoIds: [
      "1474979266404-7eaacbcd87c5",
      "1579783900882-c0d3dad7b119",
      "1617042375876-a13e36732a04",
      "1514933651103-005eec06c04b",
      "1509198397868-475647b2a1e5",
      "1512496015851-a90fb38ba796",
    ],
  },
  {
    code: "PRD-1007",
    name: "Handmade Round Cotton Wicks",
    photoIds: [
      "1544816155-12df9643f363",
      "1579783900882-c0d3dad7b119",
      "1598300042247-d088f8ab3a91",
      "1518709268805-4e9042af9f23",
      "1474979266404-7eaacbcd87c5",
      "1608571423902-eed4a5ad8108",
    ],
  },
  {
    code: "PRD-1008",
    name: "Long Akhand Jyot Braided Wicks",
    photoIds: [
      "1579783900882-c0d3dad7b119",
      "1544816155-12df9643f363",
      "1474979266404-7eaacbcd87c5",
      "1514933651103-005eec06c04b",
      "1518709268805-4e9042af9f23",
      "1598300042247-d088f8ab3a91",
    ],
  },
  {
    code: "PRD-1009",
    name: "Sambrani Herbal Dhoop Cups",
    photoIds: [
      "1506880018603-83d5b814b5a6",
      "1602928321679-560bb453f190",
      "1517841905240-472988babdf9",
      "1528722828814-77b9b83aafb2",
      "1541781774459-bb2af2f05b55",
      "1598300042247-d088f8ab3a91",
    ],
  },
];

async function downloadAndProcess() {
  console.log("=================================================");
  console.log("📥 Downloading & Converting 6 Local WebP Images per Product");
  console.log("Target folder:", uploadDir);
  console.log("=================================================");

  const productImagesMap: Record<string, string[]> = {};

  for (const spec of PRODUCT_SPECS) {
    const codeLower = spec.code.toLowerCase();
    const productImages: string[] = [];
    console.log(`\n📦 Processing ${spec.code}: ${spec.name}`);

    for (let i = 0; i < 6; i++) {
      const filename = `${codeLower}-${i + 1}.webp`;
      const targetFilePath = path.join(uploadDir, filename);
      const publicPath = `/uploads/products/${filename}`;
      productImages.push(publicPath);

      if (fs.existsSync(targetFilePath) && fs.statSync(targetFilePath).size > 1000) {
        console.log(`   ✔ Image ${i + 1}/6 already exists: ${filename}`);
        continue;
      }

      const photoId = spec.photoIds[i] || spec.photoIds[0];
      const url = `https://images.unsplash.com/photo-${photoId}?w=900&auto=format&fit=crop&q=80`;

      try {
        console.log(`   ⬇ Downloading image ${i + 1}/6 from Unsplash (${photoId})...`);
        const resp = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
        }
        const arrayBuf = await resp.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);

        // Convert to optimized WebP format via Sharp
        await sharp(buffer)
          .resize(800, 800, { fit: "cover", position: "center" })
          .webp({ quality: 85 })
          .toFile(targetFilePath);

        console.log(`   ✨ Saved: ${filename}`);
      } catch (err: any) {
        console.warn(`   ⚠ Failed downloading ${url}: ${err.message}. Using fallback generator...`);
        // If download fails, create a gradient ritual background using Sharp
        const fallbackSvg = `
          <svg width="800" height="800" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#1e1b4b" />
                <stop offset="50%" stop-color="#431407" />
                <stop offset="100%" stop-color="#7c2d12" />
              </linearGradient>
            </defs>
            <rect width="800" height="800" fill="url(#g)" />
            <circle cx="400" cy="350" r="140" fill="#f59e0b" opacity="0.2" />
            <text x="400" y="380" font-family="sans-serif" font-size="36" font-weight="bold" fill="#ffffff" text-anchor="middle">
              ${spec.name}
            </text>
            <text x="400" y="440" font-family="sans-serif" font-size="24" fill="#fbbf24" text-anchor="middle">
              Gopal Camphor &amp; Pooja Essentials
            </text>
            <text x="400" y="490" font-family="sans-serif" font-size="18" fill="#d1d5db" text-anchor="middle">
              View ${i + 1} of 6 · Authentic Divine Quality
            </text>
          </svg>
        `;
        await sharp(Buffer.from(fallbackSvg))
          .webp({ quality: 85 })
          .toFile(targetFilePath);

        console.log(`   ✨ Saved generated fallback: ${filename}`);
      }
    }

    productImagesMap[spec.code] = productImages;
  }

  // Update MongoDB documents
  console.log("\n=================================================");
  console.log("💾 Connecting to MongoDB to update product records...");
  console.log("=================================================");
  await mongoose.connect(MONGO_URI);

  let updatedCount = 0;
  for (const [code, images] of Object.entries(productImagesMap)) {
    const res = await Product.updateOne(
      { code },
      {
        $set: {
          image: images[0],
          images: images,
        },
      }
    );
    if (res.matchedCount > 0) {
      console.log(`✔ Updated ${code} with 6 local WebP images (${images[0]})`);
      updatedCount++;
    }
  }

  console.log(`\n🎉 Success! Updated ${updatedCount} products in MongoDB with 6 local upload images each.`);
  await mongoose.disconnect();
}

downloadAndProcess().catch((e) => {
  console.error("Fatal error downloading product images:", e);
  process.exit(1);
});
