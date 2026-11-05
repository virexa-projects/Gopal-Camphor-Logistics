import fs from "fs";
import path from "path";
import sharp from "sharp";

const PRODUCTS_DIR = path.resolve(process.cwd(), "uploads/products");

/**
 * Resizes all existing images in uploads/products to exactly 800x800.
 * If an image is not 800x800, it is framed into an 800x800 square canvas
 * with a clean white background, maintaining full aspect ratio without distortion.
 */
export async function resizeAllProductImages(): Promise<void> {
  if (!fs.existsSync(PRODUCTS_DIR)) {
    console.error(`Directory not found: ${PRODUCTS_DIR}`);
    return;
  }

  const files = fs.readdirSync(PRODUCTS_DIR);
  let processed = 0;
  let skipped = 0;
  let errors = 0;

  console.log(`🔍 Scanning ${files.length} images in uploads/products...`);

  for (const filename of files) {
    const filePath = path.join(PRODUCTS_DIR, filename);

    // Skip directories or non-image files
    if (fs.statSync(filePath).isDirectory()) continue;

    try {
      const inputBuffer = fs.readFileSync(filePath);
      const meta = await sharp(inputBuffer).metadata();

      if (meta.width === 800 && meta.height === 800) {
        skipped++;
        continue;
      }

      console.log(`📐 Resizing ${filename} (${meta.width}x${meta.height}) -> 800x800`);

      const resizedBuffer = await sharp(inputBuffer)
        .resize(800, 800, {
          fit: "contain",
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .webp({ quality: 92 })
        .toBuffer();

      fs.writeFileSync(filePath, resizedBuffer);
      processed++;
    } catch (err: any) {
      console.error(`❌ Error processing ${filename}:`, err.message);
      errors++;
    }
  }

  console.log(`\n🎉 Image Normalization Complete:`);
  console.log(`   - Successfully Resized: ${processed}`);
  console.log(`   - Already 800x800: ${skipped}`);
  console.log(`   - Errors: ${errors}`);
  console.log(`   - Total Files Checked: ${files.length}`);
}

// Run if called directly
if (
  process.argv[1]?.endsWith("resize-all-images.ts") ||
  process.argv[1]?.endsWith("resize-all-images.js")
) {
  resizeAllProductImages().catch(console.error);
}
