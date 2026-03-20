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
};

describe("PDF Template Generation", () => {
  it("generates valid HTML document", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  it("includes Polar Air header with company info", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("POLAR AIR");
    expect(html).toContain("Blake Ferrin, Owner");
    expect(html).toContain("1710 E Germann Rd, Chandler, AZ 85286");
    expect(html).toContain("(480) 788-1624");
    expect(html).toContain("blake@polarservicesaz.com");
    expect(html).toContain("ROC #359982");
  });

  it("includes ESTIMATE title", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("ESTIMATE");
  });

  it("includes PREPARED FOR section with customer info", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Prepared For");
    expect(html).toContain("John Smith");
    expect(html).toContain("123 Main St, Phoenix, AZ 85001");
  });

  it("includes PROJECT section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Project");
    expect(html).toContain("John Smith Residence");
  });

  it("includes EQUIPMENT OPTIONS section with three columns", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("EQUIPMENT OPTIONS");
    expect(html).toContain("GOOD");
    expect(html).toContain("BETTER");
    expect(html).toContain("BEST");
    expect(html).toContain("RECOMMENDED");
  });

  it("shows customer prices for all options", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("$8,019");
    expect(html).toContain("$9,108");
    expect(html).toContain("$12,197");
  });

  it("includes SCOPE OF WORK section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("SCOPE OF WORK");
    expect(html).toContain("INCLUDED IN ALL OPTIONS");
  });

  it("includes WARRANTY section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("WARRANTY");
    expect(html).toContain("One (1) year parts and labor warranty");
  });

  it("includes EXCLUSIONS section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("EXCLUSIONS");
    expect(html).toContain("electrical wiring");
  });

  it("includes TERMS & CONDITIONS section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("TERMS");
    expect(html).toContain("CONDITIONS");
    expect(html).toContain("thirty (30) days");
    expect(html).toContain("40% due after rough-in");
    expect(html).toContain("60% due before start-up");
  });

  it("includes Selected Option checkboxes", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Selected Option");
    expect(html).toContain("Good");
    expect(html).toContain("Better");
    expect(html).toContain("Best");
  });

  it("includes dual signature lines", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Blake Ferrin, Polar Air");
    expect(html).toContain("John Smith, Owner");
    expect(html).toContain("Date");
  });

  it("includes footer with company info", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Polar Air");
    expect(html).toContain("1710 E Germann Rd");
    expect(html).toContain("(480) 788-1624");
    expect(html).toContain("ROC #359982");
  });

  it("includes 25C tax credit note for eligible equipment", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("$2,000 Federal Tax Credit");
    expect(html).toContain("25C");
  });

  it("includes financing callout", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Financing");
  });

  it("includes Polar Air logo", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("polar-air-master");
    expect(html).toContain("cloudfront.net");
  });

  it("generates scope of work for split system", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Split System Equipment");
    expect(html).toContain("condenser, evaporator coil, and furnace");
  });

  it("generates scope of work for package unit", () => {
    const packageEstimate = {
      ...sampleEstimate,
      systemType: "Package Unit",
    };
    const html = generateEstimatePdfHtml(packageEstimate);
    expect(html).toContain("Package Unit Equipment");
    expect(html).toContain("rooftop/ground-level package unit");
  });
});
