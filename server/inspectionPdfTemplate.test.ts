import { describe, expect, it } from "vitest";
import { generateInspectionPdfHtml } from "./inspectionPdfTemplate";

const legacyReport = {
  customerName: "Jane Doe",
  customerAddress: "456 Oak Ave, Scottsdale, AZ 85251",
  customerPhone: "(480) 555-9999",
  customerEmail: "jane@email.com",
  propertyType: "Single Family",
  systemBrand: "Trane",
  systemModel: "XR15",
  systemSerial: "ABC123456",
  systemAge: "~12 years",
  systemTonnage: "3.5",
  refrigerantType: "R-410A",
  systemType: "Gas Split",
  systemLocation: "Backyard",
  conditionRatings: {
    compressor: 3,
    condenserCoil: 2,
    evaporatorCoil: 4,
    blowerMotor: 3,
    electrical: 4,
  },
  overallRating: "fair",
  overallNotes: "System is aging and showing wear.",
  aiAnalysis: "The system is operating below optimal efficiency due to a dirty condenser coil and aging compressor.",
  aiRecommendations: "Recommend cleaning the condenser coil and monitoring compressor performance. Consider replacement within 2-3 years.",
  photoUrls: [],
  createdAt: new Date("2026-03-20"),
  shareId: "legacy123",
};

const enrichedReport = {
  ...legacyReport,
  shareId: "enriched456",
  aiAnalysis: JSON.stringify({
    analysis: "The HVAC system shows significant wear consistent with its age.",
    physicalObservations: [
      "Condenser coil has heavy debris buildup restricting airflow",
      "Blower compartment shows dust accumulation",
      "Electrical connections appear secure but show oxidation",
      "Ductwork has visible gaps at joints",
    ],
    primaryIssues: [
      {
        title: "Severe Airflow Restriction",
        evidence: [
          "Condenser coil rated 2/5 due to debris",
          "Temperature split below normal range",
        ],
      },
      {
        title: "Aging Compressor",
        evidence: [
          "Compressor rated 3/5",
          "Amp draw slightly above nameplate rating",
        ],
      },
    ],
    performanceAnalysis: "Suction pressure is reading 65 PSI which is below the expected 70-75 PSI range for R-410A.",
    overallAssessment: "This 12-year-old Trane system is approaching end of useful life.",
  }),
  aiRecommendations: JSON.stringify({
    recommendations: "1. Immediate: Clean condenser coil and replace air filter.",
    replacementRecommended: true,
    replacementReasons: [
      "System age exceeds 10-year expected lifespan",
      "R-410A refrigerant being phased out",
    ],
    replacementSummary: "We strongly recommend budgeting for a full system replacement within the next 12-24 months.",
  }),
};

describe("Inspection PDF — Reference Design (Legacy)", () => {
  it("generates valid HTML document", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  it("includes dark navy header band with white logo", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("header-band");
    expect(html).toContain("polar-air-logo-white");
    expect(html).toContain("ROC# 359982");
    expect(html).toContain("(480) 788-1624");
  });

  it("includes Prepared For box", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Prepared For");
    expect(html).toContain("Jane Doe");
    expect(html).toContain("456 Oak Ave");
  });

  it("includes equipment information with section header", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("section-header");
    expect(html).toContain("EQUIPMENT INFORMATION");
    expect(html).toContain("Trane");
    expect(html).toContain("XR15");
    expect(html).toContain("R-410A");
  });

  it("includes component condition ratings", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("COMPONENT CONDITION RATINGS");
    expect(html).toContain("ratings-table");
    expect(html).toContain("Compressor");
    expect(html).toContain("Condenser Coil");
  });

  it("includes overall assessment box", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Overall System Assessment");
    expect(html).toContain("Fair");
  });

  it("includes legacy plain-text analysis", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("PROFESSIONAL ANALYSIS");
    expect(html).toContain("operating below optimal efficiency");
  });

  it("includes legacy plain-text recommendations", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("RECOMMENDATIONS");
    expect(html).toContain("cleaning the condenser coil");
  });

  it("includes CTA and branded footer", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Ready to Upgrade");
    expect(html).toContain("pdf-footer");
    expect(html).toContain("Arizona state licensing requirements");
  });
});

describe("Inspection PDF — Reference Design (Enriched)", () => {
  it("includes Executive Summary", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("EXECUTIVE SUMMARY");
    expect(html).toContain("approaching end of useful life");
  });

  it("includes Physical Condition Observations", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("PHYSICAL CONDITION OBSERVATIONS");
    expect(html).toContain("heavy debris buildup");
    expect(html).toContain("dust accumulation");
  });

  it("includes Primary Issues Identified with evidence", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("PRIMARY ISSUES IDENTIFIED");
    expect(html).toContain("Severe Airflow Restriction");
    expect(html).toContain("Aging Compressor");
    expect(html).toContain("debris");
  });

  it("includes Performance Analysis", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("PERFORMANCE ANALYSIS");
    expect(html).toContain("Suction pressure");
    expect(html).toContain("65 PSI");
  });

  it("includes Replacement Recommendation", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("System Replacement Recommended");
    expect(html).toContain("R-410A refrigerant being phased out");
    expect(html).toContain("full system replacement");
  });
});
