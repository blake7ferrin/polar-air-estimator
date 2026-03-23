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
    performanceAnalysis: "Suction pressure is reading 65 PSI which is below the expected 70-75 PSI range for R-410A. The temperature split of 15°F is below the optimal 18-22°F range, indicating reduced cooling capacity.",
    overallAssessment: "This 12-year-old Trane system is approaching end of useful life. While still operational, the combination of restricted airflow, aging compressor, and declining efficiency suggests replacement should be planned within the next 1-2 years.",
  }),
  aiRecommendations: JSON.stringify({
    recommendations: "1. Immediate: Clean condenser coil and replace air filter. 2. Secondary: Seal ductwork joints. 3. Long-term: Plan for system replacement.",
    replacementRecommended: true,
    replacementReasons: [
      "System age exceeds 10-year expected lifespan",
      "R-410A refrigerant being phased out",
      "Declining efficiency increases operating costs",
      "Multiple components showing simultaneous wear",
    ],
    replacementSummary: "Given the age, condition, and declining performance of this system, we strongly recommend budgeting for a full system replacement within the next 12-24 months to avoid emergency failure during peak cooling season.",
  }),
};

describe("Inspection PDF Template — Legacy Format", () => {
  it("generates valid HTML document", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  it("includes Polar Air branding", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("polar-air-logo-dark");
    expect(html).toContain("Polar Air");
    expect(html).toContain("ROC 359982");
    expect(html).toContain("(480) 788-1624");
  });

  it("includes customer information", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Jane Doe");
    expect(html).toContain("456 Oak Ave, Scottsdale, AZ 85251");
    expect(html).toContain("(480) 555-9999");
  });

  it("includes equipment information table", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Equipment Information");
    expect(html).toContain("Trane");
    expect(html).toContain("XR15");
    expect(html).toContain("R-410A");
    expect(html).toContain("Gas Split");
  });

  it("includes component condition ratings", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Component Condition Ratings");
    expect(html).toContain("Compressor");
    expect(html).toContain("Condenser Coil");
    expect(html).toContain("Evaporator Coil");
  });

  it("includes overall assessment box", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Overall System Assessment");
    expect(html).toContain("Fair");
  });

  it("includes legacy plain-text analysis", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Professional Analysis");
    expect(html).toContain("operating below optimal efficiency");
  });

  it("includes legacy plain-text recommendations", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Recommendations");
    expect(html).toContain("cleaning the condenser coil");
  });

  it("includes CTA and disclaimer", () => {
    const html = generateInspectionPdfHtml(legacyReport);
    expect(html).toContain("Ready to Upgrade?");
    expect(html).toContain("Good, Better, and Best options");
    expect(html).toContain("visual inspection");
  });
});

describe("Inspection PDF Template — Enriched Format", () => {
  it("generates valid HTML document", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("</html>");
  });

  it("includes Executive Summary from overallAssessment", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("Executive Summary");
    expect(html).toContain("approaching end of useful life");
  });

  it("includes Physical Condition Observations", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("Physical Condition Observations");
    expect(html).toContain("heavy debris buildup");
    expect(html).toContain("dust accumulation");
    expect(html).toContain("visible gaps at joints");
  });

  it("includes Primary Issues Identified with evidence", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("Primary Issues Identified");
    expect(html).toContain("Severe Airflow Restriction");
    expect(html).toContain("Aging Compressor");
    expect(html).toContain("debris");
    expect(html).toContain("Amp draw slightly above");
  });

  it("includes Performance Analysis", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("Performance Analysis");
    expect(html).toContain("Suction pressure");
    expect(html).toContain("65 PSI");
  });

  it("includes Replacement Recommendation section", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("System Replacement Recommended");
    expect(html).toContain("R-410A refrigerant being phased out");
    expect(html).toContain("emergency failure during peak cooling season");
  });

  it("still includes standard sections alongside enriched ones", () => {
    const html = generateInspectionPdfHtml(enrichedReport);
    expect(html).toContain("Equipment Information");
    expect(html).toContain("Component Condition Ratings");
    expect(html).toContain("Overall System Assessment");
    expect(html).toContain("Professional Analysis");
    expect(html).toContain("Recommendations");
  });
});
