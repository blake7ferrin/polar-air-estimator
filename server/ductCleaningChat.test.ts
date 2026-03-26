import { describe, it, expect } from "vitest";
import {
  calculateOnsitePricing,
  calculateRemotePricing,
  PACKAGES,
  ADD_ONS,
  SURCHARGES,
  DUCT_BASE_TIERS,
  type OnsiteInput,
  type RemoteInput,
} from "../shared/ductCleaningPricing";
import {
  calculateDuctCleaningPricing,
  type DuctCleaningPropertyDetails,
} from "../shared/pricing";

/**
 * Tests that the duct cleaning pricing engine works correctly
 * when called the same way the chat agent tool calls it.
 * This validates the integration path used by calculate_duct_cleaning_estimate.
 */

describe("Duct Cleaning Chat Tool Integration", () => {
  describe("Tiers mode (Good/Better/Best)", () => {
    it("should return 3 tiers for a basic 1-system home", () => {
      const property: DuctCleaningPropertyDetails = {
        squareFootage: 2000,
        numSystems: 1,
        numStories: 1,
        numBedrooms: 3,
        postMoldRemediation: false,
        pets: false,
        recentRenovation: false,
        smokerHousehold: false,
        neverBeenCleaned: false,
      };
      const result = calculateDuctCleaningPricing(property, false, false);
      expect(result.tiers).toHaveLength(3);
      expect(result.tiers[0].tier).toBe("good");
      expect(result.tiers[1].tier).toBe("better");
      expect(result.tiers[2].tier).toBe("best");
      // Base prices for 1 system
      expect(result.tiers[0].price).toBe(475);
      expect(result.tiers[1].price).toBe(700);
      expect(result.tiers[2].price).toBe(950);
    });

    it("should add modifiers for pets + never cleaned", () => {
      const property: DuctCleaningPropertyDetails = {
        squareFootage: 2000,
        numSystems: 1,
        numStories: 1,
        numBedrooms: 3,
        postMoldRemediation: false,
        pets: true,
        recentRenovation: false,
        smokerHousehold: false,
        neverBeenCleaned: true,
      };
      const result = calculateDuctCleaningPricing(property, false, false);
      // Never cleaned adds $100
      expect(result.tiers[0].price).toBe(475 + 100);
      expect(result.tiers[1].recommended).toBe(true);
    });

    it("should handle 2-system pricing", () => {
      const property: DuctCleaningPropertyDetails = {
        squareFootage: 3500,
        numSystems: 2,
        numStories: 2,
        numBedrooms: 4,
        postMoldRemediation: false,
        pets: false,
        recentRenovation: false,
        smokerHousehold: false,
        neverBeenCleaned: false,
      };
      const result = calculateDuctCleaningPricing(property, false, false);
      expect(result.tiers[0].price).toBe(950);
      expect(result.tiers[1].price).toBe(1400);
      expect(result.tiers[2].price).toBe(1900);
    });

    it("should show disclaimer when no onsite inspection and no photos", () => {
      const property: DuctCleaningPropertyDetails = {
        squareFootage: 2000,
        numSystems: 1,
        numStories: 1,
        numBedrooms: 3,
        postMoldRemediation: false,
        pets: false,
        recentRenovation: false,
        smokerHousehold: false,
        neverBeenCleaned: false,
      };
      const result = calculateDuctCleaningPricing(property, false, false);
      expect(result.showDisclaimer).toBe(true);
    });
  });

  describe("Onsite mode (exact vent-based pricing)", () => {
    it("should calculate à la carte pricing for 15 vents", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 15,
        standardReturns: 2,
        largeReturns: 0,
        condition: "moderate",
        packageId: null,
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      expect(result.mode).toBe("onsite");
      // 11-20 vents tier = $995 + 2 standard returns at $45 each
      expect(result.total).toBe(995 + 2 * 45);
    });

    it("should calculate package pricing with add-ons", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 12,
        standardReturns: 2,
        largeReturns: 0,
        condition: "moderate",
        packageId: "standard",
        addOnIds: ["antimicrobial"],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      expect(result.packageSelected).toBe("standard");
      // Standard package = $1195, antimicrobial = $195 per system
      const packageItem = result.lineItems.find(i => i.category === "package");
      expect(packageItem).toBeDefined();
      expect(packageItem!.total).toBe(1195);
    });

    it("should auto-add heavy contamination surcharge", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 10,
        standardReturns: 1,
        largeReturns: 0,
        condition: "heavy",
        packageId: null,
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      const surchargeItem = result.lineItems.find(i => i.name.includes("Heavy Contamination"));
      expect(surchargeItem).toBeDefined();
      expect(surchargeItem!.total).toBe(150);
    });
  });

  describe("Remote mode (sqft-based range estimate)", () => {
    it("should return a price range for 2000 sqft home", () => {
      const input: RemoteInput = {
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "flex",
      };
      const result = calculateRemotePricing(input);
      expect(result.mode).toBe("remote");
      expect(result.priceRange.low).toBeLessThan(result.priceRange.high);
      expect(result.estimatedVents.low).toBeGreaterThan(0);
      expect(result.estimatedVents.high).toBeGreaterThanOrEqual(result.estimatedVents.low);
      expect(result.assumptions.length).toBeGreaterThan(0);
    });

    it("should include metal surcharge for hard pipe ducts", () => {
      const input: RemoteInput = {
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "hard_pipe",
      };
      const result = calculateRemotePricing(input);
      expect(result.breakdown.metalSurcharge).toBe(100);
    });

    it("should scale pricing for multiple systems", () => {
      const single: RemoteInput = {
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "flex",
      };
      const double: RemoteInput = {
        mode: "remote",
        squareFootage: 3500,
        numSystems: 2,
        ductType: "flex",
      };
      const singleResult = calculateRemotePricing(single);
      const doubleResult = calculateRemotePricing(double);
      expect(doubleResult.priceRange.low).toBeGreaterThan(singleResult.priceRange.low);
    });
  });

  describe("Pricing data availability", () => {
    it("should have 3 packages available", () => {
      expect(PACKAGES).toHaveLength(3);
      expect(PACKAGES[0].id).toBe("basic");
      expect(PACKAGES[1].id).toBe("standard");
      expect(PACKAGES[2].id).toBe("premium");
    });

    it("should have add-ons available", () => {
      expect(ADD_ONS.length).toBeGreaterThan(0);
      const antimicrobial = ADD_ONS.find(a => a.id === "antimicrobial");
      expect(antimicrobial).toBeDefined();
      expect(antimicrobial!.price).toBe(195);
    });

    it("should have surcharges available", () => {
      expect(SURCHARGES.length).toBeGreaterThan(0);
      const mold = SURCHARGES.find(s => s.id === "mold_protocol");
      expect(mold).toBeDefined();
    });

    it("should have base tier pricing", () => {
      expect(DUCT_BASE_TIERS["1-10"].price).toBe(695);
      expect(DUCT_BASE_TIERS["11-20"].price).toBe(995);
      expect(DUCT_BASE_TIERS["21+"].price).toBe(1395);
    });
  });
});
