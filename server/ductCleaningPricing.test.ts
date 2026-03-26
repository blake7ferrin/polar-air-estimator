import { describe, it, expect } from "vitest";
import {
  calculateOnsitePricing,
  calculateRemotePricing,
  DUCT_BASE_TIERS,
  PACKAGES,
  ADD_ONS,
  SURCHARGES,
  type OnsiteInput,
  type RemoteInput,
} from "../shared/ductCleaningPricing";

describe("Duct Cleaning Pricing Engine", () => {
  describe("Pricebook Data", () => {
    it("has 3 base vent tiers", () => {
      expect(Object.keys(DUCT_BASE_TIERS)).toHaveLength(3);
      expect(DUCT_BASE_TIERS["1-10"].price).toBe(695);
      expect(DUCT_BASE_TIERS["11-20"].price).toBe(995);
      expect(DUCT_BASE_TIERS["21+"].price).toBe(1395);
    });

    it("has 3 packages", () => {
      expect(PACKAGES).toHaveLength(3);
      expect(PACKAGES[0].id).toBe("basic");
      expect(PACKAGES[1].id).toBe("standard");
      expect(PACKAGES[2].id).toBe("premium");
    });

    it("has 5 add-ons with correct prices", () => {
      expect(ADD_ONS).toHaveLength(5);
      const antimicrobial = ADD_ONS.find(a => a.id === "antimicrobial");
      expect(antimicrobial?.price).toBe(195);
      const dryer = ADD_ONS.find(a => a.id === "dryer_vent");
      expect(dryer?.price).toBe(185);
      const blower = ADD_ONS.find(a => a.id === "blower_deep_clean");
      expect(blower?.price).toBe(395);
      const evap = ADD_ONS.find(a => a.id === "evap_coil");
      expect(evap?.price).toBe(295);
    });

    it("has 5 surcharges with correct prices", () => {
      expect(SURCHARGES).toHaveLength(5);
      const difficult = SURCHARGES.find(s => s.id === "difficult_access");
      expect(difficult?.price).toBe(150);
      const mold = SURCHARGES.find(s => s.id === "mold_protocol");
      expect(mold?.price).toBe(350);
    });
  });

  describe("calculateOnsitePricing - À La Carte", () => {
    it("calculates base tier for 1-10 vents", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 8,
        standardReturns: 1,
        largeReturns: 0,
        condition: "clean",
        packageId: null,
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      expect(result.lineItems.length).toBeGreaterThanOrEqual(2);
      // Base tier: $695 + 1 standard return: $45
      expect(result.total).toBe(695 + 45);
    });

    it("calculates base tier for 11-20 vents", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 15,
        standardReturns: 2,
        largeReturns: 0,
        condition: "clean",
        packageId: null,
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      // Base: $995 + 2 standard returns: $90
      expect(result.total).toBe(995 + 90);
    });

    it("calculates base tier for 21+ vents", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 25,
        standardReturns: 1,
        largeReturns: 1,
        condition: "clean",
        packageId: null,
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      // Base: $1395 + 1 standard: $45 + 1 large: $85
      expect(result.total).toBe(1395 + 45 + 85);
    });

    it("adds add-ons correctly", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 10,
        standardReturns: 1,
        largeReturns: 0,
        condition: "clean",
        packageId: null,
        addOnIds: ["antimicrobial", "dryer_vent"],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      // Base: $695 + return: $45 + antimicrobial: $195 + dryer: $185
      expect(result.total).toBe(695 + 45 + 195 + 185);
    });

    it("multiplies per-system add-ons", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 10,
        standardReturns: 1,
        largeReturns: 0,
        condition: "clean",
        packageId: null,
        addOnIds: ["antimicrobial"],
        surchargeIds: [],
        numSystems: 2,
      };
      const result = calculateOnsitePricing(input);
      // Base: $695 + return: $45 + antimicrobial: $195 × 2 = $390
      expect(result.total).toBe(695 + 45 + 390);
    });

    it("adds surcharges correctly", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 10,
        standardReturns: 1,
        largeReturns: 0,
        condition: "clean",
        packageId: null,
        addOnIds: [],
        surchargeIds: ["difficult_access", "two_story"],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      // Base: $695 + return: $45 + difficult: $150 + two_story: $100
      expect(result.total).toBe(695 + 45 + 150 + 100);
    });

    it("auto-adds heavy contamination surcharge", () => {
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
      // Base: $695 + return: $45 + heavy contamination auto: $150
      expect(result.total).toBe(695 + 45 + 150);
    });

    it("auto-adds mold protocol surcharge", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 10,
        standardReturns: 1,
        largeReturns: 0,
        condition: "mold",
        packageId: null,
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      // Base: $695 + return: $45 + mold protocol auto: $350
      expect(result.total).toBe(695 + 45 + 350);
    });

    it("does not double-add surcharge when manually selected and auto-added", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 10,
        standardReturns: 1,
        largeReturns: 0,
        condition: "heavy",
        packageId: null,
        addOnIds: [],
        surchargeIds: ["heavy_contamination"],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      // Should only have one heavy contamination line, not two
      const heavyLines = result.lineItems.filter(i => i.name.includes("Heavy Contamination"));
      expect(heavyLines).toHaveLength(1);
      // Base: $695 + return: $45 + heavy: $150
      expect(result.total).toBe(695 + 45 + 150);
    });
  });

  describe("calculateOnsitePricing - Package", () => {
    it("uses basic package pricing", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 8,
        standardReturns: 1,
        largeReturns: 0,
        condition: "clean",
        packageId: "basic",
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      expect(result.packageSelected).toBe("basic");
      expect(result.total).toBe(695);
    });

    it("uses standard package pricing", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 15,
        standardReturns: 2,
        largeReturns: 0,
        condition: "clean",
        packageId: "standard",
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      expect(result.packageSelected).toBe("standard");
      expect(result.total).toBe(1195);
    });

    it("uses premium package pricing", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 15,
        standardReturns: 2,
        largeReturns: 0,
        condition: "clean",
        packageId: "premium",
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      expect(result.packageSelected).toBe("premium");
      expect(result.total).toBe(1795);
    });

    it("adds extra vent charges beyond package limit", () => {
      const input: OnsiteInput = {
        mode: "onsite",
        supplyVents: 15, // basic covers 10, so 5 extra
        standardReturns: 1,
        largeReturns: 0,
        condition: "clean",
        packageId: "basic",
        addOnIds: [],
        surchargeIds: [],
        numSystems: 1,
      };
      const result = calculateOnsitePricing(input);
      // Package: $695 + 5 extra vents × $30 = $150
      expect(result.total).toBe(695 + 150);
    });
  });

  describe("calculateRemotePricing", () => {
    it("estimates vents from square footage", () => {
      const input: RemoteInput = {
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "unknown",
      };
      const result = calculateRemotePricing(input);
      // 2000 / 200 = 10 low, 2000 / 150 = 14 high
      expect(result.estimatedVents.low).toBe(10);
      expect(result.estimatedVents.high).toBe(14);
    });

    it("produces a price range", () => {
      const input: RemoteInput = {
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "unknown",
      };
      const result = calculateRemotePricing(input);
      expect(result.priceRange.low).toBeGreaterThan(0);
      expect(result.priceRange.high).toBeGreaterThan(result.priceRange.low);
    });

    it("adds metal duct surcharge for hard pipe", () => {
      const flexResult = calculateRemotePricing({
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "flex",
      });
      const metalResult = calculateRemotePricing({
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "hard_pipe",
      });
      expect(metalResult.priceRange.low).toBe(flexResult.priceRange.low + 100);
      expect(metalResult.breakdown.metalSurcharge).toBe(100);
    });

    it("scales with number of systems", () => {
      const oneSystem = calculateRemotePricing({
        mode: "remote",
        squareFootage: 2000,
        numSystems: 1,
        ductType: "flex",
      });
      const twoSystems = calculateRemotePricing({
        mode: "remote",
        squareFootage: 2000,
        numSystems: 2,
        ductType: "flex",
      });
      expect(twoSystems.priceRange.low).toBeGreaterThan(oneSystem.priceRange.low);
    });

    it("includes assumptions", () => {
      const result = calculateRemotePricing({
        mode: "remote",
        squareFootage: 3000,
        numSystems: 1,
        ductType: "unknown",
      });
      expect(result.assumptions.length).toBeGreaterThan(0);
      expect(result.assumptions.some(a => a.includes("3,000 sq ft"))).toBe(true);
    });

    it("handles large homes correctly", () => {
      const result = calculateRemotePricing({
        mode: "remote",
        squareFootage: 5000,
        numSystems: 2,
        ductType: "flex",
      });
      // 5000 / 200 = 25 low, 5000 / 150 = 34 high
      expect(result.estimatedVents.low).toBe(25);
      expect(result.estimatedVents.high).toBe(34);
      // Both should be in 21+ tier ($1395)
      expect(result.breakdown.baseLow).toBe(1395);
      expect(result.breakdown.baseHigh).toBe(1395);
    });
  });
});
