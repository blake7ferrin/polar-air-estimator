import type { DuctCleaningTier } from "../shared/pricing";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-dark_c4997d22.png";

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

function esc(s: string | null | undefined): string {
  return (s || "\u2014").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderTierSection(tier: DuctCleaningTier | null, tierLabel: string, isSelected: boolean): string {
  if (!tier) return "";

  const colors: Record<string, { badge: string; badgeBg: string; border: string }> = {
    good: { badge: "#059669", badgeBg: "#ecfdf5", border: "#a7f3d0" },
    better: { badge: "#2B5797", badgeBg: "#E8EFF7", border: "#93c5fd" },
    best: { badge: "#d97706", badgeBg: "#fef3c7", border: "#fcd34d" },
  };
  const c = colors[tier.tier] || colors.good;

  return `
    <div style="border:2px solid ${isSelected ? '#2B5797' : c.border};border-radius:8px;padding:16px;margin-bottom:12px;${isSelected ? 'background:#f0f5ff;' : ''}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <span style="display:inline-block;background:${c.badgeBg};color:${c.badge};font-weight:700;font-size:11px;padding:3px 10px;border-radius:20px;text-transform:uppercase;margin-right:8px;">${tierLabel}</span>
          <span style="font-weight:600;color:#374151;font-size:13px;">${esc(tier.label)}</span>
          ${tier.recommended ? '<span style="display:inline-block;background:#2B5797;color:white;font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;margin-left:8px;">RECOMMENDED</span>' : ''}
          ${isSelected ? '<span style="display:inline-block;background:#059669;color:white;font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;margin-left:8px;">SELECTED</span>' : ''}
        </div>
        <div style="text-align:right;">
          <div style="font-size:22px;font-weight:800;color:#2B5797;">$${tier.price.toLocaleString()}</div>
          ${tier.modifiers.length > 0 ? `<div style="font-size:10px;color:#6b7280;">Base: $${tier.basePrice.toLocaleString()}</div>` : ''}
        </div>
      </div>
      ${tier.modifiers.length > 0 ? `
        <div style="background:#f9fafb;border-radius:6px;padding:8px;margin-bottom:10px;">
          <div style="font-size:10px;font-weight:700;color:#374151;margin-bottom:4px;">Price Adjustments:</div>
          ${tier.modifiers.map(m => `
            <div style="display:flex;justify-content:space-between;font-size:10px;color:#6b7280;">
              <span>${esc(m.label)}</span>
              <span style="font-weight:600;">+$${m.amount}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
      <div style="font-size:10px;font-weight:700;color:#374151;margin-bottom:6px;">Includes:</div>
      ${tier.includes.map(item => `
        <div style="display:flex;align-items:flex-start;gap:6px;font-size:10px;color:#4b5563;margin-bottom:3px;">
          <span style="color:#059669;font-weight:700;">&#10003;</span>
          <span>${esc(item)}</span>
        </div>
      `).join('')}
    </div>
  `;
}

export function generateDuctCleaningPdfHtml(estimate: DuctCleaningEstimateData): string {
  const date = new Date(estimate.createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  const goodTier = estimate.goodTier as DuctCleaningTier | null;
  const betterTier = estimate.betterTier as DuctCleaningTier | null;
  const bestTier = estimate.bestTier as DuctCleaningTier | null;

  const showDisclaimer = !estimate.onsiteInspection && !estimate.hasPhotos;

  // Special conditions list
  const conditions: string[] = [];
  if (estimate.postMoldRemediation) conditions.push("Post-mold remediation");
  if (estimate.pets) conditions.push("Pets in home");
  if (estimate.recentRenovation) conditions.push("Recent renovation/construction");
  if (estimate.smokerHousehold) conditions.push("Smoker household");
  if (estimate.neverBeenCleaned) conditions.push("Never been cleaned");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1f2937; font-size: 12px; line-height: 1.5; }
    .page { padding: 20px 30px; }
  </style>
</head>
<body>
  <div class="page">
    <!-- Header -->
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2B5797;padding-bottom:12px;margin-bottom:16px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="${LOGO_URL}" style="height:45px;" />
        <div>
          <div style="font-size:20px;font-weight:800;color:#2B5797;">Polar Air</div>
          <div style="font-size:10px;color:#6b7280;">ROC# 359982 &middot; (480) 788-1624</div>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:16px;font-weight:700;color:#2B5797;">Duct Cleaning Estimate</div>
        <div style="font-size:10px;color:#6b7280;">${date}</div>
      </div>
    </div>

    <!-- Customer & Property Info -->
    <div style="display:flex;gap:16px;margin-bottom:16px;">
      <div style="flex:1;background:#f9fafb;border-radius:8px;padding:12px;">
        <div style="font-size:11px;font-weight:700;color:#2B5797;margin-bottom:6px;">Customer Information</div>
        <div style="font-size:11px;"><strong>${esc(estimate.customerName)}</strong></div>
        <div style="font-size:10px;color:#6b7280;">${esc(estimate.customerAddress)}</div>
        ${estimate.customerPhone ? `<div style="font-size:10px;color:#6b7280;">${esc(estimate.customerPhone)}</div>` : ''}
        ${estimate.customerEmail ? `<div style="font-size:10px;color:#6b7280;">${esc(estimate.customerEmail)}</div>` : ''}
        ${estimate.referralSource ? `<div style="font-size:10px;color:#6b7280;margin-top:4px;">Referral: ${esc(estimate.referralSource)}</div>` : ''}
      </div>
      <div style="flex:1;background:#f9fafb;border-radius:8px;padding:12px;">
        <div style="font-size:11px;font-weight:700;color:#2B5797;margin-bottom:6px;">Property Details</div>
        <div style="font-size:10px;color:#4b5563;">
          <div>${(estimate.squareFootage || 0).toLocaleString()} sq ft &middot; ${estimate.numSystems || 1} AC system${(estimate.numSystems || 1) > 1 ? 's' : ''}</div>
          <div>${estimate.numStories || 1} stor${(estimate.numStories || 1) > 1 ? 'ies' : 'y'} &middot; ${estimate.numBedrooms || 3} bedroom${(estimate.numBedrooms || 3) > 1 ? 's' : ''}</div>
          ${conditions.length > 0 ? `<div style="margin-top:4px;font-weight:600;color:#374151;">Conditions: ${conditions.join(', ')}</div>` : ''}
        </div>
      </div>
    </div>

    <!-- Pricing Options -->
    <div style="margin-bottom:16px;">
      <div style="font-size:14px;font-weight:700;color:#2B5797;margin-bottom:10px;">Service Options</div>
      ${renderTierSection(goodTier, "GOOD", estimate.selectedTier === "good")}
      ${renderTierSection(betterTier, "BETTER", estimate.selectedTier === "better")}
      ${renderTierSection(bestTier, "BEST", estimate.selectedTier === "best")}
    </div>

    ${showDisclaimer ? `
    <div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:8px;padding:10px;margin-bottom:16px;">
      <div style="font-size:10px;color:#92400e;font-style:italic;">
        *Final pricing is subject to on-site inspection to verify vent count and system layout.
      </div>
    </div>
    ` : ''}

    <!-- Footer -->
    <div style="border-top:2px solid #e5e7eb;padding-top:10px;text-align:center;">
      <div style="font-size:10px;color:#6b7280;">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624 &middot; Licensed, Bonded & Insured
      </div>
      <div style="font-size:9px;color:#9ca3af;margin-top:4px;">
        This estimate is valid for 30 days from the date above.
      </div>
    </div>
  </div>
</body>
</html>`;
}
