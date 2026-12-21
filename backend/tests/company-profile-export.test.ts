import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { generateOrderExcelBuffer } from "../src/utils/order-excel.js";
import { resolveCompanyDefaults } from "../src/utils/order-excel-layout.js";
import { renderInvoiceHtml } from "../src/utils/invoice-template.js";

describe("Company Profile integration in Sales Order Excel & Tax Invoice", () => {
  it("writes saved Company Profile seller fields into SALES ORDER header A3:A8 and invoice HTML", async () => {
    const companyProfile = {
      companyName: "GOPAL CAMPHOR TRADERS PVT LTD",
      address: "42, Raja Street",
      city: "Coimbatore",
      state: "Tamil Nadu",
      stateCode: "33",
      gstin: "33AABCU9603R1ZM",
      pan: "AABCU9603R",
      email: "sales@gopalcamphor.in",
    };

    const order = {
      orderNumber: "GK-1549",
      date: "2026-12-18",
      createdAt: "2026-12-18T10:00:00.000Z",
      storeName: "Sri Murugan Store",
      orderType: "order" as const,
      lines: [
        {
          code: "G1",
          productNo: "NO.1",
          category: "Camphor",
          name: "GOPAL CAMPHOR",
          unit: "Box",
          quantity: 2,
          unitPrice: 100,
          gstRate: 18,
          lineTotal: 200,
        },
      ],
      subtotal: 200,
      discount: 4,
      camphorDiscount: 4,
      otherDiscount: 0,
      camphorDiscountRate: 2,
      otherDiscountRate: 10,
      couponDiscount: 0,
      gst: 35.28,
      total: 231,
    };

    const buf = await generateOrderExcelBuffer(order, null, companyProfile);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("SALES ORDER")!;

    expect(ws).toBeDefined();
    expect(ws.getCell("A3").value).toBe("GOPAL CAMPHOR TRADERS PVT LTD");
    expect(ws.getCell("A4").value).toBe("42, Raja Street");
    expect(ws.getCell("A5").value).toBe("Coimbatore");
    expect(ws.getCell("A6").value).toBe("GSTIN/UIN: 33AABCU9603R1ZM");
    expect(ws.getCell("A7").value).toBe("State Name :  Tamil Nadu, Code : 33");
    expect(ws.getCell("A8").value).toBe("E-Mail : sales@gopalcamphor.in");

    const html = renderInvoiceHtml(order as any, null, companyProfile);
    expect(html).toContain("GOPAL CAMPHOR TRADERS PVT LTD");
    expect(html).toContain("33AABCU9603R1ZM");
    expect(html).toContain("sales@gopalcamphor.in");
  });

  it("treats blank company profile strings as empty and applies defaults", () => {
    const resolved = resolveCompanyDefaults({
      companyName: "   ",
      address: "",
      gstin: "",
      pan: "",
      email: "",
    });
    expect(resolved.companyName).toBe("GOKUL ENTERPRISES");
    expect(resolved.gstin).toBe("33ACHPG4958J1ZF");
    expect(resolved.pan).toBe("ACHPG4958J");
  });
});

