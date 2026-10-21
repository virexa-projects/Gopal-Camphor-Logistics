/**
 * Mock Products Dataset for Gopal Camphor Logistics (Rule 1, Rule 9)
 * Categories: Camphor, Incense, Pooja essentials, Dhoop, Oils
 * Ready with default regional pricing rules and 6 local WebP upload images per product.
 */

export interface MockProduct {
  name: string;
  code: string;
  category: "Camphor" | "Incense" | "Pooja essentials" | "Dhoop" | "Oils" | string;
  unit: string;
  description: string;
  image: string;
  images: string[];
  active: boolean;
  basePrice: number;
}

export const MOCK_PRODUCTS: MockProduct[] = [
  {
    name: "Camphor Tablets (Pure Ritual Jar)",
    code: "PRD-1001",
    category: "Camphor",
    unit: "1 jar (100g)",
    description: "100% pure divine camphor tablets with serene aroma. Smokeless and leaves zero residue.",
    image: "/uploads/products/prd-1001-1.webp",
    images: [
      "/uploads/products/prd-1001-1.webp",
      "/uploads/products/prd-1001-2.webp",
      "/uploads/products/prd-1001-3.webp",
      "/uploads/products/prd-1001-4.webp",
      "/uploads/products/prd-1001-5.webp",
      "/uploads/products/prd-1001-6.webp",
    ],
    active: true,
    basePrice: 180,
  },
  {
    name: "Pure Bhimseni Camphor Crystals",
    code: "PRD-1002",
    category: "Camphor",
    unit: "250 g pack",
    description: "Raw, unrefined organic Bhimseni camphor crystals. Therapeutic grade suitable for ayurveda and sacred havans.",
    image: "/uploads/products/prd-1002-1.webp",
    images: [
      "/uploads/products/prd-1002-1.webp",
      "/uploads/products/prd-1002-2.webp",
      "/uploads/products/prd-1002-3.webp",
      "/uploads/products/prd-1002-4.webp",
      "/uploads/products/prd-1002-5.webp",
      "/uploads/products/prd-1002-6.webp",
    ],
    active: true,
    basePrice: 340,
  },
  {
    name: "Gopal Premium Camphor Cubes",
    code: "PRD-1003",
    category: "Camphor",
    unit: "500 g pouch",
    description: "Economical bulk pack of uniform camphor cubes for daily morning and evening aarti rituals.",
    image: "/uploads/products/prd-1003-1.webp",
    images: [
      "/uploads/products/prd-1003-1.webp",
      "/uploads/products/prd-1003-2.webp",
      "/uploads/products/prd-1003-3.webp",
      "/uploads/products/prd-1003-4.webp",
      "/uploads/products/prd-1003-5.webp",
      "/uploads/products/prd-1003-6.webp",
    ],
    active: true,
    basePrice: 420,
  },
  {
    name: "Sandalwood Incense Sticks (Chandan)",
    code: "PRD-1004",
    category: "Incense",
    unit: "1 box (120 sticks)",
    description: "Pure Mysore sandalwood paste blended agarbatti. Soothing and long burning (approx 50 mins per stick).",
    image: "/uploads/products/prd-1004-1.webp",
    images: [
      "/uploads/products/prd-1004-1.webp",
      "/uploads/products/prd-1004-2.webp",
      "/uploads/products/prd-1004-3.webp",
      "/uploads/products/prd-1004-4.webp",
      "/uploads/products/prd-1004-5.webp",
      "/uploads/products/prd-1004-6.webp",
    ],
    active: true,
    basePrice: 95,
  },
  {
    name: "Rose & Jasmine Agarbatti Combo",
    code: "PRD-1005",
    category: "Incense",
    unit: "1 combo pack (200 sticks)",
    description: "Natural floral extracts of Madurai Malli and freshly picked damask roses for pleasant divine vibrations.",
    image: "/uploads/products/prd-1005-1.webp",
    images: [
      "/uploads/products/prd-1005-1.webp",
      "/uploads/products/prd-1005-2.webp",
      "/uploads/products/prd-1005-3.webp",
      "/uploads/products/prd-1005-4.webp",
      "/uploads/products/prd-1005-5.webp",
      "/uploads/products/prd-1005-6.webp",
    ],
    active: true,
    basePrice: 135,
  },
  {
    name: "Traditional Pancha Deepam Pooja Oil",
    code: "PRD-1006",
    category: "Oils",
    unit: "1 Litre bottle",
    description: "Sacred blend of 5 pure oils: Sesame, Castor, Mahua, Mustard, and Ghee with sugandhadravyas.",
    image: "/uploads/products/prd-1006-1.webp",
    images: [
      "/uploads/products/prd-1006-1.webp",
      "/uploads/products/prd-1006-2.webp",
      "/uploads/products/prd-1006-3.webp",
      "/uploads/products/prd-1006-4.webp",
      "/uploads/products/prd-1006-5.webp",
      "/uploads/products/prd-1006-6.webp",
    ],
    active: true,
    basePrice: 210,
  },
  {
    name: "Handmade Round Cotton Wicks",
    code: "PRD-1007",
    category: "Pooja essentials",
    unit: "1 pack (200 wicks)",
    description: "Soft unbleached virgin cotton wicks shaped by hand for steady flame in brass diyas.",
    image: "/uploads/products/prd-1007-1.webp",
    images: [
      "/uploads/products/prd-1007-1.webp",
      "/uploads/products/prd-1007-2.webp",
      "/uploads/products/prd-1007-3.webp",
      "/uploads/products/prd-1007-4.webp",
      "/uploads/products/prd-1007-5.webp",
      "/uploads/products/prd-1007-6.webp",
    ],
    active: true,
    basePrice: 45,
  },
  {
    name: "Long Akhand Jyot Braided Wicks",
    code: "PRD-1008",
    category: "Pooja essentials",
    unit: "1 pack (50 wicks)",
    description: "Extra long 10-inch braided cotton wicks designed for continuous festival deepam and temple lamps.",
    image: "/uploads/products/prd-1008-1.webp",
    images: [
      "/uploads/products/prd-1008-1.webp",
      "/uploads/products/prd-1008-2.webp",
      "/uploads/products/prd-1008-3.webp",
      "/uploads/products/prd-1008-4.webp",
      "/uploads/products/prd-1008-5.webp",
      "/uploads/products/prd-1008-6.webp",
    ],
    active: true,
    basePrice: 65,
  },
  {
    name: "Sambrani Herbal Dhoop Cups",
    code: "PRD-1009",
    category: "Dhoop",
    unit: "1 box (12 cups)",
    description: "Natural benzoin tree resin cups that emit rich auspicious temple smoke without coal.",
    image: "/uploads/products/prd-1009-1.webp",
    images: [
      "/uploads/products/prd-1009-1.webp",
      "/uploads/products/prd-1009-2.webp",
      "/uploads/products/prd-1009-3.webp",
      "/uploads/products/prd-1009-4.webp",
      "/uploads/products/prd-1009-5.webp",
      "/uploads/products/prd-1009-6.webp",
    ],
    active: true,
    basePrice: 110,
  },
];
