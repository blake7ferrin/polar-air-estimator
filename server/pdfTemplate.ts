import {
  calculatePaymentRange,
  INSTALL_TYPES,
  type EstimateOption,
} from "../shared/pricing";
import { getEquipmentDescription, type EquipmentDescription } from "../shared/equipmentDescriptions";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-dark_c4997d22.png";

interface EstimateData {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  existingBrand: string | null;
  existingModel: string | null;
  existingSerial: string | null;
  existingTonnage: string | null;
  existingRefrigerant: string | null;
  existingAge: string | null;
  systemType: string | null;
  tonnage: string | null;
  installType: string | null;
  selectedOption: string | null;
  goodOption: any;
  betterOption: any;
  bestOption: any;
  createdAt: Date;
  shareId?: string;
}

function getInstallLabel(installType: string | null): string {
  if (!installType) return "HVAC System Installation";
  const found = INSTALL_TYPES.find(t => t.id === installType);
  return found ? found.label : "HVAC System Installation";
}

function esc(s: string | null | undefined): string {
  return (s || "—").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Build a single option section (Ceramis-style)
function renderOptionSection(
  opt: EstimateOption | null,
  label: string,
  badge: string,
  letterLabel: string,
  isRecommended: boolean
): string {
  if (!opt) return "";

  const equip = opt.equipment;
  const desc = getEquipmentDescription(equip, opt.tierClass);
  const paymentRange = calculatePaymentRange(opt.pricing.customerPrice);

  const badgeColor = badge === "GOOD" ? "#6b7280" : badge === "BETTER" ? "#2B5797" : "#d97706";
  const badgeBg = badge === "GOOD" ? "#f3f4f6" : badge === "BETTER" ? "#E8EFF7" : "#fef3c7";

  // Build component rows
  const rows: string[] = [];
  rows.push(detailRow("System Type", equip.systemType));
  const condenserModel = equip.condenser || equip.condenserModel;
  if (condenserModel) rows.push(detailRow("Outdoor Unit", condenserModel));
  if (equip.airHandler) rows.push(detailRow("Indoor Unit", equip.airHandler));
  if (equip.evapCoil) rows.push(detailRow("Evap Coil", equip.evapCoil));
  const furnaceModel = equip.furnace || equip.furnaceModel;
  if (furnaceModel) rows.push(detailRow("Furnace", furnaceModel));

  // Capacity row (estimate based on tonnage)
  const btuCooling = equip.tonnage * 12000;
  rows.push(detailRow("Capacity", `${btuCooling.toLocaleString()} BTU Cooling`));

  // Efficiency row
  let effStr = equip.seer2 ? `<strong>${equip.seer2} SEER2</strong>` : `<strong>${equip.tierClass?.toUpperCase() ?? 'N/A'}</strong>`;
  if (equip.eer2) effStr += ` &nbsp;|&nbsp; ${equip.eer2} EER2`;
  if (equip.hspf2) effStr += ` &nbsp;|&nbsp; ${equip.hspf2} HSPF2`;
  rows.push(detailRow("Efficiency", effStr));

  // Key features row
  const featureText = desc.comfortBenefits + " " + desc.refrigerantNote;
  rows.push(`<tr><td class="dt-label">Key Features</td><td class="dt-value" style="font-size:10px;line-height:1.5;">${featureText}</td></tr>`);

  // Total price row
  rows.push(`<tr class="price-row"><td class="dt-label" style="color:#2B5797;font-weight:700;">Total Price</td><td class="dt-value" style="font-size:18px;font-weight:800;color:#2B5797;">$${opt.pricing.customerPrice.toLocaleString()}</td></tr>`);

  return `
  <div class="option-section no-break">
    <div class="option-title">
      <span class="option-title-text">Option ${letterLabel}: ${desc.headline}</span>
      <span class="option-badge" style="background:${badgeBg};color:${badgeColor};">${badge}</span>
      ${isRecommended ? '<span class="rec-tag">RECOMMENDED</span>' : ""}
    </div>

    <p class="option-desc">${desc.comfortBenefits}</p>

    ${opt.is25cEligible ? `
    <div class="tax-credit-inline">
      &#10003; <strong>Qualifies for up to $2,000 Federal Tax Credit (25C)</strong> — This high-efficiency system meets the energy efficiency requirements for the federal 25C tax credit.
    </div>
    ` : ""}

    <table class="detail-table">
      <tr class="dt-header"><td>COMPONENT</td><td>DETAILS</td></tr>
      ${rows.join("\n")}
    </table>

    <div class="option-financing">
      Estimated <strong>$${paymentRange.low}&ndash;$${paymentRange.high}/mo</strong> with financing &mdash; ask us about monthly payment options<br>
      <span style="font-size:9px;color:#888;">Payment estimates are approximate. Actual terms depend on credit approval.</span>
    </div>

    <div class="selling-points">
      ${desc.sellingPoints.slice(0, 4).map(p => `<span class="sp-item">&#10003; ${p}</span>`).join("")}
    </div>
  </div>`;
}

function detailRow(label: string, value: string): string {
  return `<tr><td class="dt-label">${label}</td><td class="dt-value">${value}</td></tr>`;
}

function getScopeItems(systemType: string | null): { included: string[]; notIncluded: string[] } {
  const st = (systemType || "").toLowerCase();
  const isSplit = st.includes("split") && !st.includes("mini");
  const isPackage = st.includes("package");
  const isMiniSplit = st.includes("mini");

  const included: string[] = [];

  if (isSplit) {
    included.push("Professional installation of condenser, evaporator coil, and furnace by a licensed technician");
    included.push("New refrigerant line set with proper insulation");
    included.push("New thermostat per equipment specifications");
    included.push("New concrete condenser pad (if needed)");
    included.push("New disconnect and whip");
  } else if (isPackage) {
    included.push("Professional installation of rooftop/ground-level package unit by a licensed technician");
    included.push("Crane rental for unit placement (included)");
    included.push("Factory curbs provided with each unit");
    included.push("New thermostat per equipment specifications");
    included.push("New disconnect and whip");
  } else if (isMiniSplit) {
    included.push("Professional installation of the selected mini-split system by a licensed technician");
    included.push("All necessary refrigerant and electrical lines, including extended line set runs if required");
    included.push("Condensate pump if required by the installation configuration");
    included.push("Outdoor unit mounting pad and placement in a suitable location");
  } else {
    included.push("Professional installation of HVAC system by a licensed technician");
    included.push("All necessary refrigerant lines and connections");
    included.push("New thermostat per equipment specifications");
  }

  // Common included items
  included.push("All necessary wiring and connections between indoor and outdoor units");
  included.push("System evacuation, nitrogen pressure test, and refrigerant charging to manufacturer specifications");
  included.push("Post-installation system test and operational walkthrough with the homeowner");
  included.push("One (1) year labor warranty from the date of installation");

  const notIncluded: string[] = [
    "Drywall, painting, or texture repair",
    "Upgrades to the main electrical panel if required",
    "Structural modifications or roof framing",
    "Weekend or after-hours installation (available for an additional fee)",
  ];

  return { included, notIncluded };
}

export function generateEstimatePdfHtml(estimate: EstimateData): string {
  const dateStr = new Date(estimate.createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  const good = estimate.goodOption as EstimateOption | null;
  const better = estimate.betterOption as EstimateOption | null;
  const best = estimate.bestOption as EstimateOption | null;

  const systemDesc = estimate.systemType
    ? `${estimate.tonnage}-Ton ${estimate.systemType}`
    : "HVAC System";

  const installLabel = getInstallLabel(estimate.installType);
  const proposalId = estimate.shareId ? `EST-${estimate.shareId.toUpperCase().slice(0, 8)}` : "EST-DRAFT";

  const scopeItems = getScopeItems(estimate.systemType);

  // Project scope paragraph
  const scopeParagraph = `This proposal outlines options for the ${installLabel.toLowerCase()} of a new ${systemDesc.toLowerCase()} system at your property. The following options provide a range of solutions to meet your comfort, efficiency, and budget preferences. All proposed equipment is from trusted manufacturers known for reliability and performance in Arizona's demanding climate.`;

  // Check if any option qualifies for 25C
  const any25c = (good?.is25cEligible || better?.is25cEligible || best?.is25cEligible);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { size: letter; margin: 0.5in 0.65in; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
    color: #333;
    font-size: 11px;
    line-height: 1.5;
  }

  /* ---- HEADER ---- */
  .pdf-header {
    text-align: center;
    margin-bottom: 6px;
  }
  .pdf-header img { height: 80px; width: auto; margin-bottom: 8px; }
  .pdf-title {
    font-size: 26px;
    font-weight: 800;
    color: #2B5797;
    letter-spacing: 0.5px;
    margin-bottom: 4px;
  }
  .pdf-subtitle {
    font-size: 12px;
    color: #666;
    margin-bottom: 8px;
  }
  .blue-rule {
    height: 3px;
    background: #2B5797;
    border: none;
    margin-bottom: 18px;
  }

  /* ---- INFO BOX ---- */
  .info-box {
    display: flex;
    gap: 0;
    border: 1px solid #ddd;
    border-radius: 4px;
    overflow: hidden;
    margin-bottom: 20px;
  }
  .info-col {
    flex: 1;
    padding: 12px 16px;
    background: #f9fafb;
  }
  .info-col + .info-col { border-left: 1px solid #ddd; }
  .info-heading {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: #2B5797;
    margin-bottom: 6px;
  }
  .info-line {
    font-size: 11px;
    color: #333;
    line-height: 1.6;
  }
  .info-line strong { color: #111; }

  /* ---- SECTION HEADERS ---- */
  .section-title {
    font-size: 16px;
    font-weight: 700;
    color: #2B5797;
    margin: 22px 0 4px;
  }
  .section-rule {
    height: 2px;
    background: #2B5797;
    border: none;
    margin-bottom: 12px;
  }

  /* ---- PROJECT SCOPE ---- */
  .scope-text {
    font-size: 11px;
    color: #444;
    line-height: 1.65;
    margin-bottom: 14px;
  }

  /* ---- WARRANTY CALLOUT ---- */
  .warranty-callout {
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-left: 4px solid #2B5797;
    border-radius: 4px;
    padding: 10px 14px;
    margin-bottom: 20px;
    font-size: 11px;
    color: #444;
    line-height: 1.5;
  }
  .warranty-callout strong { color: #111; }

  /* ---- OPTION SECTIONS ---- */
  .option-section {
    margin-bottom: 22px;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    overflow: hidden;
  }
  .option-title {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    background: #f9fafb;
    border-bottom: 1px solid #e5e7eb;
  }
  .option-title-text {
    font-size: 13px;
    font-weight: 700;
    color: #222;
    flex: 1;
  }
  .option-badge {
    font-size: 10px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 4px;
    letter-spacing: 0.5px;
  }
  .rec-tag {
    font-size: 8px;
    font-weight: 700;
    background: #2B5797;
    color: #fff;
    padding: 2px 8px;
    border-radius: 3px;
    letter-spacing: 0.5px;
  }
  .option-desc {
    font-size: 11px;
    color: #555;
    line-height: 1.6;
    padding: 10px 14px 8px;
  }
  .tax-credit-inline {
    font-size: 10.5px;
    color: #15803d;
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 4px;
    padding: 8px 14px;
    margin: 0 14px 10px;
    line-height: 1.5;
  }

  /* ---- COMPONENT DETAIL TABLE ---- */
  .detail-table {
    width: calc(100% - 28px);
    margin: 0 14px 10px;
    border-collapse: collapse;
    font-size: 11px;
  }
  .detail-table .dt-header td {
    background: #4472C4;
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 6px 10px;
  }
  .detail-table tr { border-bottom: 1px solid #f0f0f0; }
  .detail-table tr:last-child { border-bottom: none; }
  .detail-table .dt-label {
    width: 110px;
    font-weight: 600;
    color: #555;
    padding: 7px 10px;
    vertical-align: top;
    background: #fafafa;
  }
  .detail-table .dt-value {
    padding: 7px 10px;
    color: #333;
  }
  .detail-table .price-row td {
    padding: 10px;
    border-top: 2px solid #e5e7eb;
  }

  /* ---- FINANCING LINE ---- */
  .option-financing {
    font-size: 11px;
    color: #2B5797;
    padding: 6px 14px 8px;
  }

  /* ---- SELLING POINTS ---- */
  .selling-points {
    padding: 6px 14px 12px;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
  }
  .sp-item {
    font-size: 10px;
    color: #555;
    line-height: 1.6;
  }

  /* ---- INSTALLATION DETAILS ---- */
  .install-subhead {
    font-size: 12px;
    font-weight: 700;
    color: #333;
    margin: 12px 0 6px;
  }
  .install-list {
    padding-left: 20px;
    margin-bottom: 10px;
  }
  .install-list li {
    font-size: 10.5px;
    color: #444;
    line-height: 1.7;
    margin-bottom: 2px;
  }

  /* ---- NEXT STEPS CALLOUT ---- */
  .next-steps {
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 16px 20px;
    margin: 20px 0;
  }
  .next-steps-title {
    font-size: 16px;
    font-weight: 700;
    color: #2B5797;
    margin-bottom: 4px;
  }
  .next-steps-rule {
    height: 2px;
    background: #2B5797;
    border: none;
    margin-bottom: 10px;
  }
  .next-steps-text {
    font-size: 11px;
    color: #444;
    line-height: 1.6;
  }

  /* ---- VALIDITY / THANK YOU ---- */
  .validity {
    text-align: center;
    font-size: 11px;
    color: #888;
    margin: 16px 0 8px;
  }
  .thank-you {
    text-align: center;
    font-size: 13px;
    font-weight: 700;
    color: #2B5797;
    margin-bottom: 16px;
  }

  /* ---- SIGNATURE AREA ---- */
  .sig-section {
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid #e5e7eb;
  }
  .selected-option-label {
    font-size: 12px;
    font-weight: 700;
    color: #333;
    margin-bottom: 10px;
  }
  .checkbox-row {
    display: flex;
    gap: 24px;
    margin-bottom: 20px;
    font-size: 12px;
    color: #333;
  }
  .checkbox-row span {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .cb {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 1.5px solid #555;
    border-radius: 2px;
    vertical-align: middle;
  }
  .sig-row {
    display: flex;
    gap: 40px;
    margin-top: 24px;
  }
  .sig-block { flex: 1; }
  .sig-line {
    border-bottom: 1px solid #333;
    height: 30px;
    margin-bottom: 4px;
  }
  .sig-label {
    font-size: 10px;
    color: #666;
  }

  /* ---- TERMS ---- */
  .terms-block {
    margin-top: 20px;
    padding-top: 12px;
    border-top: 1px solid #e5e7eb;
  }
  .terms-title {
    font-size: 11px;
    font-weight: 700;
    color: #555;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-bottom: 6px;
  }
  .terms-text {
    font-size: 9.5px;
    color: #666;
    line-height: 1.6;
    margin-bottom: 4px;
  }

  /* ---- FOOTER ---- */
  .pdf-footer {
    text-align: center;
    font-size: 10px;
    color: #999;
    border-top: 1px solid #e5e7eb;
    padding-top: 10px;
    margin-top: 24px;
  }

  /* Page break helpers */
  .page-break { page-break-before: always; }
  .no-break { page-break-inside: avoid; }
</style>
</head>
<body>

  <!-- ========== HEADER ========== -->
  <div class="pdf-header">
    <img src="${LOGO_URL}" alt="Polar Air">
    <div class="pdf-title">${systemDesc} ${installLabel.includes("Change") ? "Replacement" : "Installation"} Proposal</div>
    <div class="pdf-subtitle">Polar Air &bull; ROC 359982 &bull; (480) 788-1624</div>
  </div>
  <hr class="blue-rule">

  <!-- ========== CUSTOMER / ESTIMATE INFO ========== -->
  <div class="info-box">
    <div class="info-col">
      <div class="info-heading">Customer Information</div>
      <div class="info-line"><strong>Client:</strong> ${esc(estimate.customerName)}</div>
      <div class="info-line"><strong>Property:</strong> ${esc(estimate.customerAddress)}</div>
      ${estimate.customerPhone ? `<div class="info-line"><strong>Phone:</strong> ${esc(estimate.customerPhone)}</div>` : ""}
      ${estimate.customerEmail ? `<div class="info-line"><strong>Email:</strong> ${esc(estimate.customerEmail)}</div>` : ""}
    </div>
    <div class="info-col">
      <div class="info-heading">Estimate Details</div>
      <div class="info-line"><strong>Date:</strong> ${dateStr}</div>
      <div class="info-line"><strong>Prepared By:</strong> Polar Air</div>
      <div class="info-line"><strong>Scope:</strong> ${systemDesc} Options</div>
      <div class="info-line"><strong>Proposal ID:</strong> ${proposalId}</div>
    </div>
  </div>

  <!-- ========== PROJECT SCOPE ========== -->
  <div class="section-title">Project Scope</div>
  <hr class="section-rule">
  <p class="scope-text">${scopeParagraph}</p>

  <!-- WARRANTY CALLOUT -->
  <div class="warranty-callout">
    <strong>Manufacturer's Warranty:</strong> All options include a comprehensive
    <strong>10-Year Parts &amp; 10-Year Compressor Warranty</strong>
    with no registration required, providing long-term peace of mind and protection for your investment.
  </div>

  <!-- ========== SYSTEM OPTIONS ========== -->
  <div class="section-title">System Options</div>
  <hr class="section-rule">

  ${renderOptionSection(good, "Good", "GOOD", "A", false)}
  ${renderOptionSection(better, "Better", "BETTER", "B", true)}
  ${renderOptionSection(best, "Best", "BEST", "C", false)}

  ${any25c ? `
  <div class="warranty-callout" style="border-left-color:#15803d;background:#f0fdf4;">
    <strong>Federal Tax Credit (25C):</strong> One or more of the options above qualifies for up to
    <strong>$2,000 in federal energy efficiency tax credits</strong>. Consult your tax advisor for eligibility details.
  </div>
  ` : ""}

  <!-- ========== INSTALLATION DETAILS ========== -->
  <div class="section-title">Installation Details</div>
  <hr class="section-rule">

  <div class="install-subhead">What's Included:</div>
  <ul class="install-list">
    ${scopeItems.included.map(item => `<li>${item}</li>`).join("\n    ")}
  </ul>

  <div class="install-subhead">What's Not Included:</div>
  <ul class="install-list">
    ${scopeItems.notIncluded.map(item => `<li>${item}</li>`).join("\n    ")}
  </ul>

  <!-- ========== NEXT STEPS ========== -->
  <div class="next-steps no-break">
    <div class="next-steps-title">Next Steps</div>
    <hr class="next-steps-rule">
    <p class="next-steps-text">
      To proceed with this proposal, please select your preferred option and contact us to schedule the installation.
      We are happy to answer any questions you may have to help you make the best choice for your home.
    </p>
  </div>

  <p class="validity">This estimate is valid for 30 days from the issue date.</p>
  <p class="thank-you">Thank you for the opportunity to earn your business!</p>

  <!-- ========== SIGNATURE AREA ========== -->
  <div class="sig-section no-break">
    <div class="selected-option-label">
      Selected Option: &nbsp;
      <span class="checkbox-row" style="display:inline-flex;">
        <span><span class="cb"></span> Good</span>
        <span><span class="cb"></span> Better</span>
        <span><span class="cb"></span> Best</span>
      </span>
    </div>

    <div class="sig-row">
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-label">Blake Ferrin, Polar Air &mdash; Date</div>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-label">${esc(estimate.customerName) || "Customer"}, Owner &mdash; Date</div>
      </div>
    </div>
  </div>

  <!-- ========== TERMS ========== -->
  <div class="terms-block">
    <div class="terms-title">Terms &amp; Conditions</div>
    <p class="terms-text">This proposal is valid for thirty (30) days from the date above.</p>
    <p class="terms-text">Payment terms: 40% due after rough-in; 60% due before start-up. Interest at 21% per year from date of payment due (net 30 days).</p>
    <p class="terms-text">Systems will not be started until paid in full. If systems are started by any company other than Polar Air, warranty is void. Equipment remains property of Polar Air until paid in full.</p>
  </div>

  <!-- ========== FOOTER ========== -->
  <div class="pdf-footer">
    Polar Air &nbsp;|&nbsp; ROC 359982 &nbsp;|&nbsp; (480) 788-1624
  </div>

</body>
</html>`;
}
