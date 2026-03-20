import { calculateMonthlyPayment, type EstimateOption, INSTALL_TYPES } from "../shared/pricing";

const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-master_73be364d.svg";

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
}

function getInstallLabel(installType: string | null): string {
  if (!installType) return "HVAC System Installation";
  const found = INSTALL_TYPES.find(t => t.value === installType);
  return found ? found.label : "HVAC System Installation";
}

function formatEquipmentDesc(equip: any): string {
  if (!equip) return "";
  const parts: string[] = [];
  if (equip.tonnage) parts.push(`${equip.tonnage}-ton`);
  if (equip.staging) parts.push(equip.staging.toLowerCase());
  if (equip.systemType) parts.push(equip.systemType.toLowerCase());
  if (equip.seer2) parts.push(`${equip.seer2} SEER2`);
  return parts.join(", ");
}

function getEquipmentModels(equip: any): string[] {
  if (!equip) return [];
  const models: string[] = [];
  if (equip.condenserModel) models.push(`<strong>${equip.tonnage}T: ${equip.condenserModel}</strong><br>${formatEquipmentDesc(equip)}`);
  if (equip.airHandler) models.push(`Air Handler: ${equip.airHandler}`);
  if (equip.evapCoil) models.push(`Evap Coil: ${equip.evapCoil}`);
  if (equip.furnaceModel) models.push(`Furnace: ${equip.furnaceModel}`);
  return models;
}

function renderOptionColumn(opt: EstimateOption | null, label: string, isRecommended: boolean): string {
  if (!opt) return `<td class="option-col"><div class="option-header">${label}</div><div class="option-body"><p style="color:#999;">Not available for this configuration</p></div></td>`;

  const equip = opt.equipment;
  const models = getEquipmentModels(equip);

  return `<td class="option-col${isRecommended ? " recommended" : ""}">
    <div class="option-header${isRecommended ? " rec-header" : ""}">${label}${isRecommended ? '&nbsp;&nbsp;<span class="rec-badge">RECOMMENDED</span>' : ""}</div>
    <div class="option-body">
      ${models.map(m => `<p class="model-line">${m}</p>`).join("")}
      ${opt.is25cEligible ? '<p class="tax-credit-note">&#10003; Qualifies for up to $2,000 Federal Tax Credit (25C)</p>' : ""}
      <div class="lump-sum">
        <span class="lump-label">LUMP SUM TOTAL</span>
        <span class="lump-price">$${opt.pricing.customerPrice.toLocaleString()}</span>
      </div>
    </div>
  </td>`;
}

function getScopeOfWork(estimate: EstimateData): string {
  const systemType = estimate.systemType || "Split System";
  const tonnage = estimate.tonnage || "N/A";
  const installLabel = getInstallLabel(estimate.installType);

  const isSplit = systemType.toLowerCase().includes("split") && !systemType.toLowerCase().includes("mini");
  const isPackage = systemType.toLowerCase().includes("package");
  const isMiniSplit = systemType.toLowerCase().includes("mini");

  let equipmentSection = "";
  if (isSplit) {
    equipmentSection = `
    <p class="scope-subhead">Split System Equipment</p>
    <ul>
      <li>Furnish and install condenser, evaporator coil, and furnace per selected option above</li>
      <li>New refrigerant line set with proper insulation</li>
      <li>New thermostat (per equipment specifications)</li>
      <li>New concrete condenser pad (if needed)</li>
      <li>New disconnect and whip</li>
    </ul>`;
  } else if (isPackage) {
    equipmentSection = `
    <p class="scope-subhead">Package Unit Equipment</p>
    <ul>
      <li>Furnish and install rooftop/ground-level package unit per selected option above</li>
      <li>All units set via crane; crane rental included</li>
      <li>Factory curbs provided with each unit</li>
      <li>New thermostat (per equipment specifications)</li>
      <li>New disconnect and whip</li>
    </ul>`;
  } else if (isMiniSplit) {
    equipmentSection = `
    <p class="scope-subhead">Mini Split Equipment</p>
    <ul>
      <li>Furnish and install mini split system per selected option above</li>
      <li>Up to 50' line set included</li>
      <li>Wall-mounted indoor head unit(s)</li>
      <li>Condensate drain line</li>
    </ul>`;
  } else {
    equipmentSection = `
    <p class="scope-subhead">HVAC Equipment</p>
    <ul>
      <li>Furnish and install HVAC system per selected option above</li>
      <li>All necessary refrigerant lines and connections</li>
      <li>New thermostat (per equipment specifications)</li>
    </ul>`;
  }

  return `
  ${equipmentSection}

  <p class="scope-subhead">Installation</p>
  <ul>
    <li>Professional installation by licensed HVAC technicians</li>
    <li>All necessary materials, fittings, and hardware</li>
    <li>Proper brazing and leak testing of all refrigerant connections</li>
    <li>Electrical connections to existing power supply</li>
  </ul>

  <p class="scope-subhead">Ductwork (if applicable)</p>
  <ul>
    <li>Inspect and seal existing ductwork connections</li>
    <li>New plenum connections as needed</li>
    <li>All duct joints sealed with Hardcast or equivalent CMC duct sealer</li>
  </ul>

  <p class="scope-subhead">Testing &amp; Closeout</p>
  <ul>
    <li>System startup, commissioning, and refrigerant charge verification</li>
    <li>Verify proper airflow and temperature differential</li>
    <li>Mechanical permits and inspections (as required by jurisdiction)</li>
    <li>Cleanup of work area</li>
    <li>Manufacturer warranty registration</li>
    <li>Operation and maintenance instructions provided to homeowner</li>
  </ul>`;
}

export function generateEstimatePdfHtml(estimate: EstimateData): string {
  const dateStr = new Date(estimate.createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  const good = estimate.goodOption as EstimateOption | null;
  const better = estimate.betterOption as EstimateOption | null;
  const best = estimate.bestOption as EstimateOption | null;

  const selectedOpt = estimate.selectedOption || "better";
  const selectedEquip = selectedOpt === "good" ? good : selectedOpt === "best" ? best : better;
  const monthlyPayment = selectedEquip ? calculateMonthlyPayment(selectedEquip.pricing.customerPrice) : 0;

  // Build intro paragraph
  const systemDesc = estimate.systemType ? `${estimate.tonnage}-ton ${estimate.systemType}` : "HVAC system";
  const introParagraph = `Thank you for the opportunity to provide this proposal. Polar Air is pleased to submit the following estimate for ${estimate.customerName ? `the ${estimate.customerName} residence` : "your property"} HVAC ${getInstallLabel(estimate.installType).toLowerCase()}. We have provided three equipment options below for your consideration.`;

  // Equipment options description
  const optionsDesc = buildOptionsDescription(good, better, best);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @page { size: letter; margin: 0.6in 0.7in; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
    color: #333;
    font-size: 11px;
    line-height: 1.5;
  }

  /* ---- HEADER ---- */
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    padding-bottom: 12px;
    border-bottom: 2px solid #2B5797;
    margin-bottom: 16px;
  }
  .header-left {
    display: flex;
    align-items: flex-start;
    gap: 14px;
  }
  .header-logo { height: 55px; width: auto; }
  .header-company {
    font-size: 11px;
    color: #555;
    line-height: 1.6;
  }
  .header-company .company-name {
    font-size: 18px;
    font-weight: 800;
    color: #2B5797;
    letter-spacing: 0.5px;
  }
  .header-right { text-align: right; }
  .header-right .estimate-title {
    font-size: 32px;
    font-weight: 800;
    color: #2B5797;
    letter-spacing: 1px;
  }
  .header-right .estimate-date {
    font-size: 12px;
    color: #666;
    margin-top: 2px;
  }

  /* ---- PREPARED FOR / PROJECT ---- */
  .info-bar {
    display: flex;
    gap: 0;
    margin-bottom: 16px;
    border: 1px solid #ddd;
    border-radius: 3px;
    overflow: hidden;
  }
  .info-bar .info-col {
    flex: 1;
    padding: 10px 14px;
    background: #f7f8fa;
  }
  .info-bar .info-col + .info-col {
    border-left: 1px solid #ddd;
  }
  .info-bar .info-label {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: #2B5797;
    margin-bottom: 4px;
  }
  .info-bar .info-text {
    font-size: 11px;
    color: #333;
    line-height: 1.5;
  }

  /* ---- INTRO ---- */
  .intro {
    font-size: 11px;
    color: #444;
    line-height: 1.6;
    margin-bottom: 16px;
  }

  /* ---- SECTION HEADERS ---- */
  .section-bar {
    background: #3d4f5f;
    color: #fff;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    padding: 7px 12px;
    margin: 18px 0 10px;
    border-radius: 2px;
  }

  /* ---- EQUIPMENT OPTIONS TABLE ---- */
  .options-desc {
    font-size: 11px;
    color: #444;
    line-height: 1.6;
    margin-bottom: 12px;
  }
  .options-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
  }
  .options-table td.option-col {
    width: 33.33%;
    vertical-align: top;
    border: 1px solid #ddd;
    padding: 0;
  }
  .options-table td.option-col.recommended {
    border: 2px solid #2B5797;
  }
  .option-header {
    background: #e8ecf0;
    padding: 8px 10px;
    font-size: 13px;
    font-weight: 800;
    text-transform: uppercase;
    text-align: center;
    color: #333;
    letter-spacing: 0.5px;
  }
  .rec-header {
    background: #2B5797;
    color: #fff;
  }
  .rec-badge {
    font-size: 8px;
    font-weight: 600;
    background: rgba(255,255,255,0.25);
    padding: 2px 6px;
    border-radius: 2px;
    vertical-align: middle;
    letter-spacing: 0.5px;
  }
  .option-body {
    padding: 10px 12px;
    min-height: 140px;
    display: flex;
    flex-direction: column;
  }
  .model-line {
    font-size: 10.5px;
    color: #444;
    margin-bottom: 6px;
    line-height: 1.4;
  }
  .model-line strong {
    color: #222;
    font-size: 11px;
  }
  .tax-credit-note {
    font-size: 9.5px;
    color: #2e7d32;
    background: #e8f5e9;
    padding: 4px 8px;
    border-radius: 3px;
    margin: 6px 0;
    font-weight: 600;
  }
  .lump-sum {
    margin-top: auto;
    text-align: center;
    padding-top: 10px;
    border-top: 1px solid #eee;
  }
  .lump-label {
    display: block;
    font-size: 9px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #888;
  }
  .lump-price {
    display: block;
    font-size: 22px;
    font-weight: 800;
    color: #2B5797;
    margin-top: 2px;
  }

  /* ---- FINANCING CALLOUT ---- */
  .financing-callout {
    background: #E8EFF7;
    border: 1px solid #4472C4;
    border-radius: 4px;
    padding: 10px 14px;
    text-align: center;
    margin: 12px 0 16px;
    font-size: 11px;
    color: #2B5797;
  }
  .financing-callout strong {
    font-size: 12px;
  }

  /* ---- SCOPE OF WORK ---- */
  .scope-subhead {
    font-size: 11px;
    font-weight: 700;
    color: #333;
    margin: 10px 0 4px;
  }
  ul {
    padding-left: 20px;
    margin-bottom: 6px;
  }
  li {
    font-size: 10.5px;
    color: #444;
    line-height: 1.6;
    margin-bottom: 2px;
  }

  /* ---- WARRANTY / EXCLUSIONS / TERMS ---- */
  .terms-text {
    font-size: 10.5px;
    color: #444;
    line-height: 1.6;
    margin-bottom: 4px;
  }
  .terms-section {
    margin-bottom: 12px;
  }

  /* ---- SIGNATURE ---- */
  .selected-option {
    font-size: 12px;
    font-weight: 700;
    color: #333;
    margin: 20px 0 10px;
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
    margin-top: 30px;
  }
  .sig-block {
    flex: 1;
  }
  .sig-line {
    border-bottom: 1px solid #333;
    height: 30px;
    margin-bottom: 4px;
  }
  .sig-label {
    font-size: 10px;
    color: #666;
  }

  /* ---- FOOTER ---- */
  .footer {
    text-align: center;
    font-size: 10px;
    color: #999;
    border-top: 1px solid #ddd;
    padding-top: 10px;
    margin-top: 30px;
  }

  /* Page break helpers */
  .page-break { page-break-before: always; }
  .no-break { page-break-inside: avoid; }
</style>
</head>
<body>

  <!-- ========== HEADER ========== -->
  <div class="header">
    <div class="header-left">
      <img src="${LOGO_URL}" class="header-logo" alt="Polar Air">
      <div class="header-company">
        <div class="company-name">POLAR AIR</div>
        Blake Ferrin, Owner<br>
        1710 E Germann Rd, Chandler, AZ 85286<br>
        (480) 788-1624 &nbsp;|<br>
        blake@polarservicesaz.com<br>
        ROC #359982
      </div>
    </div>
    <div class="header-right">
      <div class="estimate-title">ESTIMATE</div>
      <div class="estimate-date">${dateStr}</div>
    </div>
  </div>

  <!-- ========== PREPARED FOR / PROJECT ========== -->
  <div class="info-bar">
    <div class="info-col">
      <div class="info-label">Prepared For</div>
      <div class="info-text">
        ${estimate.customerName || "—"}<br>
        ${estimate.customerAddress || "—"}
      </div>
    </div>
    <div class="info-col">
      <div class="info-label">Project</div>
      <div class="info-text">
        ${estimate.customerName ? `${estimate.customerName} Residence` : "—"} — ${getInstallLabel(estimate.installType)}<br>
        ${estimate.customerAddress || "—"}
      </div>
    </div>
  </div>

  <!-- ========== INTRO ========== -->
  <p class="intro">${introParagraph}</p>

  <!-- ========== EQUIPMENT OPTIONS ========== -->
  <div class="section-bar">EQUIPMENT OPTIONS</div>
  <p class="options-desc">${optionsDesc}</p>

  <table class="options-table">
    <tr>
      ${renderOptionColumn(good, "GOOD", false)}
      ${renderOptionColumn(better, "BETTER", true)}
      ${renderOptionColumn(best, "BEST", false)}
    </tr>
  </table>

  ${selectedEquip?.is25cEligible ? `
  <div class="financing-callout">
    <strong>&#10003; Qualifies for up to $2,000 Federal Tax Credit (25C)</strong><br>
    This high-efficiency system meets the energy efficiency requirements for the 25C tax credit.
    ${monthlyPayment > 0 ? `<br><strong>Financing available — as low as $${monthlyPayment.toFixed(0)}/mo</strong>` : ""}
  </div>
  ` : monthlyPayment > 0 ? `
  <div class="financing-callout">
    <strong>Flexible Financing Available</strong> — As low as $${monthlyPayment.toFixed(0)}/mo. Ask about our financing options.
  </div>
  ` : ""}

  <!-- ========== SCOPE OF WORK ========== -->
  <div class="section-bar">SCOPE OF WORK — INCLUDED IN ALL OPTIONS</div>
  ${getScopeOfWork(estimate)}

  <!-- ========== WARRANTY ========== -->
  <div class="section-bar">WARRANTY</div>
  <ul>
    <li>One (1) year parts and labor warranty from date of final acceptance</li>
    <li>Manufacturer's warranty on all equipment (varies by model — details provided at installation)</li>
  </ul>

  <!-- ========== EXCLUSIONS ========== -->
  <div class="section-bar">EXCLUSIONS</div>
  <ul>
    <li>All electrical wiring, disconnects, conduit, and connections (by electrical contractor)</li>
    <li>Structural modifications or roof framing</li>
    <li>Concrete pads (unless specified in scope above)</li>
    <li>Gas piping modifications (unless specified)</li>
    <li>Painting of registers/grilles beyond standard white finish</li>
    <li>Permits and inspection fees (unless specified in scope above)</li>
    <li>Sales tax (if applicable)</li>
  </ul>

  <!-- ========== TERMS & CONDITIONS ========== -->
  <div class="section-bar" style="background:#2B5797;">TERMS &amp; CONDITIONS</div>
  <div class="terms-section">
    <p class="terms-text">This proposal is valid for thirty (30) days from the date above.</p>
    <p class="terms-text">To be paid as follows: 40% due after rough-in; 60% due before start-up. Sales tax not included in above price. 65% taxable if applicable. Interest to be paid at a rate of 21% per year from date of payment due (net 30 days).</p>
    <p class="terms-text">Systems will not be started until paid for in full. If systems are started up by any company other than Polar Air, warranty will be null and void. Purchaser agrees that installed equipment shall remain the property of Polar Air until paid for in full. Should this account be collected through legal means, purchaser agrees to pay reasonable fees and costs.</p>
  </div>

  <!-- ========== SELECTED OPTION & SIGNATURES ========== -->
  <div class="no-break">
    <div class="selected-option">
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
        <div class="sig-label">Blake Ferrin, Polar Air — Date</div>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <div class="sig-label">${estimate.customerName || "Customer Name"}, Owner — Date</div>
      </div>
    </div>
  </div>

  <!-- ========== FOOTER ========== -->
  <div class="footer">
    Polar Air &nbsp;|&nbsp; 1710 E Germann Rd, Chandler, AZ 85286 &nbsp;|&nbsp; (480) 788-1624 &nbsp;|&nbsp; ROC #359982
  </div>

</body>
</html>`;
}

function buildOptionsDescription(good: EstimateOption | null, better: EstimateOption | null, best: EstimateOption | null): string {
  const options: string[] = [];

  if (good) {
    options.push(`The Good option features a ${good.equipment.tonnage}-ton ${good.equipment.staging.toLowerCase()} ${good.equipment.systemType.toLowerCase()}, ${good.equipment.seer2} SEER2`);
  }
  if (better) {
    options.push(`the Better (Recommended) option features a ${better.equipment.tonnage}-ton ${better.equipment.staging.toLowerCase()} ${better.equipment.systemType.toLowerCase()}, ${better.equipment.seer2} SEER2`);
  }
  if (best) {
    options.push(`the Best option features a ${best.equipment.tonnage}-ton ${best.equipment.staging.toLowerCase()} ${best.equipment.systemType.toLowerCase()}, up to ${best.equipment.seer2} SEER2`);
  }

  if (options.length === 0) return "Equipment options are shown below.";

  return `${options.join("; ")}. Pricing includes complete installation, all necessary materials, and project closeout as detailed below.`;
}
