// ============================================================
// Rich Equipment Descriptions for Good/Better/Best Tiers
// Used in pricing cards, estimate views, and PDF generation
// ============================================================

import type { PricebookItem } from "./pricing";

export interface EquipmentDescription {
  headline: string;
  features: string[];
  comfortBenefits: string;
  energySavings: string;
  refrigerantNote: string;
  sellingPoints: string[];
}

function deriveStaging(item: PricebookItem): string {
  // Derive staging from tier description
  const tier = (item.tier || item.tierClass || "").toUpperCase();
  if (tier.includes("INVERTER") || tier.includes("MODULATING") || tier.includes("VARIABLE SPEED") || tier.includes("Z-SERIES") || tier.includes("X-SERIES")) {
    return "Variable-Speed Inverter";
  }
  if (tier.includes("2 STAGE") || tier.includes("TWO STAGE") || tier.includes("COMMUNICATING") || tier.includes("Y-SERIES")) {
    return "Two-Stage";
  }
  return "Single-Stage";
}

function getStagingBenefits(staging: string): string {
  const s = staging.toLowerCase();
  if (s.includes("variable") || s.includes("inverter")) {
    return "Variable-speed technology continuously adjusts output to match your home's exact cooling needs, delivering whisper-quiet operation, superior humidity control, and the most consistent temperatures room-to-room. You'll barely notice it running.";
  }
  if (s.includes("two") || s.includes("2-stage") || s.includes("2 stage")) {
    return "Two-stage operation runs at a lower, quieter speed most of the time and ramps up only on the hottest days. This means better humidity control, more even temperatures, and lower energy bills compared to single-stage systems.";
  }
  return "Single-stage operation provides reliable, straightforward cooling. The system runs at full capacity when called for and shuts off when the thermostat is satisfied — proven technology that gets the job done.";
}

function getRefrigerantNote(item: PricebookItem): string {
  const ref = (item.refrigerant || "").toUpperCase();
  const cat = (item.category || item.originalCategory || "").toLowerCase();
  if (ref.includes("454B") || cat.includes("454b") || ref.includes("R-454")) {
    return "Uses R-454B refrigerant — the next-generation, low-GWP (global warming potential) A2L refrigerant that meets upcoming EPA regulations. This system is future-proof and won't face refrigerant phase-out issues.";
  }
  if (ref.includes("R-32") || ref.includes("32")) {
    return "Uses R-32 refrigerant — a low-GWP A2L refrigerant with excellent efficiency characteristics and a minimal environmental footprint.";
  }
  return "Uses R-454B refrigerant — the next-generation A2L refrigerant. Future-proof and EPA compliant.";
}

function getEnergySavings(seer2: number | null, tonnage: number): string {
  if (!seer2) return "Meets current minimum efficiency standards. Reliable cooling at a competitive price point.";
  const baselineSeer = 14;
  if (seer2 <= baselineSeer) {
    return "Meets current minimum efficiency standards. Reliable cooling at a competitive price point.";
  }
  const savingsPercent = Math.round(((seer2 - baselineSeer) / baselineSeer) * 100);
  const annualCoolCost = Math.round(1200 * (tonnage / 3));
  const annualSavings = Math.round(annualCoolCost * (savingsPercent / 100));
  return `At ${seer2} SEER2, this system is approximately ${savingsPercent}% more efficient than a baseline 14 SEER2 unit. In Arizona's climate, that could save roughly $${annualSavings}/year on cooling costs for a ${tonnage}-ton system.`;
}

function getTierSellingPoints(tierClass: string, item: PricebookItem, staging: string): string[] {
  const points: string[] = [];
  const s = staging.toLowerCase();

  if (tierClass === "entry") {
    points.push("Best value — quality equipment at the most competitive price");
    points.push("Reliable brand-name components backed by manufacturer warranty");
    points.push("Meets or exceeds current efficiency standards");
    if (item.is25cEligible) points.push("Qualifies for federal 25C energy efficiency tax credit");
  } else if (tierClass === "mid") {
    points.push("Best balance of performance, efficiency, and value");
    if (s.includes("two") || s.includes("2-stage")) {
      points.push("Two-stage operation for quieter, more comfortable cooling");
    }
    points.push("Higher SEER2 rating means lower monthly energy bills");
    points.push("Enhanced humidity control for Arizona monsoon season");
    if (item.is25cEligible) points.push("Qualifies for up to $2,000 federal 25C tax credit");
  } else {
    points.push("Top-of-the-line efficiency and comfort technology");
    if (s.includes("variable") || s.includes("inverter")) {
      points.push("Variable-speed inverter technology — the quietest, most efficient option available");
      points.push("Precise temperature control within 0.5°F of setpoint");
    }
    points.push("Maximum energy savings — lowest possible utility bills");
    points.push("Premium components designed for extended lifespan");
    if (item.is25cEligible) points.push("Qualifies for up to $2,000 federal 25C tax credit — offsets the premium cost");
  }

  return points;
}

export function getEquipmentDescription(item: PricebookItem, tierClass: string): EquipmentDescription {
  const staging = deriveStaging(item);
  const seer2 = item.seer2;
  const tonnage = item.tonnage;

  let headline = "";
  if (tierClass === "entry") {
    headline = `${tonnage}-Ton ${staging} System — Reliable & Affordable`;
  } else if (tierClass === "mid") {
    headline = `${tonnage}-Ton ${staging} System — Enhanced Comfort & Efficiency`;
  } else {
    headline = `${tonnage}-Ton ${staging} System — Premium Performance`;
  }

  const features: string[] = [];
  if (seer2) features.push(`${seer2} SEER2 efficiency rating`);
  if (item.eer2) features.push(`${item.eer2} EER2`);
  if (item.hspf2) features.push(`${item.hspf2} HSPF2 (heating)`);
  features.push(`${staging} operation`);
  // Refrigerant
  const ref = item.refrigerant || "R-454B";
  features.push(`${ref} refrigerant (A2L — next-gen)`);
  // Models
  const cond = item.condenser || item.condenserModel;
  if (cond) features.push(`Condenser: ${cond}`);
  const ah = item.airHandler;
  if (ah) features.push(`Air Handler: ${ah}`);
  if (item.evapCoil) features.push(`Evap Coil: ${item.evapCoil}`);
  const furn = item.furnace || item.furnaceModel;
  if (furn) features.push(`Furnace: ${furn}`);
  if (item.modelNumber) features.push(`Model: ${item.modelNumber}`);

  return {
    headline,
    features,
    comfortBenefits: getStagingBenefits(staging),
    energySavings: getEnergySavings(seer2, tonnage),
    refrigerantNote: getRefrigerantNote(item),
    sellingPoints: getTierSellingPoints(tierClass, item, staging),
  };
}
