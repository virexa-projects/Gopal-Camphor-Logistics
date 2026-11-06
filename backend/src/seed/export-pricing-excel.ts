import ExcelJS from "exceljs";
import * as fs from "fs";
import * as path from "path";

export interface PricingRow {
  code: string;
  category?: string;
  product: string;
  pack?: string;
  basicRate: number;
  salesRate: number;
  mrp: number;
}

function getCategory(product: string): string {
  const u = product.toUpperCase();
  if (u.includes("BORNEAL")) return "Borneal";
  if (u.includes("KUMKUM")) return "Kumkum";
  if (u.includes("VIBUTHI")) return "Vibuthi";
  if (u.includes("ROSE WATER")) return "Rose Water";
  if (u.includes("SAMBRANI")) return "Sambrani";
  if (u.includes("POOJA POWDER")) return "Pooja Powder";
  if (u.includes("POOJA TABLES") || u.includes("POOJA TABLETS")) return "Pooja Tablets";
  return "Camphor";
}

function extractPack(code: string, product: string): string {
  const u = (product + " " + code).toUpperCase();

  // Specific weights & volumes first
  if (u.includes("1 KG") || u.includes("1KG") || u.includes("1000 GOPALCAMPHOR") || u.includes("1000 PL")) {
    if (u.includes("POU")) return "1 Kg Pouch";
    if (u.includes("PL")) return "1 Kg Jar (PL)";
    return "1 Kg";
  }
  if (u.includes("500 GR") || u.includes("500G") || u.includes("500 GR PL") || u.includes("500 PL")) {
    if (u.includes("POU")) return "500g Pouch";
    if (u.includes("PL")) return "500g Jar (PL)";
    return "500g";
  }
  if (u.includes("250 GR") || u.includes("250G") || u.includes("250 PL")) {
    if (u.includes("POU")) return "250g Pouch";
    if (u.includes("PL")) return "250g Jar (PL)";
    return "250g";
  }
  if (u.includes("200 GR") || u.includes("200G") || u.includes("200 PL")) {
    return u.includes("PL") ? "200g Jar (PL)" : "200g";
  }
  if (u.includes("150 PL")) return "150 Jar (PL)";
  if (u.includes("120 GR") || u.includes("120G") || u.includes("120 GR PL")) {
    return u.includes("PL") ? "120g Jar (PL)" : "120g Pouch";
  }
  if (u.includes("100 GR") || u.includes("100G") || u.includes("100 PL")) {
    return u.includes("PL") ? "100g Jar (PL)" : "100g Pouch";
  }
  if (u.includes("75 GR") || u.includes("75 PL")) return "75g Jar (PL)";
  if (u.includes("50 GR") || u.includes("50G") || u.includes("50 PL")) {
    return u.includes("PL") ? "50g Jar (PL)" : "50g Pouch";
  }
  if (u.includes("40 GR") || u.includes("40G")) return "40g Pouch";
  if (u.includes("30 GR") || u.includes("30G")) return "30g Pouch";
  if (u.includes("25 GR") || u.includes("25G") || u.includes("25 PL")) {
    return u.includes("PL") ? "25g Jar (PL)" : "25g Pouch";
  }
  if (u.includes("20 GR") || u.includes("20G")) {
    return u.includes("PL") ? "20g Jar (PL)" : "20g Pouch";
  }
  if (u.includes("15 GR") || u.includes("15 POU")) return "15g Pouch";
  if (u.includes("14 GR") || u.includes("14 Gr PL")) return "14g Jar (PL)";
  if (u.includes("10 GR") || u.includes("10 POU")) return "10g Pouch";
  if (u.includes("5 GR") || u.includes("5 Gr PL")) {
    return u.includes("PL") ? "5g Jar (PL)" : "5g Pouch";
  }

  // Liquids (Rose Water)
  if (u.includes("1 L")) return "1 Litre Bottle";
  if (u.includes("500 ML")) return "500 ML Bottle";
  if (u.includes("300 ML")) return "300 ML Bottle";
  if (u.includes("200 ML")) return "200 ML Bottle";
  if (u.includes("100 ML")) return "100 ML Bottle";
  if (u.includes("50 ML")) return "50 ML Bottle";

  // Tablets / Slabs
  if (u.includes("150 T") || u.includes("150 TABLETS") || u.includes("/150")) return "150 Tablets";
  if (u.includes("/100") || u.includes("100 T") || u.includes("100T") || u.includes("100 TABLETS")) return "100 Pcs Slab";
  if (u.includes("/50") || u.includes("50 T") || u.includes("50T") || u.includes("50 TABLETS")) return "50 Pcs Slab";
  if (u.includes("/34")) return "34 Pcs Slab";
  if (u.includes("/20")) return "20 Pcs Slab";
  if (u.includes("/25")) return "25 Pcs Slab";
  if (u.includes("/40")) return "40 Pcs Slab";

  // Samples & General packaging
  if (u.includes("SAMPLE PACK") || u.includes("SAMPLE")) return "Sample Pack";
  if (u.includes("POUCH") || u.includes("POU")) return "Pouch";
  if (u.includes("PL")) return "Jar (PL)";
  if (u.includes("BOX") || u.includes("NO.")) return "Box";

  return "Box";
}

export const PRICING_DATA: PricingRow[] = [
  // 1. Box Packing
  { code: "G0", product: "NO.0. GOPAL CAMPHOR", basicRate: 35.00, salesRate: 41.30, mrp: 5.00 },
  { code: "G1", product: "NO.1. GOPAL CAMPHOR", basicRate: 70.00, salesRate: 82.60, mrp: 10.00 },
  { code: "G1 H (1.1UNIT)", product: "NO.1.H GOPAL CAMPHOR (1.1UNIT)", basicRate: 70.00, salesRate: 82.60, mrp: 10.00 },
  { code: "G1 F or G1 E", product: "NO.1 E. GOPAL CAMPHOR", basicRate: 62.72, salesRate: 74.00, mrp: 12.00 },
  { code: "G2", product: "NO.2. GOPAL CAMPHOR", basicRate: 102.00, salesRate: 120.35, mrp: 15.00 },
  { code: "G2 H(1.1UNIT)", product: "NO.2 H. GOPAL CAMPHOR (1.1UNIT)", basicRate: 102.00, salesRate: 120.35, mrp: 15.00 },
  { code: "G 2 F or G 2 E", product: "NO.2.E GOPAL CAMPHOR", basicRate: 77.97, salesRate: 92.00, mrp: 18.00 },
  { code: "G3", product: "NO.3. GOPAL CAMPHOR", basicRate: 140.00, salesRate: 165.19, mrp: 20.00 },
  { code: "G3 H (1.1UNIT)", product: "NO.3.H GOPAL CAMPHOR (1.1UNIT)", basicRate: 140.00, salesRate: 165.19, mrp: 20.00 },
  { code: "G 3 E or G F", product: "NO.3.E GOPAL CAMPHOR", basicRate: 113.57, salesRate: 134.00, mrp: 27.00 },
  { code: "G30(3Siz)", product: "NO.30. GOPAL CAMPHOR", basicRate: 102.00, salesRate: 120.35, mrp: 20.00 },
  { code: "G10", product: "NO.10. GOPAL CAMPHOR", basicRate: 176.00, salesRate: 207.67, mrp: 25.00 },
  { code: "G10 H (1.1 UNIT)", product: "NO.10 H. GOPAL CAMPHOR (1.1UNIT)", basicRate: 176.00, salesRate: 207.67, mrp: 25.00 },
  { code: "G10 E or G10 F", product: "NO.10.E GOPAL CAMPHOR", basicRate: 152.55, salesRate: 180.00, mrp: 36.00 },
  { code: "G10 A", product: "NO.10 A GOPAL CAMPHOR", basicRate: 81.36, salesRate: 96.00, mrp: 15.00 },
  { code: "G10 B", product: "NO.10 B GOPAL CAMPHOR", basicRate: 102.00, salesRate: 120.35, mrp: 18.00 },
  { code: "G10 C", product: "NO.10 C GOPAL CAMPHOR", basicRate: 128.00, salesRate: 151.03, mrp: 20.00 },
  { code: "G10 GOLD", product: "NO.10 GOLD GOPAL CAMPHOR", basicRate: 212.00, salesRate: 250.15, mrp: 35.00 },
  { code: "G11", product: "No. 11 GOPAL CAMPHOR", basicRate: 848.00, salesRate: 1000.59, mrp: 120.00 },
  { code: "G18", product: "No. 18 GOPAL CAMPHOR", basicRate: 706.00, salesRate: 833.04, mrp: 100.00 },
  { code: "G19", product: "No. 19 GOPAL CAMPHOR", basicRate: 636.00, salesRate: 750.44, mrp: 120.00 },
  { code: "G24 BOX", product: "NO.24. GOPAL CAMPHOR", basicRate: 34.00, salesRate: 40.12, mrp: 5.00 },
  { code: "G27", product: "No. 27 GOPAL CAMPHOR", basicRate: 67.80, salesRate: 80.00, mrp: 10.00 },
  { code: "G27 H (1.1UNIT)", product: "NO. 27 H GOPAL CAMPHOR (1.1UNIT)", basicRate: 67.80, salesRate: 80.00, mrp: 10.00 },
  { code: "G48", product: "No. 48 GOPAL CAMPHOR", basicRate: 62.72, salesRate: 74.00, mrp: 10.00 },
  { code: "G4", product: "No. 4 GOPAL CAMPHOR", basicRate: 127.00, salesRate: 149.85, mrp: 20.00 },
  { code: "G5", product: "No. 5 GOPAL CAMPHOR", basicRate: 280.00, salesRate: 330.38, mrp: 40.00 },
  { code: "G6", product: "No. 6 GOPAL CAMPHOR", basicRate: 386.00, salesRate: 455.46, mrp: 55.00 },
  { code: "G7", product: "No. 7 GOPAL CAMPHOR", basicRate: 424.00, salesRate: 500.32, mrp: 60.00 },
  { code: "G8", product: "No. 8 GOPAL CAMPHOR", basicRate: 318.00, salesRate: 375.22, mrp: 45.00 },
  { code: "G9", product: "No. 9 GOPAL CAMPHOR", basicRate: 424.00, salesRate: 500.30, mrp: 60.00 },
  { code: "No.1 R", product: "No.1 R GOPAL CAMPHOR", basicRate: 70.00, salesRate: 82.60, mrp: 14.00 },
  { code: "No.2 R", product: "NO.2 R GOPAL CAMPHOR", basicRate: 102.00, salesRate: 120.35, mrp: 20.00 },
  { code: "No. 3 R", product: "No.3 R GOPAL CAMPHOR", basicRate: 140.00, salesRate: 165.19, mrp: 27.00 },
  { code: "No. 4 R", product: "No.4 R GOPAL CAMPHOR", basicRate: 127.00, salesRate: 149.85, mrp: 25.00 },
  { code: "No. 5 R", product: "No.5 R GOPAL CAMPHOR", basicRate: 280.00, salesRate: 330.38, mrp: 55.00 },
  { code: "No. 6 R", product: "No.6 R GOPAL CAMPHOR", basicRate: 386.00, salesRate: 455.46, mrp: 80.00 },
  { code: "No. 8 R", product: "No.8 R GOPAL CAMPHOR", basicRate: 318.00, salesRate: 375.22, mrp: 63.00 },
  { code: "No. 9 R", product: "No.9 R GOPAL CAMPHOR", basicRate: 424.00, salesRate: 500.30, mrp: 84.00 },
  { code: "No. 10 R", product: "No.10 R GOPAL CAMPHOR", basicRate: 176.00, salesRate: 207.67, mrp: 35.00 },

  // 2. Single Pack
  { code: "G39/100", product: "No.39/100 GOPAL CAMPHOR", basicRate: 66.10, salesRate: 78.00, mrp: 100.00 },
  { code: "G39/50", product: "No.39/50 GOPAL CAMPHOR", basicRate: 66.10, salesRate: 78.00, mrp: 100.00 },
  { code: "G39/34 (Rs.3 SLAB)", product: "No.39/34 GOPAL CAMPHOR", basicRate: 66.11, salesRate: 78.00, mrp: 100.00 },
  { code: "G39/20 (Rs.5 SLAB)", product: "No.39/20 GOPAL CAMPHOR", basicRate: 63.56, salesRate: 75.00, mrp: 100.00 },
  { code: "G45/20(Rs.10SLAB)", product: "No.45/20 GOPAL CAMPHOR", basicRate: 105.94, salesRate: 125.00, mrp: 200.00 },
  { code: "G57/40(Rs.10SLAB)", product: "No.45/40 GOPAL CAMPHOR", basicRate: 203.40, salesRate: 240.00, mrp: 400.00 },
  { code: "G45/100", product: "No.45/100 GOPAL CAMPHOR", basicRate: 71.19, salesRate: 84.00, mrp: 100.00 },
  { code: "G45/50", product: "No.45/50 GOPAL CAMPHOR", basicRate: 71.19, salesRate: 84.00, mrp: 100.00 },
  { code: "S39/100", product: "No.39/100SARVAA CAMPHOR", basicRate: 58.48, salesRate: 69.00, mrp: 100.00 },
  { code: "S39/50", product: "No.39/50 SARVAA CAMPHOR", basicRate: 58.48, salesRate: 69.00, mrp: 100.00 },
  { code: "G33/50", product: "No.33/50 GOPAL Rs.1 TABLETS", basicRate: 30.51, salesRate: 36.00, mrp: 50.00 },
  { code: "G36/50 (Rs.1)", product: "No.36/50 GOPAL Rs.1 POO KATTI", basicRate: 33.05, salesRate: 39.00, mrp: 50.00 },
  { code: "G46/50(Rs.1)", product: "NO.46/50 GOPAL CAMPHOR (Rs.1)", basicRate: 35.60, salesRate: 42.00, mrp: 50.00 },
  { code: "G46/25(Rs.2)", product: "NO.46/25 GOPAL CAMPHOR (Rs.2)", basicRate: 35.60, salesRate: 42.00, mrp: 50.00 },
  { code: "G220/150 T", product: "No.220 GOPAL Rs.3/150 TABLETS", basicRate: 254.25, salesRate: 300.00, mrp: 450.00 },
  { code: "G230/ 100 T", product: "No.230 GOPAL Rs.5/100 TABLETS", basicRate: 254.25, salesRate: 300.00, mrp: 500.00 },
  { code: "G240 /50T", product: "No.240 GOPAL Rs.10/50 TABLETS", basicRate: 245.78, salesRate: 290.00, mrp: 500.00 },

  // 3. Pet Jar Packs
  { code: "NO.25 PL", product: "NO. 25 GOPAL CAMPHOR PL", basicRate: 240.00, salesRate: 283.20, mrp: 55.00 },
  { code: "NO.50 PL", product: "NO. 50 GOPAL CAMPHOR PL", basicRate: 575.00, salesRate: 678.50, mrp: 110.00 },
  { code: "NO.75 PL", product: "NO.75 GOPAL CAMPHOR PL", basicRate: 841.00, salesRate: 992.38, mrp: 165.00 },
  { code: "NO.100 PL", product: "NO. 100 GOPAL CAMPHOR PL", basicRate: 1117.00, salesRate: 1318.06, mrp: 220.00 },
  { code: "NO. 150 PL", product: "NO. 150 GOPAL CAMPHOR PL", basicRate: 1634.00, salesRate: 1928.12, mrp: 330.00 },
  { code: "NO.200 PL", product: "NO. 200 GOPAL CAMPHOR PL", basicRate: 2314.00, salesRate: 2730.52, mrp: 440.00 },
  { code: "NO.250 PL", product: "NO.250 GOPAL CAMPHOR PL (SINGLE)", basicRate: 303.00, salesRate: 357.54, mrp: 550.00 },
  { code: "NO. 500 PL", product: "NO.500 GOPAL CAMPHOR PL (SINGLE)", basicRate: 588.00, salesRate: 693.84, mrp: 1100.00 },
  { code: "NO.1000 PL", product: "NO.1000 GOPALCAMPHOR PL(SINGLE)", basicRate: 1270.00, salesRate: 1498.60, mrp: 2200.00 },
  { code: "G5 PL", product: "NO.5 PL GOPAL CAMPHOR", basicRate: 173.00, salesRate: 204.13, mrp: 35.00 },
  { code: "G10s PL", product: "NO.10s PL GOPAL CAMPHOR", basicRate: 67.00, salesRate: 79.06, mrp: 15.00 },
  { code: "G10w PL", product: "NO.10w PL GOPAL CAMPHOR", basicRate: 67.00, salesRate: 79.06, mrp: 15.00 },
  { code: "G5 s PL", product: "NO 5s PL GOPAL CAMPHOR", basicRate: 32.04, salesRate: 37.80, mrp: 7.00 },
  { code: "G5 C PL", product: "NO 5 C PL GOPAL CAMPHOR", basicRate: 27.97, salesRate: 33.00, mrp: 7.00 },
  { code: "G5 W PL", product: "NO 5 W PLGOPAL CAMPHOR", basicRate: 32.04, salesRate: 37.80, mrp: 7.00 },
  { code: "G30 PL", product: "NO.30 PL GOPAL CAMPHOR", basicRate: 195.00, salesRate: 230.09, mrp: 35.00 },
  { code: "G300", product: "No. 300 GOPAL CAMPHOR", basicRate: 407.00, salesRate: 480.24, mrp: 60.00 },
  { code: "G3 PL", product: "NO.3 PL GOPAL CAMPHOR", basicRate: 135.60, salesRate: 160.00, mrp: 25.00 },
  { code: "G4 PL", product: "NO.4 PL GOPAL CAMPHOR", basicRate: 466.00, salesRate: 549.85, mrp: 80.00 },
  { code: "No. 40 PL", product: "NO 40 PL GOPAL CAMPHOR", basicRate: 288.00, salesRate: 339.82, mrp: 50.00 },
  { code: "G52 PL", product: "NO.52 PL GOPAL CAMPHOR", basicRate: 500.00, salesRate: 589.97, mrp: 100.00 },
  { code: "G50", product: "No. 50 GOPAL CAMPHOR", basicRate: 479.00, salesRate: 565.19, mrp: 115.00 },
  { code: "G51", product: "No. 51 GOPAL CAMPHOR", basicRate: 2525.55, salesRate: 2980.00, mrp: 490.00 },
  { code: "G55", product: "NO. 55 GOPAL CAMPHOR", basicRate: 490.00, salesRate: 578.17, mrp: 125.00 },
  { code: "G42 Square", product: "NO. 42 GOPAL CAMPHOR", basicRate: 543.00, salesRate: 640.71, mrp: 150.00 },
  { code: "G7 PL", product: "NO. 7 GOPAL CAMPHOR PL", basicRate: 699.00, salesRate: 824.78, mrp: 175.00 },
  { code: "G11 PL", product: "NO.11 PL GOPAL CAMPHOR", basicRate: 1347.00, salesRate: 1589.38, mrp: 285.00 },
  { code: "G12", product: "No. 12 GOPAL CAMPHOR", basicRate: 1644.00, salesRate: 1939.82, mrp: 325.00 },
  { code: "G15", product: "No. 15 GOPAL CAMPHOR", basicRate: 1983.00, salesRate: 2339.82, mrp: 445.00 },
  { code: "No.65", product: "NO. 65 GOPAL CAMPHOR", basicRate: 284.00, salesRate: 335.10, mrp: 55.00 },
  { code: "No.62", product: "NO. 62 GOPAL CAMPHOR", basicRate: 284.00, salesRate: 335.10, mrp: 55.00 },
  { code: "No.60", product: "NO. 60 GOPAL CAMPHOR", basicRate: 312.00, salesRate: 368.14, mrp: 60.00 },
  { code: "No.70", product: "NO. 70 GOPAL CAMPHOR", basicRate: 339.00, salesRate: 400.00, mrp: 65.00 },
  { code: "No.61", product: "NO. 61 GOPAL CAMPHOR", basicRate: 726.00, salesRate: 856.64, mrp: 145.00 },
  { code: "No.72", product: "NO. 72 GOPAL CAMPHOR", basicRate: 800.00, salesRate: 943.95, mrp: 160.00 },
  { code: "No.75", product: "NO. 75 GOPAL CAMPHOR", basicRate: 992.00, salesRate: 1170.50, mrp: 195.00 },
  { code: "No.80", product: "NO. 80 GOPAL CAMPHOR", basicRate: 1377.00, salesRate: 1624.78, mrp: 270.00 },
  { code: "No.82", product: "NO. 82 GOPAL CAMPHOR", basicRate: 895.00, salesRate: 1056.05, mrp: 200.00 },
  { code: "No.84", product: "NO. 84 GOPAL CAMPHOR", basicRate: 424.00, salesRate: 500.30, mrp: 110.00 },
  { code: "No.85", product: "NO. 85 GOPAL CAMPHOR", basicRate: 180.00, salesRate: 212.39, mrp: 45.00 },
  { code: "No.87", product: "NO. 87 GOPAL CAMPHOR", basicRate: 2272.00, salesRate: 2680.83, mrp: 500.00 },
  { code: "No.10 A PL", product: "NO 10 A PL GOPAL CAMPHOR", basicRate: 57.00, salesRate: 67.26, mrp: 15.00 },
  { code: "No.20 A PL", product: "NO 20 A PL GOPAL CAMPHOR", basicRate: 114.00, salesRate: 134.51, mrp: 25.00 },
  { code: "No.30 A PL", product: "NO. 30 A PL GOPAL CAMPHOR", basicRate: 333.00, salesRate: 392.94, mrp: 50.00 },
  { code: "NO.40 A PL", product: "NO. 40 A PL GOPAL CAMPHOR", basicRate: 621.00, salesRate: 732.78, mrp: 90.00 },
  { code: "NO. 50 A PL", product: "NO. 50 A PL GOPAL CAMPHOR", basicRate: 1155.00, salesRate: 1362.90, mrp: 175.00 },

  // 4. Pouch Packs
  { code: "NO. 100", product: "GOPAL CAMPHOR POUCH", basicRate: 1208.00, salesRate: 1425.44, mrp: 220.00 },
  { code: "NO. 50", product: "GOPAL CAMPHOR POUCH", basicRate: 600.00, salesRate: 708.00, mrp: 110.00 },
  { code: "NO. 40", product: "GOPAL CAMPHOR POUCH", basicRate: 478.00, salesRate: 564.04, mrp: 88.00 },
  { code: "NO. 35", product: "GOPAL CAMPHOR POUCH", basicRate: 416.00, salesRate: 490.88, mrp: 77.00 },
  { code: "NO. 25", product: "GOPAL CAMPHOR POUCH", basicRate: 295.00, salesRate: 348.10, mrp: 55.00 },
  { code: "NO. 20", product: "GOPAL CAMPHOR POUCH", basicRate: 235.00, salesRate: 277.30, mrp: 44.00 },
  { code: "NO. 15", product: "GOPAL CAMPHOR POUCH", basicRate: 174.00, salesRate: 205.32, mrp: 33.00 },
  { code: "NO. 10", product: "GOPAL CAMPHOR POUCH", basicRate: 117.00, salesRate: 138.06, mrp: 22.00 },
  { code: "NO. 8", product: "GOPAL CAMPHOR POUCH", basicRate: 93.00, salesRate: 109.74, mrp: 18.00 },
  { code: "NO. 7", product: "GOPAL CAMPHOR POUCH", basicRate: 81.00, salesRate: 95.58, mrp: 16.00 },
  { code: "NO. 5", product: "GOPAL CAMPHOR POUCH", basicRate: 56.00, salesRate: 66.08, mrp: 11.00 },
  { code: "NO. 250", product: "GOPAL CAMPHOR POUCH (SINGLE)", basicRate: 304.00, salesRate: 358.72, mrp: 550.00 },
  { code: "NO. 500", product: "GOPAL CAMPHOR POUCH (SINGLE)", basicRate: 612.00, salesRate: 722.16, mrp: 1100.00 },

  // 5. Pouch Net Weight
  { code: "G25 Gr POU", product: "25 Gr GOPAL CAMPHOR POUCH", basicRate: 336.00, salesRate: 396.48, mrp: 75.00 },
  { code: "G 40Gr POU", product: "40 Gr GOPAL CAMPHOR POUCH", basicRate: 534.00, salesRate: 630.12, mrp: 120.00 },
  { code: "G50 Gr POU", product: "50 Gr GOPAL CAMPHOR POUCH", basicRate: 659.00, salesRate: 777.62, mrp: 150.00 },
  { code: "G100 Gr POU", product: "100 Gr GOPAL CAMPHOR POUCH", basicRate: 1292.00, salesRate: 1524.56, mrp: 300.00 },
  { code: "G250 Gr POU", product: "250 Gr GOPAL CAMPHOR POUCH", basicRate: 324.00, salesRate: 382.32, mrp: 750.00 },
  { code: "G500 Gr POU", product: "500 Gr GOPAL CAMPHOR POUCH", basicRate: 646.00, salesRate: 762.28, mrp: 1500.00 },
  { code: "G 1 KG POU", product: "1 Kg GOPAL CAMPHOR POUCH", basicRate: 1272.00, salesRate: 1500.96, mrp: 3000.00 },

  // 6. Pet Jar Net Weight
  { code: "G25 Gr PL", product: "25 Gr GOPAL CAMPHOR PL (NET)", basicRate: 423.00, salesRate: 499.14, mrp: 75.00 },
  { code: "G50 Gr PL", product: "50 Gr GOPAL CAMPHOR PL (NET)", basicRate: 774.00, salesRate: 913.32, mrp: 150.00 },
  { code: "G75 Gr PL", product: "75 Gr GOPAL CAMPHOR PL (NET)", basicRate: 1149.00, salesRate: 1355.82, mrp: 225.00 },
  { code: "G100 Gr PL", product: "100 Gr GOPAL CAMPHOR PL (NET)", basicRate: 1468.00, salesRate: 1732.24, mrp: 300.00 },

  // 7. GOPAL BORNEAL (Pure Bhimseni / Borneol)
  { code: "KBSM", product: "GOPAL BORNEAL SAMPLE PACK", basicRate: 570.00, salesRate: 672.60, mrp: 1000.00 },
  { code: "KB05", product: "GOPAL BORNEAL 5 Gr PL", basicRate: 191.00, salesRate: 225.38, mrp: 42.00 },
  { code: "KB14", product: "GOPAL BORNEAL 14 Gr PL", basicRate: 455.00, salesRate: 536.90, mrp: 100.00 },
  { code: "KB250", product: "GOPAL BORNEAL 250 Gr POUCH", basicRate: 690.00, salesRate: 814.20, mrp: 1500.00 },
  { code: "KB500", product: "GOPAL BORNEAL 500 Gr POUCH", basicRate: 1275.00, salesRate: 1504.50, mrp: 2800.00 },
  { code: "KB 1 KG", product: "GOPAL BORNEAL 1 Kg POUCH", basicRate: 2425.00, salesRate: 2861.50, mrp: 3400.00 },
  { code: "KB25 PL", product: "GOPAL BORNEAL 25 gr PL", basicRate: 815.00, salesRate: 961.70, mrp: 185.00 },
  { code: "KB50 PL", product: "GOPAL BORNEAL 50 gr PL", basicRate: 1435.00, salesRate: 1693.30, mrp: 320.00 },
  { code: "KB75 PL", product: "GOPAL BORNEAL 75 gr PL", basicRate: 2015.00, salesRate: 2377.70, mrp: 450.00 },
  { code: "KB100 PL", product: "GOPAL BORNEAL 100 gr PL", basicRate: 2670.00, salesRate: 3150.60, mrp: 600.00 },
  { code: "KB200 PL", product: "GOPAL BORNEAL 200 gr PL", basicRate: 5150.00, salesRate: 6077.00, mrp: 1150.00 },
  { code: "KB500 PL", product: "GOPAL BORNEAL 500 gr PL", basicRate: 12450.00, salesRate: 14691.00, mrp: 2800.00 },

  // 8. SARVAA POOJA POWDER
  { code: "PS10", product: "Sarvaa Pooja Powder 10 Gr", basicRate: 60.00, salesRate: 63.00, mrp: 12.00 },
  { code: "PS50", product: "Sarvaa Pooja Powder 50 Gr", basicRate: 283.00, salesRate: 297.15, mrp: 60.00 },
  { code: "PS120", product: "Sarvaa Pooja Powder 120 Gr", basicRate: 597.00, salesRate: 626.85, mrp: 125.00 },
  { code: "PS250", product: "Sarvaa Pooja Powder 250 Gr", basicRate: 53.00, salesRate: 55.65, mrp: 110.00 },
  { code: "PS500", product: "Sarvaa Pooja Powder 500 Gr", basicRate: 102.00, salesRate: 107.10, mrp: 215.00 },
  { code: "PS 1KG", product: "Sarvaa Pooja Powder 1 KG", basicRate: 200.00, salesRate: 210.00, mrp: 420.00 },

  // 9. SARVAAA POOJA TABLES / TABLETS
  { code: "PS 25 T PL", product: "SARVAAA POOJA TABLES 25 Gr PL", basicRate: 72.00, salesRate: 75.60, mrp: 15.00 },
  { code: "PS 50 T PL", product: "SARVAAA POOJA TABLES 50 Gr PL", basicRate: 187.00, salesRate: 196.35, mrp: 40.00 },
  { code: "PS 100 T PL", product: "SARVAAA POOJA TABLES 100 Gr PL", basicRate: 290.00, salesRate: 304.50, mrp: 60.00 },

  // 10. GOPAL POOJA KUMKUM
  { code: "KS SAMPLE", product: "GOPAL POOJA KUMKUM SAMPLE PACK", basicRate: 25.00, salesRate: 25.00, mrp: 5.00 },
  { code: "KS 5 Gr POU", product: "GOPAL POOJA KUMKUM 5 Gr POUCH", basicRate: 39.00, salesRate: 39.00, mrp: 8.00 },
  { code: "KS 20 Gr PL", product: "GOPAL POOJA KUMKUM 20 Gr POUCH", basicRate: 166.00, salesRate: 166.00, mrp: 35.00 },
  { code: "KS 25 Gr POU", product: "GOPAL POOJA KUMKUM 25 Gr POUCH", basicRate: 125.00, salesRate: 125.00, mrp: 25.00 },
  { code: "KS 50 Gr POU", product: "GOPAL POOJA KUMKUM 50 Gr POUCH", basicRate: 315.00, salesRate: 315.00, mrp: 65.00 },
  { code: "KS 50 Gr PL", product: "GOPAL POOJA KUMKUM 50 Gr PL", basicRate: 452.00, salesRate: 452.00, mrp: 90.00 },
  { code: "KS 120 Gr PL", product: "GOPAL POOJA KUMKUM 120 Gr PL", basicRate: 1011.00, salesRate: 1011.00, mrp: 200.00 },
  { code: "KS 250 Gr", product: "GOPAL POOJA KUMKUM 250 Gr POUCH", basicRate: 145.00, salesRate: 145.00, mrp: 290.00 },
  { code: "KS 500 Gr", product: "GOPAL POOJA KUMKUM 500 Gr POUCH", basicRate: 282.00, salesRate: 282.00, mrp: 560.00 },
  { code: "KS 1 KG", product: "GOPAL POOJA KUMKUM 1 Kg POUCH", basicRate: 549.00, salesRate: 549.00, mrp: 1100.00 },

  // 11. SARVAA POOJA KUMKUM (2nd)
  { code: "KS 10 Gr POU (2nd)", product: "SARVAA POOJA KUMKUM 10 Gr POUCH (2nd)", basicRate: 29.50, salesRate: 29.50, mrp: 6.00 },
  { code: "KS 15 POU (2nd)", product: "SARVAA POOJA KUMKUM 15 Gr POUCH (2nd)", basicRate: 34.00, salesRate: 34.00, mrp: 7.00 },
  { code: "KS 20 Gr POU (2nd )", product: "SARVAA POOJA KUMKUM 20 Gr POUCH (2nd)", basicRate: 41.00, salesRate: 41.00, mrp: 8.00 },
  { code: "KS 30 Gr POU (2nd)", product: "SARVAA POOJA KUMKUM 30 Gr POUCH (2nd)", basicRate: 60.00, salesRate: 60.00, mrp: 12.00 },
  { code: "KS 40 Gr POU (2nd)", product: "SARVAA POOJA KUMKUM 40 Gr POUCH (2nd)", basicRate: 70.00, salesRate: 70.00, mrp: 15.00 },
  { code: "KS 250 Gr (2nd)", product: "SARVAA POOJA KUMKUM 250 Gr POUCH (2nd)", basicRate: 60.00, salesRate: 60.00, mrp: 120.00 },
  { code: "KS 500 Gr (2nd)", product: "SARVAA POOJA KUMKUM 500 Gr POUCH (2nd)", basicRate: 108.00, salesRate: 108.00, mrp: 215.00 },
  { code: "KS 1 Kg (2nd)", product: "SARVAA POOJA KUMKUM 1 Kg POUCH (2nd)", basicRate: 200.00, salesRate: 200.00, mrp: 400.00 },

  // 12. SARVAA ROSE WATER
  { code: "OS 50", product: "SARVAA ROSE WATER 50 ML", basicRate: 141.00, salesRate: 166.38, mrp: 30.00 },
  { code: "OS 100", product: "SARVAA ROSE WATER 100 ML", basicRate: 182.00, salesRate: 214.76, mrp: 45.00 },
  { code: "OS 200", product: "SARVAA ROSE WATER 200 ML", basicRate: 238.00, salesRate: 280.84, mrp: 55.00 },
  { code: "OS 300", product: "SARVAA ROSE WATER 300 ML", basicRate: 310.00, salesRate: 365.80, mrp: 75.00 },
  { code: "OS 500", product: "SARVAA ROSE WATER 500 ML", basicRate: 443.00, salesRate: 522.74, mrp: 105.00 },
  { code: "OS 1 L", product: "SARVAA ROSE WATER 1 L", basicRate: 767.00, salesRate: 905.06, mrp: 180.00 },

  // 13. GOPAL POOJA VIBUTHI
  { code: "V10 POU", product: "GOPAL POOJA VIBUTHI POUCH 10 Gr", basicRate: 23.00, salesRate: 23.00, mrp: 5.00 },
  { code: "V 100 POU", product: "GOPAL POOJA VIBUTHI POUCH 100 Gr", basicRate: 103.00, salesRate: 103.00, mrp: 20.00 },
  { code: "V 15 POU", product: "GOPAL POOJA VIBUTHI POUCH 15 Gr", basicRate: 27.00, salesRate: 27.00, mrp: 6.00 },
  { code: "V 1 KG POU", product: "GOPAL POOJA VIBUTHI POUCH 1 Kg", basicRate: 79.00, salesRate: 79.00, mrp: 160.00 },
  { code: "V 20 POU", product: "GOPAL POOJA VIBUTHI POUCH 20 Gr", basicRate: 34.00, salesRate: 34.00, mrp: 7.00 },
  { code: "V 25 POU", product: "GOPAL POOJA VIBUTHI POUCH 25 Gr", basicRate: 38.00, salesRate: 38.00, mrp: 8.00 },
  { code: "V 250 POU", product: "GOPAL POOJA VIBUTHI POUCH 250 Gr", basicRate: 28.00, salesRate: 28.00, mrp: 60.00 },
  { code: "V 50 POU", product: "GOPAL POOJA VIBUTHI POUCH 50 Gr", basicRate: 55.00, salesRate: 55.00, mrp: 12.00 },
  { code: "V 500 POU", product: "GOPAL POOJA VIBUTHI POUCH 500 Gr", basicRate: 49.00, salesRate: 49.00, mrp: 100.00 },
  { code: "V 25 PL", product: "GOPAL POOJA VIBUTHI PL 25 Gr", basicRate: 56.00, salesRate: 56.00, mrp: 12.00 },

  // 14. GOPAL GOLDEN MIST SAMBRANI
  { code: "GGMS 50 Gr", product: "GOPAL GOLDEN MIST SAMBRANI 25 GR", basicRate: 530.00, salesRate: 556.50, mrp: 80.00 },
  { code: "GGMS 25 Gr", product: "GOPAL GOLDEN MIST SAMBRANI 50 GR", basicRate: 285.00, salesRate: 299.25, mrp: 40.00 },
  { code: "GGMS 100 Gr", product: "GOPAL GOLDEN MIST SAMBRANI 100 GR", basicRate: 1030.00, salesRate: 1081.50, mrp: 160.00 },
];

async function main() {
  const rootDir = process.cwd().endsWith("backend")
    ? path.resolve(process.cwd(), "..")
    : process.cwd();

  console.log(`Generating definitive pricing files with CATEGORY & PACK (${PRICING_DATA.length} items)...`);

  // 1. CSV with CATEGORY & PACK headers: CODE,CATEGORY,PRODUCT,PACK,BASIC RATE,SALES RATE,M.R.P
  const csvLines: string[] = ["CODE,CATEGORY,PRODUCT,PACK,BASIC RATE,SALES RATE,M.R.P"];
  for (const row of PRICING_DATA) {
    const category = getCategory(row.product);
    const pack = extractPack(row.code, row.product);
    const codeEsc = `"${row.code.replace(/"/g, '""')}"`;
    const catEsc = `"${category.replace(/"/g, '""')}"`;
    const prodEsc = `"${row.product.replace(/"/g, '""')}"`;
    const packEsc = `"${pack.replace(/"/g, '""')}"`;
    csvLines.push(`${codeEsc},${catEsc},${prodEsc},${packEsc},${row.basicRate.toFixed(2)},${row.salesRate.toFixed(2)},${row.mrp.toFixed(2)}`);
  }
  const csvContent = csvLines.join("\r\n");

  // 2. Excel (.xlsx) with CATEGORY & PACK columns
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Gopal Karpooram Logistics";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Pricing", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "CODE", key: "code", width: 20 },
    { header: "CATEGORY", key: "category", width: 18 },
    { header: "PRODUCT", key: "product", width: 42 },
    { header: "PACK", key: "pack", width: 18 },
    { header: "BASIC RATE", key: "basicRate", width: 15 },
    { header: "SALES RATE", key: "salesRate", width: 15 },
    { header: "M.R.P", key: "mrp", width: 15 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFC5E0B4" },
    };
    cell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FF808080" } },
      bottom: { style: "medium", color: { argb: "FF000000" } },
      left: { style: "thin", color: { argb: "FF808080" } },
      right: { style: "thin", color: { argb: "FF808080" } },
    };
  });

  PRICING_DATA.forEach((item, index) => {
    const category = getCategory(item.product);
    const pack = extractPack(item.code, item.product);
    const row = sheet.addRow({
      code: item.code,
      category,
      product: item.product,
      pack,
      basicRate: item.basicRate,
      salesRate: item.salesRate,
      mrp: item.mrp,
    });
    row.height = 20;

    const c1 = row.getCell(1);
    c1.alignment = { vertical: "middle", horizontal: "left" };
    c1.font = { name: "Arial", size: 10, bold: true };

    const c2 = row.getCell(2);
    c2.alignment = { vertical: "middle", horizontal: "center" };
    c2.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF1E40AF" } };

    const c3 = row.getCell(3);
    c3.alignment = { vertical: "middle", horizontal: "left" };
    c3.font = { name: "Arial", size: 10 };

    const c4 = row.getCell(4);
    c4.alignment = { vertical: "middle", horizontal: "center" };
    c4.font = { name: "Arial", size: 10, color: { argb: "FF475569" } };

    const c5 = row.getCell(5);
    c5.alignment = { vertical: "middle", horizontal: "right" };
    c5.numFmt = "#,##0.00";
    c5.font = { name: "Arial", size: 10, bold: true };

    const c6 = row.getCell(6);
    c6.alignment = { vertical: "middle", horizontal: "right" };
    c6.numFmt = "#,##0.00";
    c6.font = { name: "Arial", size: 10, bold: true };

    const c7 = row.getCell(7);
    c7.alignment = { vertical: "middle", horizontal: "right" };
    c7.numFmt = "#,##0.00";
    c7.font = { name: "Arial", size: 10, bold: true };

    [c1, c2, c3, c4, c5, c6, c7].forEach((c) => {
      c.border = {
        top: { style: "thin", color: { argb: "FFD0D0D0" } },
        bottom: { style: "thin", color: { argb: "FFD0D0D0" } },
        left: { style: "thin", color: { argb: "FFD0D0D0" } },
        right: { style: "thin", color: { argb: "FFD0D0D0" } },
      };
    });

    if (index % 2 === 1) {
      [c1, c2, c3, c4, c5, c6, c7].forEach((c) => {
        c.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF9FAF7" },
        };
      });
    }
  });

  // Save CSV
  const csvPath = path.resolve(rootDir, "Gopal_Camphor_Pricing.csv");
  fs.writeFileSync(csvPath, csvContent, "utf-8");
  console.log(`Saved ${csvPath}`);

  // Save XLSX
  const xlsxPath = path.resolve(rootDir, "Gopal_Camphor_Pricing.xlsx");
  await workbook.xlsx.writeFile(xlsxPath);
  console.log(`Saved ${xlsxPath}`);
}

main().catch(console.error);
