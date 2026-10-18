/**
 * Mock Products Dataset for Gopal Camphor Logistics (Rule 1, Rule 9)
 * Categories: Camphor, Incense, Pooja essentials
 * Ready with default regional pricing rules
 */

export interface MockProduct {
  name: string;
  code: string;
  category: "Camphor" | "Incense" | "Pooja essentials";
  unit: string;
  description: string;
  image: string;
  images?: string[];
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
    image: "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=500&auto=format&fit=crop&q=80",
    images: [
      "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=500&auto=format&fit=crop&q=80"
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
    image: "https://images.unsplash.com/photo-1615397349754-cfa2066a298e?w=500&auto=format&fit=crop&q=80",
    images: [
      "https://images.unsplash.com/photo-1615397349754-cfa2066a298e?w=500&auto=format&fit=crop&q=80"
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
    image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=500&auto=format&fit=crop&q=80",
    active: true,
    basePrice: 420,
  },
  {
    name: "Sandalwood Incense Sticks (Chandan)",
    code: "PRD-1004",
    category: "Incense",
    unit: "1 box (120 sticks)",
    description: "Pure Mysore sandalwood paste blended agarbatti. Soothing and long burning (approx 50 mins per stick).",
    image: "https://images.unsplash.com/photo-1602928321679-560bb453f190?w=500&auto=format&fit=crop&q=80",
    active: true,
    basePrice: 95,
  },
  {
    name: "Rose & Jasmine Agarbatti Combo",
    code: "PRD-1005",
    category: "Incense",
    unit: "1 combo pack (200 sticks)",
    description: "Natural floral extracts of Madurai Malli and freshly picked damask roses for pleasant divine vibrations.",
    image: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=500&auto=format&fit=crop&q=80",
    active: true,
    basePrice: 135,
  },
  {
    name: "Traditional Pancha Deepam Pooja Oil",
    code: "PRD-1006",
    category: "Pooja essentials",
    unit: "1 Litre bottle",
    description: "Sacred blend of 5 pure oils: Sesame, Castor, Mahua, Mustard, and Ghee with sugandhadravyas.",
    image: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=80",
    active: true,
    basePrice: 210,
  },
  {
    name: "Handmade Round Cotton Wicks",
    code: "PRD-1007",
    category: "Pooja essentials",
    unit: "1 pack (200 wicks)",
    description: "Soft unbleached virgin cotton wicks shaped by hand for steady flame in brass diyas.",
    image: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=500&auto=format&fit=crop&q=80",
    active: true,
    basePrice: 45,
  },
  {
    name: "Long Akhand Jyot Braided Wicks",
    code: "PRD-1008",
    category: "Pooja essentials",
    unit: "1 pack (50 wicks)",
    description: "Extra long 10-inch braided cotton wicks designed for continuous festival deepam and temple lamps.",
    image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=500&auto=format&fit=crop&q=80",
    active: true,
    basePrice: 65,
  },
  {
    name: "Sambrani Herbal Dhoop Cups",
    code: "PRD-1009",
    category: "Incense",
    unit: "1 box (12 cups)",
    description: "Natural benzoin tree resin cups that emit rich auspicious temple smoke without coal.",
    image: "https://images.unsplash.com/photo-1506880018603-83d5b814b5a6?w=500&auto=format&fit=crop&q=80",
    active: true,
    basePrice: 110,
  },
];
