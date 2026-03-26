/**
 * Duct Cleaning Pricing Engine
 * Uses the Polar Air duct cleaning pricebook for accurate pricing.
 * Two modes: Onsite Inspection (exact) and Remote Estimate (range).
 */

// ── Pricebook Data (from polar_air_duct_cleaning_pricebook.json) ──

export const DUCT_BASE_TIERS = {
  "1-10": { name: "Duct Cleaning: 1-10 Vents", price: 695 },
  "11-20": { name: "Duct Cleaning: 11-20 Vents", price: 995 },
  "21+": { name: "Duct Cleaning: 21+ Vents", price: 1395 },
} as const;

export const RETURN_PRICING = {
  standard: { name: "Standard Return Vent Cleaning", price: 45 },
  large: { name: "Large/Main Return Vent Cleaning", price: 85 },
} as const;

export const ADD_ONS = [
  { id: "antimicrobial", name: "Antimicrobial Sanitizing / Fogging", price: 195, unit: "Per System", description: "EPA-registered antimicrobial fogging treatment to kill mold, bacteria, and odors" },
  { id: "blower_deep_clean", name: "Blower Motor Deep Clean (Pull & Clean)", price: 395, unit: "Each", description: "Removal of blower motor and wheel for deep chemical cleaning" },
  { id: "evap_coil", name: "Evaporator Coil Deep Clean", price: 295, unit: "Each", description: "Chemical foaming and deep cleaning of indoor evaporator coil" },
  { id: "dryer_vent", name: "Dryer Vent Cleaning (Standard)", price: 185, unit: "Each", description: "Standard dryer vent cleaning (ground level, up to 15 ft)" },
  { id: "dryer_vent_roof", name: "Dryer Vent Cleaning (Roof Access / Long Run)", price: 285, unit: "Each", description: "Dryer vent requiring roof access or exceeding 15 ft" },
] as const;

export const SURCHARGES = [
  { id: "difficult_access", name: "Difficult Access Surcharge", price: 150, description: "Tight attics, crawl spaces, or difficult access" },
  { id: "two_story", name: "Two-Story Surcharge", price: 100, description: "Additional labor and equipment for two-story homes" },
  { id: "heavy_contamination", name: "Heavy Contamination (Pet Hair / Debris)", price: 150, description: "Extreme buildup of pet hair, construction debris, or heavy contamination" },
  { id: "mold_protocol", name: "Mold Remediation Protocol Surcharge", price: 350, description: "Safety protocols, containment, and specialized cleaning for mold" },
  { id: "metal_duct", name: "Metal Ductwork Adjustment", price: 100, description: "Rigid metal ductwork requires different agitation tools" },
] as const;

export const PACKAGES = [
  {
    id: "basic",
    name: "Basic Clean Package",
    price: 695,
    description: "1-10 vents, 1 standard return, basic air handler vacuum",
    badge: "Value",
    includes: [
      "Up to 10 supply vents cleaned",
      "1 standard return vent cleaned",
      "Main trunk line cleaning",
      "Basic air handler/blower compartment vacuum",
    ],
  },
  {
    id: "standard",
    name: "Standard Package",
    price: 1195,
    description: "11-20 vents, up to 2 returns, air handler vacuum, antimicrobial fogging",
    badge: "Recommended",
    recommended: true,
    includes: [
      "Up to 20 supply vents cleaned",
      "Up to 2 return vents cleaned",
      "Main trunk line cleaning",
      "Basic air handler/blower compartment vacuum",
      "Antimicrobial sanitizing/fogging treatment",
    ],
  },
  {
    id: "premium",
    name: "Premium IAQ Package",
    price: 1795,
    description: "11-20 vents, up to 2 returns, blower deep clean, evap coil clean, antimicrobial fogging",
    badge: "Best Value",
    includes: [
      "Up to 20 supply vents cleaned",
      "Up to 2 return vents cleaned",
      "Main trunk line cleaning",
      "Blower motor deep clean (pull & clean)",
      "Evaporator coil deep clean",
      "Antimicrobial sanitizing/fogging treatment",
    ],
  },
] as const;

// ── Types ──

export type ConditionLevel = "clean" | "moderate" | "heavy" | "mold";

export interface OnsiteInput {
  mode: "onsite";
  supplyVents: number;
  standardReturns: number;
  largeReturns: number;
  condition: ConditionLevel;
  packageId: string | null; // null = à la carte
  addOnIds: string[];
  surchargeIds: string[];
  numSystems: number;
}

export interface RemoteInput {
  mode: "remote";
  squareFootage: number;
  numSystems: number;
  ductType: "flex" | "hard_pipe" | "unknown";
}

export interface LineItem {
  name: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  total: number;
  category: "base" | "return" | "addon" | "surcharge" | "package";
}

export interface OnsiteResult {
  mode: "onsite";
  lineItems: LineItem[];
  subtotal: number;
  total: number;
  packageSelected: string | null;
}

export interface RemoteResult {
  mode: "remote";
  estimatedVents: { low: number; high: number };
  priceRange: { low: number; high: number };
  breakdown: {
    baseLow: number;
    baseHigh: number;
    typicalAddOns: number;
    metalSurcharge: number;
  };
  assumptions: string[];
}

// ── Onsite Pricing Calculation ──

export function calculateOnsitePricing(input: OnsiteInput): OnsiteResult {
  const lineItems: LineItem[] = [];

  if (input.packageId) {
    // Package-based pricing
    const pkg = PACKAGES.find(p => p.id === input.packageId);
    if (pkg) {
      lineItems.push({
        name: pkg.name,
        description: pkg.description,
        quantity: 1,
        unitPrice: pkg.price,
        total: pkg.price,
        category: "package",
      });
    }

    // Extra vents beyond package limits
    const pkgMaxVents = input.packageId === "basic" ? 10 : 20;
    if (input.supplyVents > pkgMaxVents) {
      const extraVents = input.supplyVents - pkgMaxVents;
      // Use the next tier pricing difference for extras
      const extraPerVent = input.supplyVents <= 20 ? 30 : 20; // rough per-vent cost
      lineItems.push({
        name: `Additional Supply Vents (${extraVents} beyond package)`,
        quantity: extraVents,
        unitPrice: extraPerVent,
        total: extraVents * extraPerVent,
        category: "base",
      });
    }

    // Extra returns beyond package limits
    const pkgMaxReturns = input.packageId === "basic" ? 1 : 2;
    const totalReturns = input.standardReturns + input.largeReturns;
    if (totalReturns > pkgMaxReturns) {
      const extraStd = Math.max(0, input.standardReturns - pkgMaxReturns);
      const extraLarge = input.largeReturns;
      if (extraStd > 0) {
        lineItems.push({
          name: RETURN_PRICING.standard.name,
          quantity: extraStd,
          unitPrice: RETURN_PRICING.standard.price,
          total: extraStd * RETURN_PRICING.standard.price,
          category: "return",
        });
      }
      if (extraLarge > 0 && totalReturns > pkgMaxReturns) {
        lineItems.push({
          name: RETURN_PRICING.large.name,
          quantity: extraLarge,
          unitPrice: RETURN_PRICING.large.price,
          total: extraLarge * RETURN_PRICING.large.price,
          category: "return",
        });
      }
    }
  } else {
    // À la carte pricing
    const ventTier = input.supplyVents <= 10 ? "1-10" : input.supplyVents <= 20 ? "11-20" : "21+";
    const tier = DUCT_BASE_TIERS[ventTier];
    lineItems.push({
      name: tier.name,
      description: `Complete negative air duct cleaning for ${input.supplyVents} supply vents`,
      quantity: 1,
      unitPrice: tier.price,
      total: tier.price,
      category: "base",
    });

    // Returns
    if (input.standardReturns > 0) {
      lineItems.push({
        name: RETURN_PRICING.standard.name,
        quantity: input.standardReturns,
        unitPrice: RETURN_PRICING.standard.price,
        total: input.standardReturns * RETURN_PRICING.standard.price,
        category: "return",
      });
    }
    if (input.largeReturns > 0) {
      lineItems.push({
        name: RETURN_PRICING.large.name,
        quantity: input.largeReturns,
        unitPrice: RETURN_PRICING.large.price,
        total: input.largeReturns * RETURN_PRICING.large.price,
        category: "return",
      });
    }
  }

  // Add-ons
  for (const addOnId of input.addOnIds) {
    const addOn = ADD_ONS.find(a => a.id === addOnId);
    if (addOn) {
      const qty = addOn.unit === "Per System" ? input.numSystems : 1;
      lineItems.push({
        name: addOn.name,
        description: addOn.description,
        quantity: qty,
        unitPrice: addOn.price,
        total: qty * addOn.price,
        category: "addon",
      });
    }
  }

  // Surcharges
  for (const surchargeId of input.surchargeIds) {
    const surcharge = SURCHARGES.find(s => s.id === surchargeId);
    if (surcharge) {
      lineItems.push({
        name: surcharge.name,
        description: surcharge.description,
        quantity: 1,
        unitPrice: surcharge.price,
        total: surcharge.price,
        category: "surcharge",
      });
    }
  }

  // Auto-add condition-based surcharges
  if (input.condition === "heavy" && !input.surchargeIds.includes("heavy_contamination")) {
    const surcharge = SURCHARGES.find(s => s.id === "heavy_contamination")!;
    lineItems.push({
      name: surcharge.name + " (auto-added)",
      description: surcharge.description,
      quantity: 1,
      unitPrice: surcharge.price,
      total: surcharge.price,
      category: "surcharge",
    });
  }
  if (input.condition === "mold" && !input.surchargeIds.includes("mold_protocol")) {
    const surcharge = SURCHARGES.find(s => s.id === "mold_protocol")!;
    lineItems.push({
      name: surcharge.name + " (auto-added)",
      description: surcharge.description,
      quantity: 1,
      unitPrice: surcharge.price,
      total: surcharge.price,
      category: "surcharge",
    });
  }

  const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);

  return {
    mode: "onsite",
    lineItems,
    subtotal,
    total: subtotal,
    packageSelected: input.packageId,
  };
}

// ── Remote Estimate Calculation ──

export function calculateRemotePricing(input: RemoteInput): RemoteResult {
  // Estimate vent count: roughly 1 vent per 150-200 sqft
  const ventsLow = Math.max(5, Math.floor(input.squareFootage / 200));
  const ventsHigh = Math.ceil(input.squareFootage / 150);

  // Base pricing from vent tiers
  const getBaseTierPrice = (vents: number): number => {
    if (vents <= 10) return DUCT_BASE_TIERS["1-10"].price;
    if (vents <= 20) return DUCT_BASE_TIERS["11-20"].price;
    return DUCT_BASE_TIERS["21+"].price;
  };

  const baseLow = getBaseTierPrice(ventsLow);
  const baseHigh = getBaseTierPrice(ventsHigh);

  // Typical returns: 1-2 standard + 0-1 large
  const returnLow = RETURN_PRICING.standard.price; // 1 standard return
  const returnHigh = RETURN_PRICING.standard.price * 2 + RETURN_PRICING.large.price; // 2 standard + 1 large

  // Typical add-ons: antimicrobial fogging is almost always recommended
  const typicalAddOns = ADD_ONS.find(a => a.id === "antimicrobial")!.price * input.numSystems;

  // Metal duct surcharge if applicable
  const metalSurcharge = input.ductType === "hard_pipe" ? SURCHARGES.find(s => s.id === "metal_duct")!.price : 0;

  // Multi-system multiplier for base pricing
  const systemMultiplier = input.numSystems;

  const priceLow = (baseLow * systemMultiplier) + returnLow + metalSurcharge;
  const priceHigh = (baseHigh * systemMultiplier) + returnHigh + typicalAddOns + metalSurcharge;

  const assumptions: string[] = [
    `Estimated ${ventsLow}-${ventsHigh} supply vents based on ${input.squareFootage.toLocaleString()} sq ft (1 vent per 150-200 sq ft)`,
    `${input.numSystems} HVAC system${input.numSystems > 1 ? "s" : ""}`,
  ];

  if (input.ductType === "hard_pipe") {
    assumptions.push("Metal ductwork surcharge included ($100)");
  } else if (input.ductType === "flex") {
    assumptions.push("Standard flex ductwork assumed");
  } else {
    assumptions.push("Duct type unknown — price may vary if metal ductwork is present");
  }

  assumptions.push(
    "Low estimate: base cleaning + 1 standard return",
    "High estimate: includes antimicrobial fogging + additional returns",
    "Final pricing confirmed after on-site inspection"
  );

  return {
    mode: "remote",
    estimatedVents: { low: ventsLow, high: ventsHigh },
    priceRange: { low: priceLow, high: priceHigh },
    breakdown: {
      baseLow,
      baseHigh,
      typicalAddOns,
      metalSurcharge,
    },
    assumptions,
  };
}
