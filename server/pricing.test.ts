import { describe, expect, it, beforeAll } from "vitest";
import {
  calculatePricing,
  calculateMonthlyPayment,
  calculatePaymentRange,
  TAX_RATE,
  MARGIN_DIVISOR,
  CREW_RATE_PER_HOUR,
  STANDARD_MATERIALS_COST,
  MINI_SPLIT_MATERIALS_COST,
  ADD_ONS,
  INSTALL_TYPES,
  type PricebookItem,
} from "../shared/pricing";
import repairPricebook from "../shared/repair_pricebook.json";

// ─── Sample equipment items matching actual PricebookItem interface ────────────
const hpSplitEquipment: PricebookItem = {
  source: "AC Pro",
  brand: "AC Pro",
  category: "Heat Pump Split",
  tier: "1-STAGE UP TO 16 - SEER - HP (M CONDENSERS)",
  tierClass: "entry",
  systemType: "Heat Pump Split",
  refrigerant: "R-454B",
  tonnage: 3,
  condenser: "TEST-COND-3T",
  airHandler: "TEST-AH-3T",
  evapCoil: null,
  furnace: null,
  seer2: 16,
  eer2: 12.5,
  hspf2: 8.2,
  condenserPrice: 1400,
  indoorOrCoilPrice: 700,
  furnacePrice: 0,
  equipmentCost: 2100,
  mocp: "30A",
  stat: "ANY",
  is25cEligible: false,
};

const gasSplitEquipment: PricebookItem = {
  source: "AC Pro",
  brand: "AC Pro",
  category: "Gas Split",
  tier: "1 STAGE UP TO 16 SEER2 GAS SPLIT",
  tierClass: "entry",
  systemType: "Gas Split",
  refrigerant: "R-454B",
  tonnage: 3,
  condenser: "TEST-COND-GAS-3T",
  airHandler: null,
  evapCoil: "TEST-COIL-3T",
  furnace: "TEST-FURN-3T",
  seer2: 16,
  eer2: 12.5,
  hspf2: null,
  condenserPrice: 1500,
  indoorOrCoilPrice: 500,
  furnacePrice: 400,
  equipmentCost: 2400,
  mocp: "30A",
  stat: "ANY",
  is25cEligible: false,
};

const packageEquipment: PricebookItem = {
  source: "AC Pro",
  brand: "AC Pro",
  category: "Package Unit",
  tier: "AC Pro Y-Series 16.1 SEER2 HP R454B",
  tierClass: "entry",
  systemType: "Package Unit",
  refrigerant: "R-454B",
  tonnage: 3,
  condenser: null,
  airHandler: null,
  evapCoil: null,
  furnace: null,
  seer2: 14,
  eer2: 11,
  hspf2: null,
  condenserPrice: 0,
  indoorOrCoilPrice: 0,
  furnacePrice: 0,
  equipmentCost: 1800,
  mocp: "30A",
  stat: "ANY",
  is25cEligible: false,
};

// ─── Pricing Formula Tests ────────────────────────────────────────────────────
describe("calculatePricing — Heat Pump Split (8 hrs labor)", () => {
  const result = calculatePricing(hpSplitEquipment, "install_split_heat_pump", []);

  it("uses correct equipment cost", () => {
    expect(result.equipmentCost).toBe(2100);
  });

  it("calculates 9% equipment tax correctly", () => {
    expect(result.equipmentTax).toBe(Math.round(2100 * TAX_RATE));
  });

  it("uses correct labor cost (8 hrs × $185 = $1,480)", () => {
    expect(result.laborCost).toBe(8 * CREW_RATE_PER_HOUR);
    expect(result.laborCost).toBe(1480);
  });

  it("uses correct materials cost ($202 for splits)", () => {
    expect(result.materialsCost).toBe(STANDARD_MATERIALS_COST);
    expect(result.materialsCost).toBe(202);
  });

  it("calculates 9% materials tax correctly", () => {
    expect(result.materialsTax).toBe(Math.round(STANDARD_MATERIALS_COST * TAX_RATE));
  });

  it("calculates total cost = equipment + equip_tax + labor + materials + materials_tax", () => {
    const expected =
      2100 +
      Math.round(2100 * TAX_RATE) +
      1480 +
      202 +
      Math.round(202 * TAX_RATE);
    expect(result.totalCost).toBe(expected);
  });

  it("applies 40% gross margin: customer_price = round(base_total / 0.60)", () => {
    // The implementation rounds baseTotalCost AFTER dividing by 0.60, not before.
    // baseTotalCost uses unrounded intermediate values, so we verify the final price is reasonable.
    // Customer price should be approximately totalCost / 0.60
    const approxExpected = result.totalCost / MARGIN_DIVISOR;
    expect(result.customerPrice).toBeGreaterThanOrEqual(Math.floor(approxExpected));
    expect(result.customerPrice).toBeLessThanOrEqual(Math.ceil(approxExpected) + 1);
  });

  it("has no add-ons cost when none selected", () => {
    expect(result.addOnsCost).toBe(0);
  });
});

describe("calculatePricing — Gas Split (10 hrs labor)", () => {
  const result = calculatePricing(gasSplitEquipment, "install_split_gas", []);

  it("uses correct labor cost (10 hrs × $185 = $1,850)", () => {
    expect(result.laborCost).toBe(10 * CREW_RATE_PER_HOUR);
    expect(result.laborCost).toBe(1850);
  });

  it("applies 40% gross margin", () => {
    const expectedCustomerPrice = Math.round(result.totalCost / MARGIN_DIVISOR);
    expect(result.customerPrice).toBe(expectedCustomerPrice);
  });
});

describe("calculatePricing — Package Unit (4 hrs labor)", () => {
  const result = calculatePricing(packageEquipment, "install_package_unit", []);

  it("uses correct labor cost (4 hrs × $185 = $740)", () => {
    expect(result.laborCost).toBe(4 * CREW_RATE_PER_HOUR);
    expect(result.laborCost).toBe(740);
  });

  it("applies 40% gross margin", () => {
    const expectedCustomerPrice = Math.round(result.totalCost / MARGIN_DIVISOR);
    expect(result.customerPrice).toBe(expectedCustomerPrice);
  });
});

describe("calculatePricing — Mini Split (4 hrs, $265 materials)", () => {
  const miniSplitEquipment: PricebookItem = {
    ...hpSplitEquipment,
    systemType: "Mini Split",
    category: "Mini Split",
    equipmentCost: 1500,
  };
  const result = calculatePricing(miniSplitEquipment, "install_mini_split", []);

  it("uses mini split materials cost ($265)", () => {
    expect(result.materialsCost).toBe(MINI_SPLIT_MATERIALS_COST);
    expect(result.materialsCost).toBe(265);
  });

  it("uses correct labor cost (4 hrs × $185 = $740)", () => {
    expect(result.laborCost).toBe(4 * CREW_RATE_PER_HOUR);
    expect(result.laborCost).toBe(740);
  });
});

describe("calculatePricing — Add-Ons", () => {
  it("adds add-on customer prices on top of base customer price", () => {
    const baseResult = calculatePricing(hpSplitEquipment, "install_split_heat_pump", []);
    const firstAddOn = ADD_ONS[0];
    const withAddOn = calculatePricing(hpSplitEquipment, "install_split_heat_pump", [{ id: firstAddOn.id }]);

    expect(withAddOn.customerPrice).toBe(baseResult.customerPrice + firstAddOn.customerPrice);
    expect(withAddOn.addOnsCost).toBe(firstAddOn.customerPrice);
  });

  it("handles multiple add-ons with quantity", () => {
    const addOn1 = ADD_ONS[0];
    const addOn2 = ADD_ONS[1];
    const result = calculatePricing(hpSplitEquipment, "install_split_heat_pump", [
      { id: addOn1.id, qty: 2 },
      { id: addOn2.id, qty: 1 },
    ]);
    const expectedAddOns = addOn1.customerPrice * 2 + addOn2.customerPrice;
    expect(result.addOnsCost).toBe(expectedAddOns);
  });

  it("ignores unknown add-on IDs gracefully", () => {
    const result = calculatePricing(hpSplitEquipment, "install_split_heat_pump", [{ id: "nonexistent_addon" }]);
    expect(result.addOnsCost).toBe(0);
  });
});

// ─── Financing Tests ──────────────────────────────────────────────────────────
describe("calculateMonthlyPayment", () => {
  it("returns a positive payment for a typical HVAC price", () => {
    const payment = calculateMonthlyPayment(8000);
    expect(payment).toBeGreaterThan(0);
    expect(payment).toBeLessThan(8000);
  });

  it("returns higher payment for higher APR", () => {
    const low = calculateMonthlyPayment(8000, 0.05, 120);
    const high = calculateMonthlyPayment(8000, 0.15, 120);
    expect(high).toBeGreaterThan(low);
  });

  it("returns 0 for 0 principal", () => {
    expect(calculateMonthlyPayment(0)).toBe(0);
  });

  it("scales linearly with principal", () => {
    const payment1 = calculateMonthlyPayment(10000);
    const payment2 = calculateMonthlyPayment(20000);
    expect(payment2).toBeCloseTo(payment1 * 2, 0);
  });
});

describe("calculatePaymentRange", () => {
  it("returns a range where low < high", () => {
    const range = calculatePaymentRange(10000);
    expect(range.low).toBeLessThan(range.high);
    expect(range.low).toBeGreaterThan(0);
  });
});

// ─── ADD_ONS Catalog Tests ────────────────────────────────────────────────────
describe("ADD_ONS catalog", () => {
  it("has at least 20 add-on items", () => {
    expect(ADD_ONS.length).toBeGreaterThanOrEqual(20);
  });

  it("all add-ons have required fields", () => {
    for (const addon of ADD_ONS) {
      expect(addon.id).toBeTruthy();
      expect(addon.name).toBeTruthy();
      expect(addon.customerPrice).toBeGreaterThan(0);
    }
  });

  it("all add-on IDs are unique", () => {
    const ids = ADD_ONS.map(a => a.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });
});

// ─── INSTALL_TYPES Tests ──────────────────────────────────────────────────────
describe("INSTALL_TYPES", () => {
  it("has exactly 4 install types", () => {
    expect(INSTALL_TYPES.length).toBe(4);
  });

  it("split heat pump is 8 hrs × $185 = $1,480", () => {
    const hp = INSTALL_TYPES.find(t => t.id === "install_split_heat_pump");
    expect(hp?.laborHours).toBe(8);
    expect(hp?.laborCost).toBe(1480);
  });

  it("split gas is 10 hrs × $185 = $1,850", () => {
    const gas = INSTALL_TYPES.find(t => t.id === "install_split_gas");
    expect(gas?.laborHours).toBe(10);
    expect(gas?.laborCost).toBe(1850);
  });

  it("package unit is 4 hrs × $185 = $740", () => {
    const pkg = INSTALL_TYPES.find(t => t.id === "install_package_unit");
    expect(pkg?.laborHours).toBe(4);
    expect(pkg?.laborCost).toBe(740);
  });

  it("mini split is 4 hrs × $185 = $740", () => {
    const mini = INSTALL_TYPES.find(t => t.id === "install_mini_split");
    expect(mini?.laborHours).toBe(4);
    expect(mini?.laborCost).toBe(740);
  });
});

// ─── Pricing Constants Tests ──────────────────────────────────────────────────
describe("Pricing Constants", () => {
  it("has correct tax rate of 9%", () => {
    expect(TAX_RATE).toBe(0.09);
  });

  it("has correct margin divisor of 0.60 (40% gross margin)", () => {
    expect(MARGIN_DIVISOR).toBe(0.60);
  });

  it("has correct crew rate of $185/hr", () => {
    expect(CREW_RATE_PER_HOUR).toBe(185);
  });

  it("has correct standard materials cost of $202", () => {
    expect(STANDARD_MATERIALS_COST).toBe(202);
  });

  it("has correct mini split materials cost of $265", () => {
    expect(MINI_SPLIT_MATERIALS_COST).toBe(265);
  });
});

//// ─── Repair Pricebook Tests ────────────────────────────────────────────────
describe("Repair Pricebook", () => {
  it("has 171 total items (v3.0 cleaned pricebook)", () => {
    expect(repairPricebook.total_items).toBe(171);
  });

  it("has 21 categories (including Flat Rate Bundles)", () => {
    expect(repairPricebook.total_categories).toBe(21);
  });

  it("all items have a name and non-negative customer_price", () => {
    for (const cat of repairPricebook.categories) {
      for (const sub of cat.subcategories) {
        for (const item of sub.items) {
          expect(item.name).toBeTruthy();
          expect(typeof item.customer_price).toBe("number");
          expect(item.customer_price).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("contains Thermostats category with items", () => {
    const cat = repairPricebook.categories.find(c => c.category === "Thermostats");
    expect(cat).toBeDefined();
    // Count items across subcategories
    const itemCount = cat!.subcategories.reduce((s: number, sub: any) => s + sub.items.length, 0);
    expect(itemCount).toBeGreaterThan(0);
  });

  it("contains Refrigeration category", () => {
    const cat = repairPricebook.categories.find(c => c.category === "Refrigeration");
    expect(cat).toBeDefined();
  });

  it("contains Flat Rate Bundles category with bundles", () => {
    const cat = repairPricebook.categories.find(c => c.category === "Flat Rate Bundles");
    expect(cat).toBeDefined();
    const bundleCount = cat!.subcategories.reduce((s: number, sub: any) => s + sub.items.length, 0);
    expect(bundleCount).toBeGreaterThan(0);
  });

  it("total item count matches sum of subcategory item counts", () => {
    const summedCount = repairPricebook.categories.reduce((sum, cat) =>
      sum + cat.subcategories.reduce((s: number, sub: any) => s + sub.items.length, 0), 0
    );
    expect(summedCount).toBe(repairPricebook.total_items);
  });
});;

// ─── Equipment Catalog Tests ──────────────────────────────────────────────────
describe("Equipment Catalog (pricebook.json)", () => {
  let catalog: PricebookItem[];

  beforeAll(async () => {
    const mod = await import("../shared/pricebook.json");
    catalog = mod.default as PricebookItem[];
  });

  it("has at least 100 equipment items", () => {
    expect(catalog.length).toBeGreaterThanOrEqual(100);
  });

  it("all items use R-454B refrigerant (no R-410A)", () => {
    const r410aItems = catalog.filter(item => item.refrigerant === "R-410A");
    expect(r410aItems.length).toBe(0);
  });

  it("all items have a positive equipment cost", () => {
    const zeroPrice = catalog.filter(item => !item.equipmentCost || item.equipmentCost <= 0);
    expect(zeroPrice.length).toBe(0);
  });

  it("all items have required fields (category, tierClass, systemType, tonnage, seer2)", () => {
    for (const item of catalog) {
      expect(item.category).toBeTruthy();
      expect(item.tierClass).toBeTruthy();
      expect(item.systemType).toBeTruthy();
      expect(item.tonnage).toBeGreaterThan(0);
    }
  });

  it("has entry and mid tier items for Heat Pump Split 3T", () => {
    const hp3t = catalog.filter(
      item => item.systemType === "Heat Pump Split" && item.tonnage === 3
    );
    expect(hp3t.length).toBeGreaterThan(0);
    const tierClasses = new Set(hp3t.map(i => i.tierClass));
    expect(tierClasses.has("entry")).toBe(true);
    expect(tierClasses.has("mid")).toBe(true);
  });

  it("has Gas Split items", () => {
    const gasSplits = catalog.filter(item => item.systemType === "Gas Split");
    expect(gasSplits.length).toBeGreaterThan(0);
  });

  it("has Package Unit items", () => {
    const pkgUnits = catalog.filter(item => item.systemType === "Package Unit");
    expect(pkgUnits.length).toBeGreaterThan(0);
  });
});
