import { describe, expect, it } from "vitest";
import {
  calculatePricing,
  calculateMonthlyPayment,
  calculatePaymentRange,
  TAX_RATE,
  MARGIN_DIVISOR,
  ADDITIONAL_LABOR_RATE,
  LABOR_RATES,
  SURCHARGES,
  FINANCING_LOW_APR,
  FINANCING_HIGH_APR,
  FINANCING_LOW_TERM_MONTHS,
  FINANCING_HIGH_TERM_MONTHS,
  type PricebookItem,
} from "../shared/pricing";

// Sample equipment item for testing
const sampleEquipment: PricebookItem = {
  category: "80% Gas Split",
  tierDescription: "1 STAGE UP TO 16 SEER2 GAS SPLIT",
  tierClass: "entry",
  systemType: "Gas Split",
  tonnage: 3,
  condenserModel: "IN4A5S36AKAWA",
  airHandler: null,
  evapCoil: "IEVM4X25M17A",
  furnaceModel: "IN80MSL0451714A",
  seer2: 16.0,
  eer2: 13.5,
  hspf2: null,
  condenserCost: 1500,
  coilCost: 500,
  furnaceCost: 900,
  equipmentCost: 2900,
  mocp: "20A",
  thermostat: "ANY",
  is25cEligible: true,
  staging: "Single Stage",
};

describe("Pricing Engine", () => {
  describe("calculatePricing", () => {
    it("calculates basic pricing with full split install", () => {
      const result = calculatePricing(sampleEquipment, "full_split_install", [], 0, 1, 0);

      // Equipment cost = 2900
      expect(result.equipmentCost).toBe(2900);

      // Tax = 2900 * 0.09 = 261
      expect(result.taxAmount).toBe(261);

      // Labor = 1650 (full_split_install)
      expect(result.laborCost).toBe(LABOR_RATES["full_split_install"]);

      // No surcharges
      expect(result.surcharges).toBe(0);

      // No additional labor
      expect(result.additionalLabor).toBe(0);

      // Total cost = 2900 + 261 + 1650 + 0 + 0 = 4811
      expect(result.totalCost).toBe(4811);

      // Customer price = 4811 / 0.60 = 8018.33... rounded to 8019
      expect(result.customerPrice).toBe(Math.round(4811 / MARGIN_DIVISOR));
    });

    it("applies 9% tax on equipment cost", () => {
      const result = calculatePricing(sampleEquipment, "full_split_install", [], 0, 1, 0);
      expect(result.taxAmount).toBe(Math.round(sampleEquipment.equipmentCost * TAX_RATE * 100) / 100);
    });

    it("applies correct labor rate for each install type", () => {
      const installTypes = Object.keys(LABOR_RATES);
      for (const installType of installTypes) {
        if (installType === "additional_mini_split_head") continue;
        const result = calculatePricing(sampleEquipment, installType, [], 0, 1, 0);
        expect(result.laborCost).toBe(LABOR_RATES[installType]);
      }
    });

    it("adds surcharges correctly", () => {
      const surcharges = ["high_voltage_under_50", "tight_attic"];
      const result = calculatePricing(sampleEquipment, "full_split_install", surcharges, 0, 1, 0);

      const expectedSurcharges = SURCHARGES["high_voltage_under_50"].cost + SURCHARGES["tight_attic"].cost;
      expect(result.surcharges).toBe(expectedSurcharges);
    });

    it("multiplies flex runs by count", () => {
      const result = calculatePricing(sampleEquipment, "full_split_install", ["flex_run"], 0, 3, 0);
      expect(result.surcharges).toBe(SURCHARGES["flex_run"].cost * 3);
    });

    it("adds additional labor at $125/hr", () => {
      const result = calculatePricing(sampleEquipment, "full_split_install", [], 4, 1, 0);
      expect(result.additionalLabor).toBe(4 * ADDITIONAL_LABOR_RATE);
    });

    it("adds additional mini split heads at $550 each", () => {
      const result = calculatePricing(sampleEquipment, "mini_split_install", [], 0, 1, 2);
      expect(result.laborCost).toBe(LABOR_RATES["mini_split_install"] + 2 * LABOR_RATES["additional_mini_split_head"]);
    });

    it("divides total cost by 0.60 for 40% gross margin", () => {
      const result = calculatePricing(sampleEquipment, "full_split_install", [], 0, 1, 0);
      const expectedTotal = result.equipmentCost + result.taxAmount + result.laborCost + result.surcharges + result.additionalLabor;
      expect(result.totalCost).toBe(expectedTotal);
      expect(result.customerPrice).toBe(Math.round(expectedTotal / MARGIN_DIVISOR));
    });

    it("handles complex scenario with all add-ons", () => {
      const surcharges = [
        "high_voltage_over_50",
        "new_plenum_with_install",
        "flex_run",
        "tight_attic",
        "build_in_attic",
        "weekend_saturday",
      ];
      const result = calculatePricing(sampleEquipment, "full_split_install", surcharges, 2, 4, 0);

      const expectedSurcharges =
        SURCHARGES["high_voltage_over_50"].cost +
        SURCHARGES["new_plenum_with_install"].cost +
        SURCHARGES["flex_run"].cost * 4 +
        SURCHARGES["tight_attic"].cost +
        SURCHARGES["build_in_attic"].cost +
        SURCHARGES["weekend_saturday"].cost;

      expect(result.surcharges).toBe(expectedSurcharges);
      expect(result.additionalLabor).toBe(2 * ADDITIONAL_LABOR_RATE);
    });
  });

  describe("calculateMonthlyPayment", () => {
    it("calculates monthly payment with specified APR and term", () => {
      const payment = calculateMonthlyPayment(10000, 0.099, 144);
      // Verify it's a reasonable monthly payment
      expect(payment).toBeGreaterThan(0);
      expect(payment).toBeLessThan(200); // $10k over 12 years should be under $200/mo

      // Verify the formula: P * (r(1+r)^n) / ((1+r)^n - 1)
      const r = 0.099 / 12;
      const n = 144;
      const expected = 10000 * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      expect(payment).toBeCloseTo(expected, 1);
    });

    it("calculatePaymentRange returns low and high monthly payments", () => {
      const range = calculatePaymentRange(10000);
      expect(range.low).toBeGreaterThan(0);
      expect(range.high).toBeGreaterThan(range.low);
      // Low payment = long term, low APR; High payment = short term, high APR
      expect(range.low).toBeLessThan(150);
      expect(range.high).toBeGreaterThan(150);
    });

    it("returns 0 for 0 principal", () => {
      const payment = calculateMonthlyPayment(0);
      expect(payment).toBe(0);
    });

    it("scales linearly with principal", () => {
      const payment1 = calculateMonthlyPayment(10000);
      const payment2 = calculateMonthlyPayment(20000);
      expect(payment2).toBeCloseTo(payment1 * 2, 0);
    });
  });
});

describe("Pricing Constants", () => {
  it("has correct tax rate of 9%", () => {
    expect(TAX_RATE).toBe(0.09);
  });

  it("has correct margin divisor of 0.60", () => {
    expect(MARGIN_DIVISOR).toBe(0.60);
  });

  it("has correct additional labor rate of $125/hr", () => {
    expect(ADDITIONAL_LABOR_RATE).toBe(125);
  });

  it("has correct financing terms", () => {
    expect(FINANCING_LOW_APR).toBe(0.07);
    expect(FINANCING_HIGH_APR).toBe(0.15);
    expect(FINANCING_LOW_TERM_MONTHS).toBe(60);
    expect(FINANCING_HIGH_TERM_MONTHS).toBe(144);
  });

  it("has all required labor rates", () => {
    expect(LABOR_RATES["full_split_install"]).toBe(1650);
    expect(LABOR_RATES["full_package_install"]).toBe(1300);
    expect(LABOR_RATES["mini_split_install"]).toBe(1000);
    expect(LABOR_RATES["additional_mini_split_head"]).toBe(550);
    expect(LABOR_RATES["changeout_split"]).toBe(1400);
    expect(LABOR_RATES["changeout_package"]).toBe(1000);
    expect(LABOR_RATES["condenser_only"]).toBe(800);
    expect(LABOR_RATES["furnace_coil_only"]).toBe(950);
  });

  it("has all required surcharges", () => {
    expect(SURCHARGES["high_voltage_under_50"].cost).toBe(500);
    expect(SURCHARGES["high_voltage_over_50"].cost).toBe(600);
    expect(SURCHARGES["new_plenum_with_install"].cost).toBe(150);
    expect(SURCHARGES["new_plenum_without_install"].cost).toBe(300);
    expect(SURCHARGES["flex_run"].cost).toBe(250);
    expect(SURCHARGES["tight_attic"].cost).toBe(250);
    expect(SURCHARGES["build_in_attic"].cost).toBe(300);
    expect(SURCHARGES["weekend_saturday"].cost).toBe(300);
    expect(SURCHARGES["weekend_sunday"].cost).toBe(600);
  });
});
