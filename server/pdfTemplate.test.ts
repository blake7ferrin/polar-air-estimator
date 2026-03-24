import { describe, expect, it } from "vitest";
import { generateEstimatePdfHtml } from "./pdfTemplate";

const sampleEstimate = {
  customerName: "John Smith",
  customerAddress: "123 Main St, Phoenix, AZ 85001",
  customerPhone: "(480) 555-0123",
  customerEmail: "john@email.com",
  existingBrand: "Carrier",
  existingModel: "24ACC636A003",
  existingSerial: "1234567890",
  existingTonnage: "3",
  existingRefrigerant: "R-410A",
  existingAge: "~15 years",
  systemType: "Gas Split",
  tonnage: "3",
  installType: "full_split_install",
  selectedOption: "better",
  goodOption: {
    tierClass: "entry",
    label: "Good",
    equipment: {
      systemType: "Gas Split",
      tonnage: 3,
      seer2: 16,
      staging: "Single Stage",
      condenserModel: "IN4A5S36AKAWA",
      evapCoil: "IEVM4X25M17A",
      furnaceModel: "IN80MSL0451714A",
      airHandler: null,
      is25cEligible: true,
      category: "Day & Night",
      eer2: null,
      hspf2: null,
      equipmentCost: 2900,
    },
    pricing: {
      equipmentCost: 2900,
      taxAmount: 261,
      laborCost: 1650,
      surcharges: 0,
      additionalLabor: 0,
      totalCost: 4811,
      customerPrice: 8019,
      monthlyPayment: 115,
    },
    is25cEligible: true,
  },
  betterOption: {
    tierClass: "mid",
    label: "Better",
    equipment: {
      systemType: "Gas Split",
      tonnage: 3,
      seer2: 17,
      staging: "Two Stage",
      condenserModel: "IC4A6S36AKAWA",
      evapCoil: "IEVM4X25M17A",
      furnaceModel: "IN80MSL0451714A",
      airHandler: null,
      is25cEligible: true,
      category: "Day & Night",
      eer2: 12.5,
      hspf2: null,
      equipmentCost: 3500,
    },
    pricing: {
      equipmentCost: 3500,
      taxAmount: 315,
      laborCost: 1650,
      surcharges: 0,
      additionalLabor: 0,
      totalCost: 5465,
      customerPrice: 9108,
      monthlyPayment: 131,
    },
    is25cEligible: true,
  },
  bestOption: {
    tierClass: "premium",
    label: "Best",
    equipment: {
      systemType: "Gas Split",
      tonnage: 3,
      seer2: 20,
      staging: "Variable Speed",
      condenserModel: "IC4A6S36AKAWA-PRO",
      evapCoil: "IEVM4X25M17A-PRO",
      furnaceModel: "IN80MSL0451714A-PRO",
      airHandler: null,
      is25cEligible: true,
      category: "Day & Night R-454B",
      eer2: 14,
      hspf2: null,
      equipmentCost: 5200,
    },
    pricing: {
      equipmentCost: 5200,
      taxAmount: 468,
      laborCost: 1650,
      surcharges: 0,
      additionalLabor: 0,
      totalCost: 7318,
      customerPrice: 12197,
      monthlyPayment: 175,
    },
    is25cEligible: true,
  },
  createdAt: new Date("2026-03-20"),
  shareId: "abc12345xyz",
};

describe("PDF Template — Reference Design", () => {
  it("generates valid HTML document", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  it("includes dark navy header band with white logo", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("header-band");
    expect(html).toContain("polar-air-logo-white");
    expect(html).toContain("ROC# 359982");
    expect(html).toContain("(480) 788-1624");
  });

  it("includes document title and estimate ID", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("3-Ton Gas Split");
    expect(html).toContain("Estimate");
    expect(html).toContain("PA-2026-ABC1");
  });

  it("includes Prepared For box with customer info", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Prepared For");
    expect(html).toContain("John Smith");
    expect(html).toContain("123 Main St, Phoenix, AZ 85001");
    expect(html).toContain("(480) 555-0123");
  });

  it("includes blue section headers with left border accent", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("section-header");
    expect(html).toContain("PROJECT SCOPE");
    expect(html).toContain("SYSTEM OPTIONS");
    expect(html).toContain("DETAILED SCOPE OF WORK");
  });

  it("includes warranty callout", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Manufacturer's Warranty");
    expect(html).toContain("10-Year Parts");
  });

  it("includes Good/Better/Best option cards", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("option-card");
    expect(html).toContain("Option A:");
    expect(html).toContain("Option B:");
    expect(html).toContain("Option C:");
    expect(html).toContain("GOOD");
    expect(html).toContain("BETTER");
    expect(html).toContain("BEST");
    expect(html).toContain("RECOMMENDED");
  });

  it("shows customer prices", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("$8,019");
    expect(html).toContain("$9,108");
    expect(html).toContain("$12,197");
  });

  it("includes 25C tax credit note", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("$2,000 Federal Tax Credit");
    expect(html).toContain("25C");
  });

  it("includes financing info", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("/mo");
    expect(html).toContain("financing");
  });

  it("includes scope of work with included items", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("What's Included");
    expect(html).toContain("condenser, evaporator coil, and furnace");
  });

  it("includes amber exclusions section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("section-header-amber");
    expect(html).toContain("EXCLUSIONS");
    expect(html).toContain("exclusions-box");
    expect(html).toContain("Drywall");
  });

  it("includes authorization and acceptance block", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("AUTHORIZATION");
    expect(html).toContain("auth-box");
    expect(html).toContain("Customer Signature");
    expect(html).toContain("Print Name");
    expect(html).toContain("By signing, customer authorizes the above scope of work");
  });

  it("includes terms and conditions", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Terms");
    expect(html).toContain("thirty (30) days");
    expect(html).toContain("40% due after rough-in");
  });

  it("includes branded footer", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("pdf-footer");
    expect(html).toContain("ROC# 359982");
    expect(html).toContain("Arizona state licensing requirements");
  });

  it("generates correct scope for package unit", () => {
    const packageEstimate = { ...sampleEstimate, systemType: "Package Unit" };
    const html = generateEstimatePdfHtml(packageEstimate);
    expect(html).toContain("rooftop/ground-level package unit");
    expect(html).toContain("Crane rental");
  });
});
