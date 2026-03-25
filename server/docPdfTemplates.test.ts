import { describe, it, expect } from "vitest";
import {
  generateReplacementPdfHtml,
  generateDuctCleaningEstimatePdfHtml,
  generateHailDamagePdfHtml,
  generateNewConstructionPdfHtml,
} from "./docPdfTemplates";

describe("Document PDF Templates", () => {
  const now = new Date();

  // ─── Replacement Estimate ──────────────────────────────────────

  describe("generateReplacementPdfHtml", () => {
    const baseInput = {
      customerName: "John Smith",
      customerAddress: "123 Main St, Phoenix, AZ 85001",
      customerPhone: "(480) 555-1234",
      customerEmail: "john@example.com",
      createdAt: now,
      formData: {
        existingBrand: "Carrier",
        existingModel: "24ACC636A003",
        existingTonnage: "3 Ton",
        existingRefrigerant: "R-410A",
        existingAge: "15 years",
        existingLocation: "Rooftop",
        options: [
          {
            tier: "Good",
            badge: "Budget Friendly",
            brand: "ICP",
            model: "HPC436GKA",
            seer2: 15.2,
            tonnage: 3,
            refrigerant: "R-410A",
            description: "15.2 SEER2 Heat Pump Split System",
            originalPrice: 9500,
            discountLabel: "Seasonal Discount",
            discountAmount: 1000,
            finalPrice: 8500,
            features: ["10-Year Parts Warranty", "Energy Star Certified"],
          },
          {
            tier: "Better",
            badge: "Recommended",
            brand: "Carrier",
            model: "24SPA636A003",
            seer2: 17,
            tonnage: 3,
            refrigerant: "R-454B",
            description: "17 SEER2 Gas Split System",
            finalPrice: 11200,
            features: ["Variable Speed Blower", "10-Year Parts Warranty"],
          },
        ],
        complimentaryAddOns: ["Free duct cleaning with install"],
        taxCreditNote: "May qualify for $2,000 federal tax credit",
        scopeItems: ["Remove existing equipment", "Install new system", "Test and calibrate"],
        exclusions: ["Ductwork modifications", "Electrical panel upgrades"],
        terms: ["50% deposit required", "Balance due upon completion"],
      },
    };

    it("generates valid HTML with all sections", () => {
      const html = generateReplacementPdfHtml(baseInput);
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("Replacement Estimate");
      expect(html).toContain("John Smith");
      expect(html).toContain("123 Main St, Phoenix, AZ 85001");
      expect(html).toContain("(480) 555-1234");
    });

    it("includes current equipment details", () => {
      const html = generateReplacementPdfHtml(baseInput);
      expect(html).toContain("Carrier");
      expect(html).toContain("24ACC636A003");
      expect(html).toContain("3 Ton");
      expect(html).toContain("R-410A");
      expect(html).toContain("15 years");
    });

    it("renders equipment options with pricing", () => {
      const html = generateReplacementPdfHtml(baseInput);
      expect(html).toContain("Good");
      expect(html).toContain("Budget Friendly");
      expect(html).toContain("$8,500");
      expect(html).toContain("Better");
      expect(html).toContain("Recommended");
      expect(html).toContain("$11,200");
    });

    it("renders discount strikethrough when original price provided", () => {
      const html = generateReplacementPdfHtml(baseInput);
      expect(html).toContain("$9,500");
      expect(html).toContain("Seasonal Discount");
    });

    it("includes scope, exclusions, and terms", () => {
      const html = generateReplacementPdfHtml(baseInput);
      expect(html).toContain("Remove existing equipment");
      expect(html).toContain("Ductwork modifications");
      expect(html).toContain("50% deposit required");
    });

    it("includes complimentary add-ons and tax credit note", () => {
      const html = generateReplacementPdfHtml(baseInput);
      expect(html).toContain("Free duct cleaning with install");
      expect(html).toContain("$2,000 federal tax credit");
    });

    it("includes signature block and footer", () => {
      const html = generateReplacementPdfHtml(baseInput);
      expect(html).toContain("Authorization");
      expect(html).toContain("ROC# 359982");
      expect(html).toContain("(480) 788-1624");
    });

    it("handles missing optional fields gracefully", () => {
      const minimal = {
        customerName: null,
        customerAddress: null,
        customerPhone: null,
        customerEmail: null,
        createdAt: now,
        formData: {
          options: [{ tier: "Good", finalPrice: 5000 }],
        },
      };
      const html = generateReplacementPdfHtml(minimal);
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("$5,000");
    });
  });

  // ─── Duct Cleaning Estimate ────────────────────────────────────

  describe("generateDuctCleaningEstimatePdfHtml", () => {
    const baseInput = {
      customerName: "Jane Doe",
      customerAddress: "456 Oak Ave, Scottsdale, AZ 85251",
      customerPhone: "(480) 555-5678",
      customerEmail: "jane@example.com",
      createdAt: now,
      formData: {
        propertyType: "Single Family",
        squareFootage: 2200,
        numSystems: 1,
        numStories: 1,
        numBedrooms: 3,
        tiers: [
          {
            name: "Basic",
            badge: "Not Recommended",
            price: 299,
            description: "Standard cleaning",
            scopeItems: ["Clean supply and return ducts", "Clean registers"],
          },
          {
            name: "Standard",
            badge: "Recommended",
            price: 499,
            description: "Comprehensive cleaning with sanitization",
            scopeItems: ["Everything in Basic", "Sanitize ductwork", "Clean blower motor"],
          },
        ],
        addOnRecommendations: [
          { name: "Dryer Vent Cleaning", price: 99, description: "Clean dryer exhaust vent" },
        ],
        exclusions: ["Ductwork repair", "Mold remediation"],
        warrantyInfo: "30-day satisfaction guarantee",
      },
    };

    it("generates valid HTML with all sections", () => {
      const html = generateDuctCleaningEstimatePdfHtml(baseInput);
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("Duct Cleaning Estimate");
      expect(html).toContain("Jane Doe");
    });

    it("includes property details", () => {
      const html = generateDuctCleaningEstimatePdfHtml(baseInput);
      expect(html).toContain("Single Family");
      expect(html).toContain("2,200");
    });

    it("renders service tiers with pricing", () => {
      const html = generateDuctCleaningEstimatePdfHtml(baseInput);
      expect(html).toContain("Basic");
      expect(html).toContain("Not Recommended");
      expect(html).toContain("$299");
      expect(html).toContain("Standard");
      expect(html).toContain("Recommended");
      expect(html).toContain("$499");
    });

    it("includes add-on recommendations", () => {
      const html = generateDuctCleaningEstimatePdfHtml(baseInput);
      expect(html).toContain("Dryer Vent Cleaning");
      expect(html).toContain("$99");
    });

    it("includes exclusions and warranty", () => {
      const html = generateDuctCleaningEstimatePdfHtml(baseInput);
      expect(html).toContain("Ductwork repair");
      expect(html).toContain("30-day satisfaction guarantee");
    });

    it("includes signature block and footer", () => {
      const html = generateDuctCleaningEstimatePdfHtml(baseInput);
      expect(html).toContain("Authorization");
      expect(html).toContain("ROC# 359982");
    });
  });

  // ─── Hail Damage Inspection ────────────────────────────────────

  describe("generateHailDamagePdfHtml", () => {
    const baseInput = {
      customerName: "Bob Johnson",
      customerAddress: "789 Pine Rd, Mesa, AZ 85201",
      customerPhone: "(480) 555-9012",
      customerEmail: "bob@example.com",
      createdAt: now,
      formData: {
        referredBy: "Mike Smith",
        referredByCompany: "State Farm",
        equipment: [
          {
            unitLabel: "Condenser Unit",
            manufacturer: "Trane",
            model: "XR14",
            serial: "ABC123456",
            type: "Split System",
            size: "4 Ton",
            refrigerant: "R-410A",
            electricalSpecs: "208-230V/1Ph/60Hz",
            approxAge: "8 years",
            location: "Backyard",
          },
        ],
        findings: [
          "Condenser coil fins bent and damaged on north-facing side",
          "Top of unit shows impact marks consistent with hail",
          "Fan blade shows signs of impact damage",
        ],
        measurements: [
          { parameter: "Suction Pressure", value: "68 PSI", normalRange: "65-75 PSI", status: "OK" },
          { parameter: "Head Pressure", value: "425 PSI", normalRange: "350-400 PSI", status: "ELEVATED" },
          { parameter: "Compressor Amps", value: "18.2A", normalRange: "12-16A", status: "ELEVATED" },
        ],
        repairAttemptNotes: "Attempted to straighten fins but damage is too extensive.",
        recommendations: [
          "Replace condenser coil assembly",
          "Replace fan blade",
          "Full system performance test after repairs",
        ],
        causeOfDamage: "Damage is consistent with hail impact from a severe weather event. The pattern of damage on the north-facing surfaces and top of the unit is characteristic of wind-driven hail.",
        disclaimer: "This report documents the operational status at the time of inspection.",
      },
    };

    it("generates valid HTML with all sections", () => {
      const html = generateHailDamagePdfHtml(baseInput);
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("Hail Damage Inspection Report");
      expect(html).toContain("Bob Johnson");
    });

    it("includes referral information", () => {
      const html = generateHailDamagePdfHtml(baseInput);
      expect(html).toContain("Mike Smith");
      expect(html).toContain("State Farm");
    });

    it("includes equipment identification", () => {
      const html = generateHailDamagePdfHtml(baseInput);
      expect(html).toContain("Trane");
      expect(html).toContain("XR14");
      expect(html).toContain("ABC123456");
      expect(html).toContain("4 Ton");
      expect(html).toContain("208-230V/1Ph/60Hz");
    });

    it("includes numbered findings", () => {
      const html = generateHailDamagePdfHtml(baseInput);
      expect(html).toContain("Condenser coil fins bent");
      expect(html).toContain("impact marks consistent with hail");
      expect(html).toContain("Fan blade shows signs");
    });

    it("includes measurements with status indicators", () => {
      const html = generateHailDamagePdfHtml(baseInput);
      expect(html).toContain("Suction Pressure");
      expect(html).toContain("68 PSI");
      expect(html).toContain("OK");
      expect(html).toContain("Head Pressure");
      expect(html).toContain("ELEVATED");
    });

    it("includes recommendations and cause of damage", () => {
      const html = generateHailDamagePdfHtml(baseInput);
      expect(html).toContain("Replace condenser coil assembly");
      expect(html).toContain("wind-driven hail");
    });

    it("includes disclaimer and signature block", () => {
      const html = generateHailDamagePdfHtml(baseInput);
      expect(html).toContain("operational status at the time of inspection");
      expect(html).toContain("Authorization");
      expect(html).toContain("ROC# 359982");
    });
  });

  // ─── New Construction Bid ──────────────────────────────────────

  describe("generateNewConstructionPdfHtml", () => {
    const baseInput = {
      customerName: "ABC Homes",
      customerAddress: "101 Builder Way, Gilbert, AZ 85233",
      customerPhone: "(480) 555-3456",
      customerEmail: "builds@abchomes.com",
      createdAt: now,
      formData: {
        projectName: "Smith Residence",
        projectAddress: "Lot 42, Desert Ridge",
        lotNumber: "42",
        builder: "ABC Homes",
        equipmentSpecs: [
          { label: "System 1", brand: "Carrier", model: "24SPA636", specs: "3 Ton, 16 SEER2" },
        ],
        roughInScope: ["Install ductwork per plan", "Install refrigerant lines"],
        trimOutScope: ["Set indoor and outdoor units", "Connect refrigerant lines"],
        startupScope: ["Charge system", "Verify airflow"],
        testingScope: ["Performance test all systems"],
        materialsIncluded: ["All ductwork and fittings", "Refrigerant line sets"],
        totalPrice: 15000,
        lineItems: [
          { description: "Rough-In", amount: 6000 },
          { description: "Trim-Out", amount: 6000 },
          { description: "Startup & Testing", amount: 3000 },
        ],
        exclusions: ["Electrical panel upgrades", "Gas line from meter"],
        terms: ["40% at rough-in, 40% at trim-out, 20% at startup"],
      },
    };

    it("generates valid HTML with all sections", () => {
      const html = generateNewConstructionPdfHtml(baseInput);
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("New Construction Bid");
      expect(html).toContain("ABC Homes");
    });

    it("includes project information", () => {
      const html = generateNewConstructionPdfHtml(baseInput);
      expect(html).toContain("Smith Residence");
      expect(html).toContain("Lot 42");
    });

    it("includes equipment specifications", () => {
      const html = generateNewConstructionPdfHtml(baseInput);
      expect(html).toContain("System 1");
      expect(html).toContain("Carrier");
      expect(html).toContain("24SPA636");
      expect(html).toContain("3 Ton, 16 SEER2");
    });

    it("includes scope of work phases", () => {
      const html = generateNewConstructionPdfHtml(baseInput);
      expect(html).toContain("Install ductwork per plan");
      expect(html).toContain("Set indoor and outdoor units");
      expect(html).toContain("Charge system");
    });

    it("includes pricing table with line items", () => {
      const html = generateNewConstructionPdfHtml(baseInput);
      expect(html).toContain("Rough-In");
      expect(html).toContain("$6,000");
      expect(html).toContain("$15,000");
    });

    it("includes exclusions and terms", () => {
      const html = generateNewConstructionPdfHtml(baseInput);
      expect(html).toContain("Electrical panel upgrades");
      expect(html).toContain("40% at rough-in");
    });

    it("includes signature block and footer", () => {
      const html = generateNewConstructionPdfHtml(baseInput);
      expect(html).toContain("Authorization");
      expect(html).toContain("ROC# 359982");
      expect(html).toContain("(480) 788-1624");
    });

    it("handles missing optional fields gracefully", () => {
      const minimal = {
        customerName: null,
        customerAddress: null,
        customerPhone: null,
        customerEmail: null,
        createdAt: now,
        formData: {
          totalPrice: 10000,
        },
      };
      const html = generateNewConstructionPdfHtml(minimal);
      expect(html).toContain("<!DOCTYPE html>");
      expect(html).toContain("$10,000");
    });
  });
});
