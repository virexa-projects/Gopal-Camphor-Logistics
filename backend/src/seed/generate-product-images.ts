import sharp from "sharp";
import path from "path";
import fs from "fs";

const SOURCES = {
  pouch: "C:/Users/Ragu/.gemini/antigravity-ide/brain/7b5f69cc-de4f-498c-ac0c-20e4ab0579e5/.user_uploaded/media_1793434150208.png",
  jar: "C:/Users/Ragu/.gemini/antigravity-ide/brain/7b5f69cc-de4f-498c-ac0c-20e4ab0579e5/gopal_camphor_jar_1793437616745.jpg",
  bottle: "C:/Users/Ragu/.gemini/antigravity-ide/brain/7b5f69cc-de4f-498c-ac0c-20e4ab0579e5/gopal_camphor_bottle_1793437650658.jpg",
  bhimseni: "C:/Users/Ragu/.gemini/antigravity-ide/brain/7b5f69cc-de4f-498c-ac0c-20e4ab0579e5/gopal_bhimseni_jar_1793437680214.jpg",
  box: "C:/Users/Ragu/.gemini/antigravity-ide/brain/7b5f69cc-de4f-498c-ac0c-20e4ab0579e5/gopal_camphor_box_1793437709567.jpg",
};

const BACKEND_UPLOAD_DIR = path.resolve(process.cwd(), "uploads/products");

export type PackagingType = "pouch" | "jar" | "bottle" | "bhimseni" | "box";

export interface ProductBadgeConfig {
  code: string;
  filename: string;
  packaging: PackagingType;
  categoryPill: string;
  pillColor: string;
  badgeTitle: string;
  badgeSub: string;
  badgeGradStart: string;
  badgeGradEnd: string;
}

export const PRODUCT_IMAGE_CONFIGS: ProductBadgeConfig[] = [
  // 1-8: Pouches (Authentic Yellow Pouch)
  {
    code: "GK-P01",
    filename: "gk-prd-01",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "6g MINI POUCH · ₹5",
    badgeSub: "GOPAL CAMPHOR · SMOKELESS",
    badgeGradStart: "#b45309",
    badgeGradEnd: "#78350f",
  },
  {
    code: "GK-P02",
    filename: "gk-prd-02",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "10g POUCH · ₹10",
    badgeSub: "AUTHENTIC ORIGINAL PACK · ZERO ASH",
    badgeGradStart: "#d97706",
    badgeGradEnd: "#92400e",
  },
  {
    code: "GK-P03",
    filename: "gk-prd-03",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "25g POOJA POUCH · ₹25",
    badgeSub: "GOPAL CAMPHOR · PURE AROMA",
    badgeGradStart: "#b45309",
    badgeGradEnd: "#78350f",
  },
  {
    code: "GK-P04",
    filename: "gk-prd-04",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "50g ECONOMY POUCH · ₹48",
    badgeSub: "GOPAL CAMPHOR · DAILY RITUAL",
    badgeGradStart: "#b45309",
    badgeGradEnd: "#78350f",
  },
  {
    code: "GK-P05",
    filename: "gk-prd-05",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "100g VALUE PACK · ₹95",
    badgeSub: "GOPAL CAMPHOR · MONTHLY SAVER",
    badgeGradStart: "#d97706",
    badgeGradEnd: "#92400e",
  },
  {
    code: "GK-P06",
    filename: "gk-prd-06",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "250g FAMILY PACK · ₹230",
    badgeSub: "GOPAL CAMPHOR · FESTIVAL SPECIAL",
    badgeGradStart: "#b45309",
    badgeGradEnd: "#78350f",
  },
  {
    code: "GK-P07",
    filename: "gk-prd-07",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "500g TEMPLE BULK · ₹440",
    badgeSub: "GOPAL CAMPHOR · COMMUNITY POOJA",
    badgeGradStart: "#b45309",
    badgeGradEnd: "#78350f",
  },
  {
    code: "GK-P08",
    filename: "gk-prd-08",
    packaging: "pouch",
    categoryPill: "POUCH PACK",
    pillColor: "#d97706",
    badgeTitle: "1 KG JUMBO PACK · ₹850",
    badgeSub: "GOPAL CAMPHOR · WHOLESALE MASTER",
    badgeGradStart: "#d97706",
    badgeGradEnd: "#92400e",
  },

  // 9-17: Numbered Series (Distinct Round Jars, Tall Bottle, and Airtight Boxes)
  {
    code: "GK-N09",
    filename: "gk-prd-09",
    packaging: "jar",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 2 JAR · 35 TABLETS",
    badgeSub: "GOPAL NO. 2 · POCKET DISPENSER",
    badgeGradStart: "#1e40af",
    badgeGradEnd: "#1e3a8a",
  },
  {
    code: "GK-N10",
    filename: "gk-prd-10",
    packaging: "jar",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 10 JAR · 50 TABLETS",
    badgeSub: "GOPAL NO. 10 · DAILY POOJA JAR",
    badgeGradStart: "#1d4ed8",
    badgeGradEnd: "#172554",
  },
  {
    code: "GK-N11",
    filename: "gk-prd-11",
    packaging: "bottle",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 11 BOTTLE · 150 TABLETS",
    badgeSub: "GOPAL NO. 11 · INSTITUTIONAL PACK",
    badgeGradStart: "#1e40af",
    badgeGradEnd: "#1e3a8a",
  },
  {
    code: "GK-N12",
    filename: "gk-prd-12",
    packaging: "jar",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 15 JAR · 70 TABLETS",
    badgeSub: "GOPAL NO. 15 · POOJA DISPENSER",
    badgeGradStart: "#1d4ed8",
    badgeGradEnd: "#172554",
  },
  {
    code: "GK-N13",
    filename: "gk-prd-13",
    packaging: "box",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 42 AIRTIGHT CONTAINER",
    badgeSub: "GOPAL NO. 42 · ZERO SUBLIMATION",
    badgeGradStart: "#1e40af",
    badgeGradEnd: "#1e3a8a",
  },
  {
    code: "GK-N14",
    filename: "gk-prd-14",
    packaging: "jar",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 51 JAR · 51 GRAMS",
    badgeSub: "GOPAL NO. 51 · CONSECRATED JAR",
    badgeGradStart: "#1d4ed8",
    badgeGradEnd: "#172554",
  },
  {
    code: "GK-N15",
    filename: "gk-prd-15",
    packaging: "box",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 55 BOX · 120 TABLETS",
    badgeSub: "GOPAL NO. 55 · HANDY POOJA BOX",
    badgeGradStart: "#1e40af",
    badgeGradEnd: "#1e3a8a",
  },
  {
    code: "GK-N16",
    filename: "gk-prd-16",
    packaging: "jar",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 60 JAR · 100 TABLETS",
    badgeSub: "GOPAL NO. 60 · SUPERMARKET SPECIAL",
    badgeGradStart: "#1d4ed8",
    badgeGradEnd: "#172554",
  },
  {
    code: "GK-N17",
    filename: "gk-prd-17",
    packaging: "jar",
    categoryPill: "NUMBERED SERIES",
    pillColor: "#2563eb",
    badgeTitle: "NO. 61 JAR · 6MM TABLETS",
    badgeSub: "GOPAL NO. 61 · LONG-BURNING FLAME",
    badgeGradStart: "#1e40af",
    badgeGradEnd: "#1e3a8a",
  },

  // 18-22: Tablets Bottles (Tall Transparent Cylinder Bottles with Red Screw Cap)
  {
    code: "GK-B18",
    filename: "gk-prd-18",
    packaging: "bottle",
    categoryPill: "TABLETS BOTTLES",
    pillColor: "#059669",
    badgeTitle: "50 TABLETS BOTTLE · ₹35",
    badgeSub: "GOPAL BOTTLE · SCREW CAP SAFETY",
    badgeGradStart: "#047857",
    badgeGradEnd: "#064e3b",
  },
  {
    code: "GK-B19",
    filename: "gk-prd-19",
    packaging: "bottle",
    categoryPill: "TABLETS BOTTLES",
    pillColor: "#059669",
    badgeTitle: "80 TABLETS SPECIAL · ₹50",
    badgeSub: "GOPAL BOTTLE · PUJA SPECIAL EDITION",
    badgeGradStart: "#047857",
    badgeGradEnd: "#064e3b",
  },
  {
    code: "GK-B20",
    filename: "gk-prd-20",
    packaging: "bottle",
    categoryPill: "TABLETS BOTTLES",
    pillColor: "#059669",
    badgeTitle: "90 TABLETS DISPENSER · ₹60",
    badgeSub: "GOPAL BOTTLE · EASY ONE-TOUCH POUR",
    badgeGradStart: "#047857",
    badgeGradEnd: "#064e3b",
  },
  {
    code: "GK-B21",
    filename: "gk-prd-21",
    packaging: "bottle",
    categoryPill: "TABLETS BOTTLES",
    pillColor: "#059669",
    badgeTitle: "120 TABLETS AARTI · ₹75",
    badgeSub: "GOPAL BOTTLE · TEMPLE AARTI PACK",
    badgeGradStart: "#047857",
    badgeGradEnd: "#064e3b",
  },
  {
    code: "GK-B22",
    filename: "gk-prd-22",
    packaging: "bottle",
    categoryPill: "TABLETS BOTTLES",
    pillColor: "#059669",
    badgeTitle: "150 TABLETS JUMBO · ₹90",
    badgeSub: "GOPAL BOTTLE · MAX VALUE DISPENSER",
    badgeGradStart: "#047857",
    badgeGradEnd: "#064e3b",
  },

  // 23-24: Pure Bhimseni Pachai Karpooram (Ornate Golden Glass Jar with Raw Crystals)
  {
    code: "GK-S23",
    filename: "gk-prd-23",
    packaging: "bhimseni",
    categoryPill: "PURE BHIMSENI",
    pillColor: "#dc2626",
    badgeTitle: "BHIMSENI 50G · PACHAI",
    badgeSub: "100% RAW ORGANIC · AYURVEDIC GRADE",
    badgeGradStart: "#b91c1c",
    badgeGradEnd: "#7f1d1d",
  },
  {
    code: "GK-S24",
    filename: "gk-prd-24",
    packaging: "bhimseni",
    categoryPill: "PURE BHIMSENI",
    pillColor: "#dc2626",
    badgeTitle: "BHIMSENI 100G · PACHAI",
    badgeSub: "EDIBLE GRADE · PRASADAM & HAVAN",
    badgeGradStart: "#991b1b",
    badgeGradEnd: "#450a0a",
  },
];

export async function generateAllProductImages() {
  console.log("🎨 Generating 24 distinct packaging images across Pouches, Jars, Bottles, Boxes, and Bhimseni...");
  fs.mkdirSync(BACKEND_UPLOAD_DIR, { recursive: true });

  const width = 800;
  const height = 800;

  // 1. Save base category templates for gallery and fallback in backend uploads
  const baseSaves: Record<string, string> = {
    "gopal-pouch-base.webp": SOURCES.pouch,
    "gopal-jar-base.webp": SOURCES.jar,
    "gopal-bottle-base.webp": SOURCES.bottle,
    "gopal-bhimseni-base.webp": SOURCES.bhimseni,
    "gopal-box-base.webp": SOURCES.box,
  };

  for (const [outName, srcPath] of Object.entries(baseSaves)) {
    const webpBuf = await sharp(srcPath).resize(width, height, { fit: "contain", background: "#ffffff" }).webp({ quality: 95 }).toBuffer();
    fs.writeFileSync(path.join(BACKEND_UPLOAD_DIR, outName), webpBuf);
  }

  const escapeXml = (str: string) =>
    str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  for (const cfg of PRODUCT_IMAGE_CONFIGS) {
    const srcPath = SOURCES[cfg.packaging];
    const titleEscaped = escapeXml(cfg.badgeTitle);
    const subEscaped = escapeXml(cfg.badgeSub);
    const catEscaped = escapeXml(cfg.categoryPill);

    // Prepare centered product image scaled for 800x800 canvas
    const resizedProduct = await sharp(srcPath)
      .resize(580, 600, { fit: "inside", background: "#ffffff" })
      .toBuffer();

    const meta = await sharp(resizedProduct).metadata();
    const left = Math.round((width - (meta.width || 580)) / 2);
    const top = 40;

    const svgBadge = `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grad_${cfg.filename}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${cfg.badgeGradStart}" />
          <stop offset="100%" stop-color="${cfg.badgeGradEnd}" />
        </linearGradient>
        <filter id="badgeShadow" x="-10%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000000" flood-opacity="0.38"/>
        </filter>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="60" result="blur" />
        </filter>
      </defs>

      <!-- Warm Subtle Ambient Halo Behind Product -->
      <circle cx="${width / 2}" cy="${top + 260}" r="250" fill="#fef08a" opacity="0.3" filter="url(#glow)"/>

      <!-- Top Left Category Pill -->
      <g filter="url(#badgeShadow)">
        <rect x="30" y="28" width="180" height="38" rx="19" fill="#0f172a" fill-opacity="0.94" stroke="${cfg.pillColor}" stroke-width="1.8" />
        <circle cx="48" cy="47" r="5" fill="${cfg.pillColor}" />
        <text x="118" y="52" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="800" fill="#ffffff" text-anchor="middle" letter-spacing="1.2">${catEscaped}</text>
      </g>

      <!-- Top Right Authentic Pure Seal -->
      <g filter="url(#badgeShadow)">
        <rect x="${width - 180}" y="28" width="150" height="38" rx="19" fill="#14532d" fill-opacity="0.94" stroke="#86efac" stroke-width="1.8" />
        <text x="${width - 105}" y="52" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12.5" font-weight="800" fill="#ffffff" text-anchor="middle" letter-spacing="0.6">100% PURE</text>
      </g>

      <!-- Bottom Center Spec Badge -->
      <g filter="url(#badgeShadow)">
        <rect x="45" y="${height - 106}" width="${width - 90}" height="80" rx="20" fill="url(#grad_${cfg.filename})" stroke="#fef08a" stroke-width="2.2" />
        <text x="${width / 2}" y="${height - 62}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="26" font-weight="900" fill="#ffffff" text-anchor="middle" letter-spacing="0.8">${titleEscaped}</text>
        <text x="${width / 2}" y="${height - 38}" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="12" font-weight="700" fill="#fef08a" text-anchor="middle" letter-spacing="2.2">${subEscaped}</text>
      </g>
    </svg>
    `;

    const outWebp = await sharp({
      create: {
        width,
        height,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    })
      .composite([
        { input: resizedProduct, left, top },
        { input: Buffer.from(svgBadge), left: 0, top: 0 },
      ])
      .webp({ quality: 92 })
      .toBuffer();

    const backendPath = path.join(BACKEND_UPLOAD_DIR, `${cfg.filename}.webp`);
    fs.writeFileSync(backendPath, outWebp);
  }

  console.log(`✅ Successfully generated all 24 distinct packaging images in backend uploads!`);
}

// Execute when invoked directly
if (process.argv[1]?.endsWith("generate-product-images.ts") || process.argv[1]?.endsWith("generate-product-images.js")) {
  generateAllProductImages().catch(console.error);
}
