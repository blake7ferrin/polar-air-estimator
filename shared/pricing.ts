// ============================================================
// Polar Air HVAC Pricing Engine - Shared Types & Constants
// A2L Refrigerants Only (R-454B / R-32) — No R-410A
// ============================================================

export const COMPANY_INFO = {
  name: "Polar Air",
  roc: "359982",
  phone: "(480) 788-1624",
  logoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-dark_c4997d22.png",
};

export const BRAND_COLORS = {
  darkBlue: "#2B5797",
  mediumBlue: "#4472C4",
  lightBlue: "#E8EFF7",
};

// ============================================================
// Pricing Constants (from polar_air_install_pricebook.json)
// ============================================================

/** Tax rate on equipment and materials (9%) */
export const TAX_RATE = 0.09;

/** Margin divisor: customer_price = total_cost / 0.60 (40% gross margin) */
export const MARGIN_DIVISOR = 0.60;

/** 2-man crew rate (fully loaded): $185/hr */
export const CREW_RATE_PER_HOUR = 185;

/** Standard material package cost (splits) */
export const STANDARD_MATERIALS_COST = 202;

/** Mini split material package cost */
export const MINI_SPLIT_MATERIALS_COST = 265;

// ============================================================
// Install Types — exact labor hours and costs per pricebook
// ============================================================
export const INSTALL_TYPES = [
  {
    id: "install_split_heat_pump",
    label: "Split Heat Pump Installation",
    systemTypes: ["Heat Pump Split"],
    laborHours: 8,
    laborCost: 1480,      // 8 hrs × $185
    materialsCost: 202,
    description: "Full split heat pump system replacement (condenser + air handler)",
  },
  {
    id: "install_split_gas",
    label: "Split Gas System Installation (AC + Furnace)",
    systemTypes: ["Gas Split"],
    laborHours: 10,
    laborCost: 1850,      // 10 hrs × $185
    materialsCost: 202,
    description: "Full split gas system replacement (condenser + coil + furnace)",
  },
  {
    id: "install_package_unit",
    label: "Package Unit Installation",
    systemTypes: ["Package Unit"],
    laborHours: 4,
    laborCost: 740,       // 4 hrs × $185
    materialsCost: 202,
    description: "Package unit replacement (rooftop or ground-level)",
  },
  {
    id: "install_mini_split",
    label: "Mini Split Installation",
    systemTypes: ["Mini Split"],
    laborHours: 4,
    laborCost: 740,       // 4 hrs × $185
    materialsCost: 265,
    description: "Mini split installation (single zone, includes 50' line set)",
  },
] as const;

export type InstallTypeId = typeof INSTALL_TYPES[number]["id"];

// ============================================================
// Add-On Items (from polar_air_install_pricebook.json)
// Customer prices are already calculated at 40% gross margin
// ============================================================
export interface AddOnItem {
  id: string;
  name: string;
  description: string;
  customerPrice: number;
  laborCost: number;
  materialsCost: number;
  totalCost: number;
  tags: string[];
  /** Tags that trigger AI auto-suggestion from site photo analysis */
  aiTriggerKeywords?: string[];
}

export const ADD_ONS: AddOnItem[] = [
  { id: "addon_plenum_box", name: "New Plenum Box", description: "Supply or return plenum box fabricated and installed", customerPrice: 455, laborCost: 187.5, materialsCost: 85, totalCost: 272.5, tags: ["ductwork", "plenum", "sheet_metal"], aiTriggerKeywords: ["plenum", "supply box", "return box", "sheet metal"] },
  { id: "addon_flex_duct_run", name: "Flex Duct Run (per run, up to 10 ft)", description: "New flex duct run, up to 10 ft per run", customerPrice: 265, laborCost: 125, materialsCost: 35, totalCost: 160, tags: ["ductwork", "flex_duct", "duct_run"], aiTriggerKeywords: ["flex duct", "duct run", "jump duct"] },
  { id: "addon_jumper_duct", name: "Jumper Duct", description: "Pressure-balance jumper duct between rooms", customerPrice: 395, laborCost: 187.5, materialsCost: 48, totalCost: 235.5, tags: ["ductwork", "jumper_duct", "pressure_balance"], aiTriggerKeywords: ["jumper duct", "pressure balance", "door undercut"] },
  { id: "addon_motorized_damper", name: "Motorized Zone Damper", description: "Motorized zone damper for zoning systems", customerPrice: 320, laborCost: 125, materialsCost: 68, totalCost: 193, tags: ["ductwork", "damper", "zoning", "motorized"], aiTriggerKeywords: ["zone", "damper", "zoning"] },
  { id: "addon_manual_damper", name: "Manual Balancing Damper", description: "Manual balancing damper for airflow adjustment", customerPrice: 145, laborCost: 62.5, materialsCost: 25, totalCost: 87.5, tags: ["ductwork", "damper", "balancing", "manual"], aiTriggerKeywords: ["balance", "damper", "airflow"] },
  { id: "addon_curb_adapter", name: "Rooftop Curb Adapter / Elbow", description: "Curb adapter or elbow for rooftop package unit", customerPrice: 730, laborCost: 277.5, materialsCost: 160, totalCost: 437.5, tags: ["rooftop", "curb_adapter", "package_unit", "sheet_metal"], aiTriggerKeywords: ["curb", "rooftop", "package unit", "curb adapter"] },
  { id: "addon_high_voltage_run", name: "High Voltage Run (New Circuit, up to 50 ft)", description: "New high voltage circuit run, up to 50 ft", customerPrice: 720, laborCost: 312.5, materialsCost: 120, totalCost: 432.5, tags: ["electrical", "high_voltage", "circuit", "panel"], aiTriggerKeywords: ["electrical", "circuit", "panel", "breaker", "high voltage"] },
  { id: "addon_low_voltage_run", name: "Low Voltage Run / New Thermostat Wire (up to 50 ft)", description: "New thermostat wire or low voltage run, up to 50 ft", customerPrice: 240, laborCost: 125, materialsCost: 20, totalCost: 145, tags: ["electrical", "low_voltage", "thermostat_wire", "controls"], aiTriggerKeywords: ["thermostat wire", "low voltage", "control wire"] },
  { id: "addon_line_set_run", name: "New Line Set Run (up to 25 ft)", description: "New refrigerant line set run, up to 25 ft", customerPrice: 450, laborCost: 187.5, materialsCost: 83, totalCost: 270.5, tags: ["refrigeration", "line_set", "copper", "mini_split", "split"], aiTriggerKeywords: ["line set", "copper line", "refrigerant line"] },
  { id: "addon_concrete_pad", name: "Concrete Equipment Pad (Poured, 36\"x36\"x4\")", description: "Poured concrete pad for ground-level condenser", customerPrice: 375, laborCost: 187.5, materialsCost: 38, totalCost: 225.5, tags: ["pad", "concrete", "ground_level", "condenser"], aiTriggerKeywords: ["concrete pad", "equipment pad", "condenser pad"] },
  { id: "addon_composite_pad", name: "Composite Equipment Pad (Pre-Made, 36\"x36\")", description: "Pre-made composite pad for condenser", customerPrice: 125, laborCost: 0, materialsCost: 75, totalCost: 75, tags: ["pad", "composite", "ground_level", "condenser", "upgrade"], aiTriggerKeywords: ["composite pad", "plastic pad"] },
  { id: "addon_roof_jack", name: "Roof Jack / Pipe Penetration", description: "Roof jack or pipe penetration for line set", customerPrice: 315, laborCost: 187.5, materialsCost: 0, totalCost: 187.5, tags: ["rooftop", "roof_jack", "penetration", "line_set"], aiTriggerKeywords: ["roof jack", "pipe penetration", "roof penetration"] },
  { id: "addon_rooftop_stand", name: "Rooftop Equipment Stand", description: "Rooftop stand for condenser or package unit", customerPrice: 430, laborCost: 187.5, materialsCost: 70, totalCost: 257.5, tags: ["rooftop", "stand", "package_unit", "condenser"], aiTriggerKeywords: ["rooftop stand", "equipment stand", "roof mount"] },
  { id: "addon_attic_platform", name: "Attic Platform / Air Handler Platform", description: "Code-required attic platform for air handler", customerPrice: 755, laborCost: 375, materialsCost: 78, totalCost: 453, tags: ["attic", "platform", "air_handler", "code_required"], aiTriggerKeywords: ["attic platform", "air handler platform", "attic stand"] },
  { id: "addon_tight_attic_surcharge", name: "Tight Attic Surcharge (Labor)", description: "Additional labor for tight or difficult attic access", customerPrice: 615, laborCost: 370, materialsCost: 0, totalCost: 370, tags: ["surcharge", "attic", "labor", "difficulty"], aiTriggerKeywords: ["tight attic", "difficult attic", "low clearance", "attic access"] },
  { id: "addon_weekend_surcharge", name: "Weekend / After-Hours Surcharge", description: "Weekend or after-hours scheduling surcharge", customerPrice: 615, laborCost: 370, materialsCost: 0, totalCost: 370, tags: ["surcharge", "weekend", "after_hours", "scheduling"], aiTriggerKeywords: ["weekend", "after hours", "emergency"] },
  { id: "addon_crane_service", name: "Crane Service (Standard Residential)", description: "Standard crane rental for rooftop equipment placement", customerPrice: 150, laborCost: 0, materialsCost: 90, totalCost: 90, tags: ["crane", "rooftop", "package_unit", "subcontract"], aiTriggerKeywords: ["crane", "rooftop", "lift"] },
  { id: "addon_crane_difficult", name: "Crane Service (Commercial / Difficult Access)", description: "Commercial crane or difficult-access crane service", customerPrice: 350, laborCost: 0, materialsCost: 210, totalCost: 210, tags: ["crane", "difficult_access", "upcharge", "surcharge"], aiTriggerKeywords: ["commercial crane", "difficult access crane"] },
  { id: "addon_permit_fee", name: "Permit Fee (Phoenix, AZ — HVAC Replacement)", description: "City of Phoenix HVAC replacement permit fee", customerPrice: 755, laborCost: 0, materialsCost: 453, totalCost: 453, tags: ["permit", "city_of_phoenix", "code_compliance", "admin"], aiTriggerKeywords: ["permit", "code compliance"] },
  { id: "addon_line_set_cover", name: "Line Set Cover / Raceway (per 10 ft section)", description: "Decorative line set cover or raceway, per 10 ft section", customerPrice: 165, laborCost: 62.5, materialsCost: 36, totalCost: 98.5, tags: ["cosmetic", "line_set_cover", "raceway", "exterior"], aiTriggerKeywords: ["line set cover", "raceway", "cosmetic"] },
  { id: "addon_drain_pan", name: "Secondary Drain Pan", description: "Code-required secondary drain pan for attic air handlers", customerPrice: 250, laborCost: 125, materialsCost: 25, totalCost: 150, tags: ["drain", "pan", "attic", "code_required"], aiTriggerKeywords: ["drain pan", "secondary pan", "overflow pan"] },
  { id: "addon_float_switch", name: "Condensate Safety Float Switch", description: "Safety float switch to prevent condensate overflow", customerPrice: 150, laborCost: 62.5, materialsCost: 27, totalCost: 89.5, tags: ["safety", "float_switch", "condensate", "controls"], aiTriggerKeywords: ["float switch", "condensate safety", "overflow switch"] },
  { id: "addon_condensate_pump", name: "Condensate Pump", description: "Condensate pump for drain line where gravity drain is not possible", customerPrice: 265, laborCost: 125, materialsCost: 34, totalCost: 159, tags: ["condensate", "pump", "drain", "air_handler"], aiTriggerKeywords: ["condensate pump", "drain pump"] },
  { id: "addon_line_set_insulation", name: "Line Set Insulation (per 10 ft)", description: "Armaflex or equivalent insulation for line set, per 10 ft", customerPrice: 130, laborCost: 62.5, materialsCost: 15, totalCost: 77.5, tags: ["refrigeration", "insulation", "line_set", "armaflex"], aiTriggerKeywords: ["insulation", "line set insulation", "armaflex"] },
  { id: "addon_surge_protector", name: "HVAC Surge Protector", description: "Surge protector for HVAC equipment", customerPrice: 245, laborCost: 62.5, materialsCost: 84, totalCost: 146.5, tags: ["electrical", "surge_protector", "protection", "lightning"], aiTriggerKeywords: ["surge protector", "lightning protection", "surge"] },
  { id: "addon_disconnect_upgrade", name: "Disconnect Upgrade (100A Fused)", description: "Upgrade to 100A fused disconnect", customerPrice: 240, laborCost: 125, materialsCost: 19, totalCost: 144, tags: ["electrical", "disconnect", "upgrade", "fused"], aiTriggerKeywords: ["disconnect", "fused disconnect", "electrical upgrade"] },
];

// ============================================================
// Financing
// ============================================================
export const FINANCING_LOW_APR = 0.07;
export const FINANCING_HIGH_APR = 0.15;
export const FINANCING_LOW_TERM_MONTHS = 60;
export const FINANCING_HIGH_TERM_MONTHS = 144;

// ============================================================
// System types (A2L only)
// ============================================================
export const SYSTEM_TYPES = [
  { value: "Heat Pump Split", label: "Heat Pump Split" },
  { value: "Gas Split", label: "Gas Split (80%)" },
  { value: "Package Unit", label: "Package Unit" },
  { value: "Mini Split", label: "Mini Split" },
];

export const TONNAGE_OPTIONS = [1.5, 2, 2.5, 3, 3.5, 4, 5];

// ============================================================
// Equipment item from pricebook
// ============================================================
export interface PricebookItem {
  source?: string;
  brand?: string;
  category: string;
  originalCategory?: string;
  tier: string;
  tierClass: "entry" | "mid" | "premium";
  systemType: string;
  refrigerant?: string;
  tonnage: number;
  condenser: string | null;
  airHandler: string | null;
  evapCoil: string | null;
  furnace: string | null;
  modelNumber?: string | null;
  seer2: number | null;
  eer2: number | null;
  hspf2: number | null;
  condenserPrice: number;
  indoorOrCoilPrice: number;
  furnacePrice: number;
  equipmentCost: number;
  mocp: string | null;
  stat: string | null;
  is25cEligible: boolean;
  // Legacy fields for backward compat
  tierDescription?: string;
  condenserModel?: string | null;
  furnaceModel?: string | null;
  coilCost?: number;
  thermostat?: string | null;
  staging?: string;
}

// ============================================================
// Pricing calculation result
// ============================================================
export interface PricingResult {
  equipmentCost: number;
  equipmentTax: number;
  laborCost: number;
  materialsCost: number;
  materialsTax: number;
  addOnsCost: number;
  totalCost: number;
  customerPrice: number;
  monthlyPayment: number;
  breakdown: {
    installTypeLabel: string;
    laborHours: number;
    addOns: Array<{ id: string; name: string; customerPrice: number; qty: number }>;
  };
}

// ============================================================
// Estimate option (Good/Better/Best)
// ============================================================
export interface EstimateOption {
  tierClass: "entry" | "mid" | "premium";
  label: string;
  equipment: PricebookItem;
  pricing: PricingResult;
  is25cEligible: boolean;
}

// ============================================================
// Financing helpers
// ============================================================
export function calculateMonthlyPayment(principal: number, apr: number = 0.099, termMonths: number = 144): number {
  const monthlyRate = apr / 12;
  const n = termMonths;
  if (monthlyRate === 0) return principal / n;
  const payment = principal * (monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1);
  return Math.round(payment * 100) / 100;
}

export function calculatePaymentRange(principal: number): { low: number; high: number } {
  const low = calculateMonthlyPayment(principal, FINANCING_LOW_APR, FINANCING_HIGH_TERM_MONTHS);
  const high = calculateMonthlyPayment(principal, FINANCING_HIGH_APR, FINANCING_LOW_TERM_MONTHS);
  return { low: Math.round(low), high: Math.round(high) };
}

// ============================================================
// Core Pricing Formula (exact per pricebook)
//
// 1. Equipment cost = condenser + indoor/coil + furnace (from catalog)
// 2. Equipment tax = equipment_cost × 9%
// 3. Labor cost = hours × $185/hr (per install type)
// 4. Materials cost = $202 (standard) or $265 (mini split)
// 5. Materials tax = materials_cost × 9%
// 6. Add-ons = sum of selected add-on customer prices (already at margin)
// 7. Total cost = equipment + equipment_tax + labor + materials + materials_tax
// 8. Customer price = total_cost / 0.60
// 9. Add add-on customer prices on top (they are already at margin)
// ============================================================
export function calculatePricing(
  equipment: PricebookItem,
  installTypeId: string,
  selectedAddOnIds: Array<{ id: string; qty?: number }>,
): PricingResult {
  // Find install type
  const installType = INSTALL_TYPES.find(it => it.id === installTypeId)
    ?? INSTALL_TYPES[0];

  // 1. Equipment cost (wholesale)
  const equipmentCost = equipment.equipmentCost;

  // 2. Equipment tax (9%)
  const equipmentTax = Math.round(equipmentCost * TAX_RATE * 100) / 100;

  // 3. Labor cost (from install type)
  const laborCost = installType.laborCost;

  // 4. Materials cost (from install type)
  const materialsCost = installType.materialsCost;

  // 5. Materials tax (9%)
  const materialsTax = Math.round(materialsCost * TAX_RATE * 100) / 100;

  // 6. Base total cost (before add-ons)
  const baseTotalCost = equipmentCost + equipmentTax + laborCost + materialsCost + materialsTax;

  // 7. Base customer price = base_total / 0.60
  const baseCustomerPrice = Math.round(baseTotalCost / MARGIN_DIVISOR);

  // 8. Add-ons (already at customer price / margin)
  const addOnDetails: Array<{ id: string; name: string; customerPrice: number; qty: number }> = [];
  let addOnsCost = 0;
  for (const sel of selectedAddOnIds) {
    const addOn = ADD_ONS.find(a => a.id === sel.id);
    if (addOn) {
      const qty = sel.qty ?? 1;
      addOnsCost += addOn.customerPrice * qty;
      addOnDetails.push({ id: addOn.id, name: addOn.name, customerPrice: addOn.customerPrice, qty });
    }
  }

  // 9. Final customer price
  const customerPrice = baseCustomerPrice + addOnsCost;

  // Monthly payment
  const monthlyPayment = calculateMonthlyPayment(customerPrice);

  return {
    equipmentCost: Math.round(equipmentCost),
    equipmentTax: Math.round(equipmentTax),
    laborCost,
    materialsCost,
    materialsTax: Math.round(materialsTax),
    addOnsCost: Math.round(addOnsCost),
    totalCost: Math.round(baseTotalCost),
    customerPrice,
    monthlyPayment,
    breakdown: {
      installTypeLabel: installType.label,
      laborHours: installType.laborHours,
      addOns: addOnDetails,
    },
  };
}

// ============================================================
// Auto-select install type based on system type
// ============================================================
export function getDefaultInstallType(systemType: string): string {
  if (systemType === "Gas Split") return "install_split_gas";
  if (systemType === "Package Unit") return "install_package_unit";
  if (systemType === "Mini Split") return "install_mini_split";
  return "install_split_heat_pump"; // Heat Pump Split default
}

// ============================================================
// Legacy compatibility shim (for old code using SURCHARGES/LABOR_RATES)
// ============================================================
export const SURCHARGES: Record<string, { label: string; cost: number }> = {};
export const LABOR_RATES: Record<string, number> = {};
export const ADDITIONAL_LABOR_RATE = 185;

// ============================================================
// Duct Cleaning Pricing Engine
// ============================================================

export interface DuctCleaningPropertyDetails {
  squareFootage: number;
  numSystems: number; // 1, 2, or 3
  numStories: number;
  numBedrooms: number;
  postMoldRemediation: boolean;
  pets: boolean;
  recentRenovation: boolean;
  smokerHousehold: boolean;
  neverBeenCleaned: boolean;
}

export interface DuctCleaningTier {
  tier: "good" | "better" | "best";
  label: string;
  price: number;
  basePrice: number;
  modifiers: Array<{ label: string; amount: number }>;
  includes: string[];
  recommended: boolean;
  recommendReason?: string;
}

export interface DuctCleaningPricingResult {
  tiers: DuctCleaningTier[];
  showDisclaimer: boolean;
  disclaimerText: string;
}

// Base prices per system count
const DUCT_CLEANING_BASE_PRICES: Record<number, { good: number; better: number; best: number }> = {
  1: { good: 475, better: 700, best: 950 },
  2: { good: 950, better: 1400, best: 1900 },
  3: { good: 1400, better: 2050, best: 2800 },
};

// Tier descriptions
const DUCT_CLEANING_GOOD_INCLUDES = [
  "Standard duct cleaning for all systems",
  "All supply and return vents cleaned",
  "Basic sanitization",
  "Filter replacement",
];

const DUCT_CLEANING_BETTER_INCLUDES = [
  ...DUCT_CLEANING_GOOD_INCLUDES,
  "Deep cleaning with high-powered vacuum & agitation",
  "Full sanitization treatment",
  "Dryer vent cleaning",
  "Before and after photos provided",
];

const DUCT_CLEANING_BEST_INCLUDES = [
  ...DUCT_CLEANING_BETTER_INCLUDES,
  "EPA-registered antimicrobial treatment for mold prevention",
  "UV light sanitization pass",
  "Vent cover removal, cleaning, and reinstallation",
  "Full system inspection and airflow check",
  "1-year mold-free guarantee on ductwork",
  "Detailed written report with photos",
];

export function calculateDuctCleaningPricing(
  property: DuctCleaningPropertyDetails,
  onsiteInspection: boolean,
  hasPhotos: boolean,
): DuctCleaningPricingResult {
  const systemCount = Math.min(Math.max(property.numSystems, 1), 3);
  const basePrices = DUCT_CLEANING_BASE_PRICES[systemCount] ?? DUCT_CLEANING_BASE_PRICES[1];

  // Calculate modifiers
  const modifiers: Array<{ label: string; amount: number }> = [];

  if (property.postMoldRemediation) {
    const amount = 150 * systemCount;
    modifiers.push({ label: `Post-mold remediation (+$150/system × ${systemCount})`, amount });
  }

  if (property.numStories >= 3) {
    modifiers.push({ label: "3+ stories", amount: 100 });
  }

  const largeSqFtSurcharge =
    (systemCount === 1 && property.squareFootage > 4000) ||
    (systemCount === 2 && property.squareFootage > 5000);
  if (largeSqFtSurcharge) {
    modifiers.push({ label: "Large square footage surcharge", amount: 150 });
  }

  if (property.neverBeenCleaned) {
    modifiers.push({ label: "Never been cleaned", amount: 100 });
  }

  const totalModifiers = modifiers.reduce((sum, m) => sum + m.amount, 0);

  // Auto-recommend logic
  let recommendTier: string | null = null;
  let recommendReason: string | undefined;

  if (property.postMoldRemediation) {
    recommendTier = "better";
    recommendReason = "Recommended for post-mold remediation — consider Best for maximum protection";
  } else if (property.neverBeenCleaned && property.pets) {
    recommendTier = "better";
    recommendReason = "Recommended for first-time cleaning with pets in the home";
  }

  // Build tiers
  const tiers: DuctCleaningTier[] = [
    {
      tier: "good",
      label: "Basic Clean",
      basePrice: basePrices.good,
      price: basePrices.good + totalModifiers,
      modifiers,
      includes: DUCT_CLEANING_GOOD_INCLUDES,
      recommended: recommendTier === "good",
      recommendReason: recommendTier === "good" ? recommendReason : undefined,
    },
    {
      tier: "better",
      label: "Deep Clean",
      basePrice: basePrices.better,
      price: basePrices.better + totalModifiers,
      modifiers,
      includes: DUCT_CLEANING_BETTER_INCLUDES,
      recommended: recommendTier === "better",
      recommendReason: recommendTier === "better" ? recommendReason : undefined,
    },
    {
      tier: "best",
      label: "Premium Restoration",
      basePrice: basePrices.best,
      price: basePrices.best + totalModifiers,
      modifiers,
      includes: DUCT_CLEANING_BEST_INCLUDES,
      recommended: recommendTier === "best",
      recommendReason: recommendTier === "best" ? recommendReason : undefined,
    },
  ];

  // Disclaimer logic
  const showDisclaimer = !onsiteInspection && !hasPhotos;
  const disclaimerText = "*Final pricing is subject to on-site inspection to verify vent count and system layout.";

  return { tiers, showDisclaimer, disclaimerText };
}

export { DUCT_CLEANING_GOOD_INCLUDES, DUCT_CLEANING_BETTER_INCLUDES, DUCT_CLEANING_BEST_INCLUDES };
