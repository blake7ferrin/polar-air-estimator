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

describe("PDF Template Generation — Ceramis Format", () => {
  it("generates valid HTML document", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  it("includes Polar Air logo and branding", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("polar-air-logo-dark");
    expect(html).toContain("cloudfront.net");
    expect(html).toContain("Polar Air");
    expect(html).toContain("ROC 359982");
    expect(html).toContain("(480) 788-1624");
  });

  it("includes proposal title with system type", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("3-Ton Gas Split");
    expect(html).toContain("Proposal");
  });

  it("includes Customer Information section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Customer Information");
    expect(html).toContain("John Smith");
    expect(html).toContain("123 Main St, Phoenix, AZ 85001");
    expect(html).toContain("(480) 555-0123");
  });

  it("includes Estimate Details section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Estimate Details");
    expect(html).toContain("Prepared By");
    expect(html).toContain("Polar Air");
    expect(html).toContain("Proposal ID");
  });

  it("includes Project Scope section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Project Scope");
    expect(html).toContain("comfort, efficiency, and budget");
  });

  it("includes Manufacturer's Warranty callout", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Manufacturer's Warranty");
    expect(html).toContain("10-Year Parts");
    expect(html).toContain("10-Year Compressor Warranty");
  });

  it("includes System Options section with per-option blocks", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("System Options");
    expect(html).toContain("Option A:");
    expect(html).toContain("Option B:");
    expect(html).toContain("Option C:");
    expect(html).toContain("GOOD");
    expect(html).toContain("BETTER");
    expect(html).toContain("BEST");
    expect(html).toContain("RECOMMENDED");
  });

  it("includes component detail tables for each option", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("COMPONENT");
    expect(html).toContain("DETAILS");
    expect(html).toContain("System Type");
    expect(html).toContain("Outdoor Unit");
    expect(html).toContain("Efficiency");
    expect(html).toContain("Total Price");
  });

  it("shows customer prices for all options", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("$8,019");
    expect(html).toContain("$9,108");
    expect(html).toContain("$12,197");
  });

  it("includes 25C tax credit note for eligible equipment", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("$2,000 Federal Tax Credit");
    expect(html).toContain("25C");
    expect(html).toContain("federal energy efficiency tax credit");
  });

  it("includes financing info per option", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("/mo");
    expect(html).toContain("inancing"); // "Financing" or "financing"
    expect(html).toContain("monthly payment options");
  });

  it("includes selling points for each option", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    // Entry tier
    expect(html).toContain("Best value");
    // Premium tier
    expect(html).toContain("Top-of-the-line");
  });

  it("includes Installation Details with What's Included/Not Included", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Installation Details");
    expect(html).toContain("What's Included");
    expect(html).toContain("What's Not Included");
    expect(html).toContain("condenser, evaporator coil, and furnace");
  });

  it("generates correct installation details for package unit", () => {
    const packageEstimate = {
      ...sampleEstimate,
      systemType: "Package Unit",
    };
    const html = generateEstimatePdfHtml(packageEstimate);
    expect(html).toContain("rooftop/ground-level package unit");
    expect(html).toContain("Crane rental");
  });

  it("includes Next Steps section", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Next Steps");
    expect(html).toContain("select your preferred option");
    expect(html).toContain("schedule the installation");
  });

  it("includes validity and thank you", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("valid for 30 days");
    expect(html).toContain("Thank you for the opportunity to earn your business");
  });

  it("includes Selected Option checkboxes and dual signature lines", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Selected Option");
    expect(html).toContain("Good");
    expect(html).toContain("Better");
    expect(html).toContain("Best");
    expect(html).toContain("Blake Ferrin, Polar Air");
    expect(html).toContain("John Smith, Owner");
  });

  it("includes Terms & Conditions", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Terms");
    expect(html).toContain("Conditions");
    expect(html).toContain("thirty (30) days");
    expect(html).toContain("40% due after rough-in");
    expect(html).toContain("60% due before start-up");
  });

  it("includes footer", () => {
    const html = generateEstimatePdfHtml(sampleEstimate);
    expect(html).toContain("Polar Air");
    expect(html).toContain("ROC 359982");
    expect(html).toContain("(480) 788-1624");
  });
});
