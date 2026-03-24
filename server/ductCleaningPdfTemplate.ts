import type { DuctCleaningTier } from "../shared/pricing";
import {
  PDF_CSS, pdfHeader, pdfDocTitle, pdfPreparedFor, pdfSectionHeader,
  pdfExclusionsBox, pdfAuthBlock, pdfFooter, pdfWrap,
  esc, formatDate, formatCurrency,
} from "./pdfStyles";

interface DuctCleaningEstimateData {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  squareFootage: number | null;
  numSystems: number | null;
  numStories: number | null;
  numBedrooms: number | null;
  postMoldRemediation: boolean | null;
  pets: boolean | null;
  recentRenovation: boolean | null;
  smokerHousehold: boolean | null;
  neverBeenCleaned: boolean | null;
  onsiteInspection: boolean | null;
  hasPhotos: boolean | null;
  goodTier: any;
  betterTier: any;
  bestTier: any;
  selectedTier: string | null;
  customerPrice: number | null;
  referralSource: string | null;
  createdAt: Date;
  shareId?: string;
}

function renderTierCard(tier: DuctCleaningTier | null, tierLabel: string, isSelected: boolean): string {
  if (!tier) return "";

  const badgeClass = tier.tier === "good" ? "badge-good" : tier.tier === "better" ? "badge-better" : "badge-best";

  return `
  <div class="option-card no-break" style="margin-bottom:20px;">
    <div class="option-card-header">
      <div>
        <span class="option-badge ${badgeClass}">${tierLabel}</span>
        ${tier.recommended ? '<span class="badge-rec">RECOMMENDED</span>' : ""}
        ${isSelected ? '<span class="badge-selected">SELECTED</span>' : ""}
        <span style="font-weight:600;color:#2C3E50;margin-left:8px;">${esc(tier.label)}</span>
      </div>
      <div class="option-price">${formatCurrency(tier.price)}</div>
    </div>
    <div class="option-card-body">
      ${tier.modifiers.length > 0 ? `
      <div style="margin-bottom:12px;">
        <div style="font-size:10px;font-weight:700;color:#2C3E50;margin-bottom:6px;">Price Breakdown</div>
        <table class="data-table mb-0" style="font-size:10px;">
          <tr><td style="width:70%;">Base Price</td><td style="text-align:right;">${formatCurrency(tier.basePrice)}</td></tr>
          ${tier.modifiers.map(m => `<tr><td>${esc(m.label)}</td><td style="text-align:right;">+${formatCurrency(m.amount)}</td></tr>`).join("")}
          <tr style="font-weight:700;"><td>Total</td><td style="text-align:right;">${formatCurrency(tier.price)}</td></tr>
        </table>
      </div>` : ""}

      <div style="font-size:11px;font-weight:700;color:#2C3E50;margin-bottom:8px;">Service Includes:</div>
      <ul class="scope-list" style="margin-bottom:0;">
        ${tier.includes.map(item => `<li>${esc(item)}</li>`).join("\n        ")}
      </ul>
    </div>
  </div>`;
}

export function generateDuctCleaningPdfHtml(estimate: DuctCleaningEstimateData): string {
  const dateStr = formatDate(estimate.createdAt);
  const estimateId = estimate.shareId ? `PA-${new Date(estimate.createdAt).getFullYear()}-${estimate.shareId.toUpperCase().slice(0, 4)}` : "PA-DRAFT";

  const goodTier = estimate.goodTier as DuctCleaningTier | null;
  const betterTier = estimate.betterTier as DuctCleaningTier | null;
  const bestTier = estimate.bestTier as DuctCleaningTier | null;

  const showDisclaimer = !estimate.onsiteInspection && !estimate.hasPhotos;

  const conditions: string[] = [];
  if (estimate.postMoldRemediation) conditions.push("Post-mold remediation");
  if (estimate.pets) conditions.push("Pets in home");
  if (estimate.recentRenovation) conditions.push("Recent renovation/construction");
  if (estimate.smokerHousehold) conditions.push("Smoker household");
  if (estimate.neverBeenCleaned) conditions.push("Never been cleaned");

  const exclusions = [
    "Mold remediation or treatment",
    "Dryer vent cleaning (available separately)",
    "Ductwork repair or replacement",
    "Insulation removal or replacement",
  ];

  const body = `
  ${pdfHeader(dateStr)}
  <div class="page-wrap">

    ${pdfDocTitle("Duct Cleaning Estimate", `Estimate #: ${estimateId}`)}

    ${pdfPreparedFor({
      name: estimate.customerName,
      address: estimate.customerAddress,
      phone: estimate.customerPhone,
      email: estimate.customerEmail,
    })}

    ${pdfSectionHeader("PROPERTY DETAILS")}
    <table class="data-table">
      <tr><td>Square Footage</td><td>${(estimate.squareFootage || 0).toLocaleString()} sq ft</td></tr>
      <tr><td>AC Systems</td><td>${estimate.numSystems || 1}</td></tr>
      <tr><td>Stories</td><td>${estimate.numStories || 1}</td></tr>
      <tr><td>Bedrooms</td><td>${estimate.numBedrooms || 3}</td></tr>
      ${conditions.length > 0 ? `<tr><td>Special Conditions</td><td>${conditions.join(", ")}</td></tr>` : ""}
      ${estimate.referralSource ? `<tr><td>Referral Source</td><td>${esc(estimate.referralSource)}</td></tr>` : ""}
    </table>

    ${pdfSectionHeader("SERVICE OPTIONS")}
    ${renderTierCard(goodTier, "GOOD", estimate.selectedTier === "good")}
    ${renderTierCard(betterTier, "BETTER", estimate.selectedTier === "better")}
    ${renderTierCard(bestTier, "BEST", estimate.selectedTier === "best")}

    ${showDisclaimer ? `
    <div class="callout callout-amber no-break">
      <div class="callout-text" style="color:#92400E;">
        <strong>Note:</strong> Final pricing is subject to on-site inspection to verify vent count and system layout.
      </div>
    </div>` : ""}

    ${pdfSectionHeader("EXCLUSIONS \u2013 NOT INCLUDED IN THIS ESTIMATE", true)}
    ${pdfExclusionsBox(exclusions)}

    ${pdfSectionHeader("AUTHORIZATION & ACCEPTANCE")}
    ${pdfAuthBlock(estimate.customerName)}

    ${pdfFooter()}
  </div>`;

  return pdfWrap(PDF_CSS, body);
}
