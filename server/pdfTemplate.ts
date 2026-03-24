import {
  calculatePaymentRange,
  INSTALL_TYPES,
  type EstimateOption,
} from "../shared/pricing";
import { getEquipmentDescription } from "../shared/equipmentDescriptions";
import {
  PDF_CSS, pdfHeader, pdfDocTitle, pdfPreparedFor, pdfSectionHeader,
  pdfExclusionsBox, pdfAuthBlock, pdfFooter, pdfWrap,
  esc, formatDate, formatCurrency,
} from "./pdfStyles";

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

function renderOptionCard(
  opt: EstimateOption | null,
  badge: string,
  letterLabel: string,
  isRecommended: boolean
): string {
  if (!opt) return "";

  const equip = opt.equipment;
  const desc = getEquipmentDescription(equip, opt.tierClass);
  const paymentRange = calculatePaymentRange(opt.pricing.customerPrice);

  const badgeClass = badge === "GOOD" ? "badge-good" : badge === "BETTER" ? "badge-better" : "badge-best";

  const rows: string[] = [];
  rows.push(`<tr><td>System Type</td><td>${equip.systemType}</td></tr>`);
  const condenserModel = equip.condenser || equip.condenserModel;
  if (condenserModel) rows.push(`<tr><td>Outdoor Unit</td><td>${condenserModel}</td></tr>`);
  if (equip.airHandler) rows.push(`<tr><td>Indoor Unit</td><td>${equip.airHandler}</td></tr>`);
  if (equip.evapCoil) rows.push(`<tr><td>Evap Coil</td><td>${equip.evapCoil}</td></tr>`);
  const furnaceModel = equip.furnace || equip.furnaceModel;
  if (furnaceModel) rows.push(`<tr><td>Furnace</td><td>${furnaceModel}</td></tr>`);

  const btuCooling = equip.tonnage * 12000;
  rows.push(`<tr><td>Capacity</td><td>${btuCooling.toLocaleString()} BTU Cooling</td></tr>`);

  let effStr = equip.seer2 ? `<strong>${equip.seer2} SEER2</strong>` : `<strong>${equip.tierClass?.toUpperCase() ?? 'N/A'}</strong>`;
  if (equip.eer2) effStr += ` | ${equip.eer2} EER2`;
  if (equip.hspf2) effStr += ` | ${equip.hspf2} HSPF2`;
  rows.push(`<tr><td>Efficiency</td><td>${effStr}</td></tr>`);
  rows.push(`<tr><td>Key Features</td><td style="font-size:10px;line-height:1.5;">${desc.comfortBenefits} ${desc.refrigerantNote}</td></tr>`);

  return `
  <div class="option-card no-break">
    <div class="option-card-header">
      <div>
        <span class="option-badge ${badgeClass}">${badge}</span>
        ${isRecommended ? '<span class="badge-rec">RECOMMENDED</span>' : ""}
        <span style="font-weight:700;color:#2C3E50;margin-left:8px;">Option ${letterLabel}: ${desc.headline}</span>
      </div>
      <div class="option-price">${formatCurrency(opt.pricing.customerPrice)}</div>
    </div>
    <div class="option-card-body">
      <p style="font-size:11px;color:#444;line-height:1.6;margin-bottom:10px;">${desc.comfortBenefits}</p>

      ${opt.is25cEligible ? `
      <div class="callout callout-green" style="margin-bottom:10px;">
        <div class="callout-text">&#10003; <strong>Qualifies for up to $2,000 Federal Tax Credit (25C)</strong> — This high-efficiency system meets the energy efficiency requirements.</div>
      </div>` : ""}

      <table class="data-table mb-0">
        ${rows.join("\n")}
      </table>

      <div style="font-size:11px;color:#3D5A80;padding:8px 0 4px;">
        Estimated <strong>${formatCurrency(paymentRange.low)}&ndash;${formatCurrency(paymentRange.high)}/mo</strong> with financing &mdash; ask us about monthly payment options
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:6px 0;">
        ${desc.sellingPoints.slice(0, 4).map(p => `<span style="font-size:10px;color:#555;">&#10003; ${p}</span>`).join("")}
      </div>
    </div>
  </div>`;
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
  const dateStr = formatDate(estimate.createdAt);
  const good = estimate.goodOption as EstimateOption | null;
  const better = estimate.betterOption as EstimateOption | null;
  const best = estimate.bestOption as EstimateOption | null;

  const systemDesc = estimate.systemType
    ? `${estimate.tonnage}-Ton ${estimate.systemType}`
    : "HVAC System";

  const installLabel = getInstallLabel(estimate.installType);
  const proposalId = estimate.shareId ? `PA-${new Date(estimate.createdAt).getFullYear()}-${estimate.shareId.toUpperCase().slice(0, 4)}` : "PA-DRAFT";
  const scopeItems = getScopeItems(estimate.systemType);
  const any25c = (good?.is25cEligible || better?.is25cEligible || best?.is25cEligible);

  const titleText = `${systemDesc} ${installLabel.includes("Change") ? "Replacement" : "Installation"} Estimate`;
  const scopeParagraph = `This proposal outlines options for the ${installLabel.toLowerCase()} of a new ${systemDesc.toLowerCase()} system at your property. The following options provide a range of solutions to meet your comfort, efficiency, and budget preferences. All proposed equipment is from trusted manufacturers known for reliability and performance in Arizona's demanding climate.`;

  const body = `
  ${pdfHeader(dateStr)}
  <div class="page-wrap">

    ${pdfDocTitle(titleText, `Estimate #: ${proposalId}`)}

    ${pdfPreparedFor({
      name: estimate.customerName,
      address: estimate.customerAddress,
      phone: estimate.customerPhone,
      email: estimate.customerEmail,
    })}

    ${pdfSectionHeader("PROJECT SCOPE")}
    <p class="scope-text">${scopeParagraph}</p>

    <div class="callout no-break">
      <div class="callout-text">
        <strong>Manufacturer's Warranty:</strong> All options include a comprehensive
        <strong>10-Year Parts &amp; 10-Year Compressor Warranty</strong>
        with no registration required, providing long-term peace of mind and protection for your investment.
      </div>
    </div>

    ${pdfSectionHeader("SYSTEM OPTIONS")}
    ${renderOptionCard(good, "GOOD", "A", false)}
    ${renderOptionCard(better, "BETTER", "B", true)}
    ${renderOptionCard(best, "BEST", "C", false)}

    ${any25c ? `
    <div class="callout callout-green no-break">
      <div class="callout-text">
        <strong>Federal Tax Credit (25C):</strong> One or more of the options above qualifies for up to
        <strong>$2,000 in federal energy efficiency tax credits</strong>. Consult your tax advisor for eligibility details.
      </div>
    </div>` : ""}

    ${pdfSectionHeader("DETAILED SCOPE OF WORK")}

    <div class="info-row" style="margin-bottom:20px;">
      <div class="col"><span class="col-label">Project:</span> <span class="col-value">${esc(installLabel)}</span></div>
      <div class="col"><span class="col-label">System Type:</span> <span class="col-value">${esc(systemDesc)}</span></div>
    </div>

    <div class="scope-subhead">What's Included</div>
    <ul class="scope-list">
      ${scopeItems.included.map(item => `<li>${item}</li>`).join("\n      ")}
    </ul>

    ${pdfSectionHeader("EXCLUSIONS \u2013 NOT INCLUDED IN THIS ESTIMATE", true)}
    ${pdfExclusionsBox(scopeItems.notIncluded)}

    ${pdfSectionHeader("AUTHORIZATION & ACCEPTANCE")}
    ${pdfAuthBlock(estimate.customerName)}

    <div class="terms-block" style="margin-top:0;padding-top:12px;border-top:1px solid #E0E0E0;">
      <div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">Terms &amp; Conditions</div>
      <p style="font-size:9.5px;color:#666;line-height:1.6;margin-bottom:4px;">This proposal is valid for thirty (30) days from the date above.</p>
      <p style="font-size:9.5px;color:#666;line-height:1.6;margin-bottom:4px;">Payment terms: 40% due after rough-in; 60% due before start-up. Interest at 21% per year from date of payment due (net 30 days).</p>
      <p style="font-size:9.5px;color:#666;line-height:1.6;">Systems will not be started until paid in full. If systems are started by any company other than Polar Air, warranty is void. Equipment remains property of Polar Air until paid in full.</p>
    </div>

    ${pdfFooter()}
  </div>`;

  return pdfWrap(PDF_CSS, body);
}
