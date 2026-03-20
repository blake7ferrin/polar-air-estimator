// ============================================================
// Polar Air HVAC Pricing Engine - Shared Types & Constants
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

// Tax rate on equipment/materials
export const TAX_RATE = 0.09;

// Margin divisor (divide total cost by this to get customer price)
export const MARGIN_DIVISOR = 0.60;

// Additional labor rate per hour
export const ADDITIONAL_LABOR_RATE = 125;

// Financing payment range terms
export const FINANCING_LOW_APR = 0.07;
export const FINANCING_HIGH_APR = 0.15;
export const FINANCING_LOW_TERM_MONTHS = 60; // 5 years
export const FINANCING_HIGH_TERM_MONTHS = 144; // 12 years

// Piece rate labor costs
export const LABOR_RATES: Record<string, number> = {
  "full_split_install": 1650,
  "full_package_install": 1300,
  "mini_split_install": 1000,
  "additional_mini_split_head": 550,
  "changeout_split": 1400,
  "changeout_package": 1000,
  "condenser_only": 800,
  "furnace_coil_only": 950,
};

// Surcharges / Add-ons
export const SURCHARGES: Record<string, { label: string; cost: number }> = {
  "high_voltage_under_50": { label: "High Voltage Run (Under 50')", cost: 500 },
  "high_voltage_over_50": { label: "High Voltage Run (Over 50')", cost: 600 },
  "new_plenum_with_install": { label: "New Plenum Box (with install)", cost: 150 },
  "new_plenum_without_install": { label: "New Plenum Box (without install)", cost: 300 },
  "flex_run": { label: "New Flex Run / Jump Ducts", cost: 250 },
  "tight_attic": { label: "Tight Attic Surcharge", cost: 250 },
  "build_in_attic": { label: "Build in Attic (additional)", cost: 300 },
  "weekend_saturday": { label: "Weekend Install - Saturday", cost: 300 },
  "weekend_sunday": { label: "Weekend Install - Sunday", cost: 600 },
};

// Install types with their corresponding labor rate keys
export const INSTALL_TYPES = [
  { value: "full_split_install", label: "Full Split Install (w/ materials)" },
  { value: "full_package_install", label: "Full Package Unit Install (w/ materials)" },
  { value: "mini_split_install", label: "Mini Split (w/ 50' line set)" },
  { value: "changeout_split", label: "Change-Out Split (labor only)" },
  { value: "changeout_package", label: "Change-Out Package (labor only)" },
  { value: "condenser_only", label: "Condenser Only" },
  { value: "furnace_coil_only", label: "Furnace / Coil Only" },
];

// System types
export const SYSTEM_TYPES = [
  { value: "Gas Split", label: "Gas Split (80%)" },
  { value: "Heat Pump Split", label: "Heat Pump Split" },
  { value: "Package Unit", label: "Package Unit" },
  { value: "Mobile Home", label: "Mobile Home" },
  { value: "Mini Split", label: "Mini Split" },
];

// Tonnage options
export const TONNAGE_OPTIONS = [1.5, 2, 2.5, 3, 3.5, 4, 5];

// Equipment item from pricebook
export interface PricebookItem {
  category: string;
  tierDescription: string;
  tierClass: "entry" | "mid" | "premium";
  systemType: string;
  tonnage: number;
  condenserModel: string | null;
  airHandler: string | null;
  evapCoil: string | null;
  furnaceModel: string | null;
  seer2: number;
  eer2: number | null;
  hspf2: number | null;
  condenserCost: number;
  coilCost: number;
  furnaceCost: number;
  equipmentCost: number;
  mocp: string | null;
  thermostat: string | null;
  is25cEligible: boolean;
  staging: string;
}

// Pricing calculation result
export interface PricingResult {
  equipmentCost: number;
  taxAmount: number;
  laborCost: number;
  surcharges: number;
  additionalLabor: number;
  totalCost: number;
  customerPrice: number;
  monthlyPayment: number;
}

// Estimate option (Good/Better/Best)
export interface EstimateOption {
  tierClass: string;
  label: string;
  equipment: PricebookItem;
  pricing: PricingResult;
  is25cEligible: boolean;
}

// Calculate monthly payment for a given APR and term
export function calculateMonthlyPayment(principal: number, apr: number = 0.099, termMonths: number = 144): number {
  const monthlyRate = apr / 12;
  const n = termMonths;
  if (monthlyRate === 0) return principal / n;
  const payment = principal * (monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1);
  return Math.round(payment * 100) / 100;
}

// Calculate a low-high monthly payment range for display
export function calculatePaymentRange(principal: number): { low: number; high: number } {
  // Low = best case: low APR, long term
  const low = calculateMonthlyPayment(principal, FINANCING_LOW_APR, FINANCING_HIGH_TERM_MONTHS);
  // High = worst case: high APR, short term
  const high = calculateMonthlyPayment(principal, FINANCING_HIGH_APR, FINANCING_LOW_TERM_MONTHS);
  return { low: Math.round(low), high: Math.round(high) };
}

// Calculate pricing for a given equipment item and installation details
export function calculatePricing(
  equipment: PricebookItem,
  installType: string,
  selectedSurcharges: string[],
  additionalLaborHours: number,
  flexRunCount: number = 1,
  additionalMiniSplitHeads: number = 0,
): PricingResult {
  // 1. Equipment cost
  const equipmentCost = equipment.equipmentCost;

  // 2. Tax on equipment (9%)
  const taxAmount = Math.round(equipmentCost * TAX_RATE * 100) / 100;

  // 3. Labor from piece rate
  let laborCost = LABOR_RATES[installType] || 0;
  
  // Add additional mini split heads
  if (additionalMiniSplitHeads > 0) {
    laborCost += additionalMiniSplitHeads * LABOR_RATES["additional_mini_split_head"];
  }

  // 4. Surcharges
  let surchargesTotal = 0;
  for (const s of selectedSurcharges) {
    if (s === "flex_run") {
      surchargesTotal += SURCHARGES[s].cost * flexRunCount;
    } else if (SURCHARGES[s]) {
      surchargesTotal += SURCHARGES[s].cost;
    }
  }

  // 5. Additional labor
  const additionalLabor = additionalLaborHours * ADDITIONAL_LABOR_RATE;

  // 6. Total cost
  const totalCost = equipmentCost + taxAmount + laborCost + surchargesTotal + additionalLabor;

  // 7. Customer price = total cost / 0.60
  const customerPrice = Math.round(totalCost / MARGIN_DIVISOR);

  // Monthly payment
  const monthlyPayment = calculateMonthlyPayment(customerPrice);

  return {
    equipmentCost: Math.round(equipmentCost),
    taxAmount: Math.round(taxAmount),
    laborCost,
    surcharges: surchargesTotal,
    additionalLabor,
    totalCost: Math.round(totalCost),
    customerPrice,
    monthlyPayment,
  };
}
