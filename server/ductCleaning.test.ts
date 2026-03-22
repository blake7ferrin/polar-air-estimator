import { describe, it, expect } from "vitest";
import {
  calculateDuctCleaningPricing,
  type DuctCleaningPropertyDetails,
  DUCT_CLEANING_GOOD_INCLUDES,
  DUCT_CLEANING_BETTER_INCLUDES,
  DUCT_CLEANING_BEST_INCLUDES,
} from "../shared/pricing";

const baseProperty: DuctCleaningPropertyDetails = {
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

describe("Duct Cleaning Pricing Engine", () => {
  describe("Base prices by system count", () => {
    it("1 system: Good=$475, Better=$700, Best=$950", () => {
      const result = calculateDuctCleaningPricing({ ...baseProperty, numSystems: 1 }, true, false);
      expect(result.tiers[0].price).toBe(475);
      expect(result.tiers[1].price).toBe(700);
      expect(result.tiers[2].price).toBe(950);
    });

    it("2 systems: Good=$950, Better=$1400, Best=$1900", () => {
      const result = calculateDuctCleaningPricing({ ...baseProperty, numSystems: 2 }, true, false);
      expect(result.tiers[0].price).toBe(950);
      expect(result.tiers[1].price).toBe(1400);
      expect(result.tiers[2].price).toBe(1900);
    });

    it("3 systems: Good=$1400, Better=$2050, Best=$2800", () => {
      const result = calculateDuctCleaningPricing({ ...baseProperty, numSystems: 3 }, true, false);
      expect(result.tiers[0].price).toBe(1400);
      expect(result.tiers[1].price).toBe(2050);
      expect(result.tiers[2].price).toBe(2800);
    });
  });

  describe("Price modifiers", () => {
    it("post-mold remediation adds $150 per system", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, numSystems: 2, postMoldRemediation: true },
        true,
        false
      );
      // 2 systems × $150 = $300 added
      expect(result.tiers[0].price).toBe(950 + 300);
      expect(result.tiers[1].price).toBe(1400 + 300);
      expect(result.tiers[2].price).toBe(1900 + 300);
    });

    it("3+ stories adds $100", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, numStories: 3 },
        true,
        false
      );
      expect(result.tiers[0].price).toBe(475 + 100);
      expect(result.tiers[1].price).toBe(700 + 100);
      expect(result.tiers[2].price).toBe(950 + 100);
    });

    it("2 stories does NOT add surcharge", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, numStories: 2 },
        true,
        false
      );
      expect(result.tiers[0].price).toBe(475);
    });

    it("over 4000 sqft with 1 system adds $150", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, numSystems: 1, squareFootage: 4500 },
        true,
        false
      );
      expect(result.tiers[0].price).toBe(475 + 150);
    });

    it("over 5000 sqft with 2 systems adds $150", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, numSystems: 2, squareFootage: 5500 },
        true,
        false
      );
      expect(result.tiers[0].price).toBe(950 + 150);
    });

    it("4000 sqft with 2 systems does NOT add surcharge", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, numSystems: 2, squareFootage: 4000 },
        true,
        false
      );
      expect(result.tiers[0].price).toBe(950);
    });

    it("never been cleaned adds $100", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, neverBeenCleaned: true },
        true,
        false
      );
      expect(result.tiers[0].price).toBe(475 + 100);
    });

    it("multiple modifiers stack correctly", () => {
      const result = calculateDuctCleaningPricing(
        {
          ...baseProperty,
          numSystems: 1,
          postMoldRemediation: true,    // +150
          numStories: 3,                 // +100
          squareFootage: 4500,           // +150
          neverBeenCleaned: true,        // +100
        },
        true,
        false
      );
      const totalMod = 150 + 100 + 150 + 100; // 500
      expect(result.tiers[0].price).toBe(475 + totalMod);
      expect(result.tiers[1].price).toBe(700 + totalMod);
      expect(result.tiers[2].price).toBe(950 + totalMod);
    });
  });

  describe("Auto-recommend logic", () => {
    it("recommends Better for post-mold remediation", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, postMoldRemediation: true },
        true,
        false
      );
      expect(result.tiers[0].recommended).toBe(false);
      expect(result.tiers[1].recommended).toBe(true);
      expect(result.tiers[1].recommendReason).toContain("mold");
      expect(result.tiers[2].recommended).toBe(false);
    });

    it("recommends Better for never cleaned + pets", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, neverBeenCleaned: true, pets: true },
        true,
        false
      );
      expect(result.tiers[1].recommended).toBe(true);
      expect(result.tiers[1].recommendReason).toContain("pets");
    });

    it("no recommendation by default", () => {
      const result = calculateDuctCleaningPricing(baseProperty, true, false);
      expect(result.tiers.every(t => !t.recommended)).toBe(true);
    });

    it("pets alone does NOT trigger recommendation", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, pets: true },
        true,
        false
      );
      expect(result.tiers.every(t => !t.recommended)).toBe(true);
    });
  });

  describe("Disclaimer logic", () => {
    it("shows disclaimer when no inspection and no photos", () => {
      const result = calculateDuctCleaningPricing(baseProperty, false, false);
      expect(result.showDisclaimer).toBe(true);
      expect(result.disclaimerText).toContain("subject to on-site inspection");
    });

    it("hides disclaimer when on-site inspection completed", () => {
      const result = calculateDuctCleaningPricing(baseProperty, true, false);
      expect(result.showDisclaimer).toBe(false);
    });

    it("hides disclaimer when photos uploaded", () => {
      const result = calculateDuctCleaningPricing(baseProperty, false, true);
      expect(result.showDisclaimer).toBe(false);
    });
  });

  describe("Tier includes", () => {
    it("Good tier has 4 items", () => {
      expect(DUCT_CLEANING_GOOD_INCLUDES).toHaveLength(4);
      expect(DUCT_CLEANING_GOOD_INCLUDES).toContain("Filter replacement");
    });

    it("Better tier includes everything in Good plus extras", () => {
      for (const item of DUCT_CLEANING_GOOD_INCLUDES) {
        expect(DUCT_CLEANING_BETTER_INCLUDES).toContain(item);
      }
      expect(DUCT_CLEANING_BETTER_INCLUDES).toContain("Dryer vent cleaning");
    });

    it("Best tier includes everything in Better plus extras", () => {
      for (const item of DUCT_CLEANING_BETTER_INCLUDES) {
        expect(DUCT_CLEANING_BEST_INCLUDES).toContain(item);
      }
      expect(DUCT_CLEANING_BEST_INCLUDES).toContain("1-year mold-free guarantee on ductwork");
    });
  });

  describe("Tier structure", () => {
    it("always returns exactly 3 tiers in order: good, better, best", () => {
      const result = calculateDuctCleaningPricing(baseProperty, true, false);
      expect(result.tiers).toHaveLength(3);
      expect(result.tiers[0].tier).toBe("good");
      expect(result.tiers[1].tier).toBe("better");
      expect(result.tiers[2].tier).toBe("best");
    });

    it("tier labels are correct", () => {
      const result = calculateDuctCleaningPricing(baseProperty, true, false);
      expect(result.tiers[0].label).toBe("Basic Clean");
      expect(result.tiers[1].label).toBe("Deep Clean");
      expect(result.tiers[2].label).toBe("Premium Restoration");
    });

    it("basePrice reflects base without modifiers", () => {
      const result = calculateDuctCleaningPricing(
        { ...baseProperty, neverBeenCleaned: true },
        true,
        false
      );
      expect(result.tiers[0].basePrice).toBe(475);
      expect(result.tiers[0].price).toBe(575);
    });
  });
});
