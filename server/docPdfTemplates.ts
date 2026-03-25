/**
 * Document Generator PDF Templates — matches reference PDFs exactly.
 * Replacement Estimate, Duct Cleaning Estimate, Hail Damage Inspection, New Construction Bid
 */
import {
  PDF_CSS, pdfWrap, pdfHeader, pdfPreparedFor,
  pdfNavyBanner, pdfBlueSubheader, pdfPricingTable,
  pdfExclusionsBox, pdfAuthBlock, pdfFooter,
  esc, escNl, formatDate, formatCurrency, formatCurrencyWhole,
} from "./pdfStyles";

// ─── Type Definitions ────────────────────────────────────────────

export interface ReplacementFormData {
  existingBrand?: string;
  existingModel?: string;
  existingTonnage?: string;
  existingRefrigerant?: string;
  existingAge?: string;
  existingLocation?: string;
  options: Array<{
    tier: string;
    badge?: string;
    brand: string;
    model: string;
    seer2: number;
    tonnage: number;
    refrigerant: string;
    description: string;
    originalPrice?: number;
    discountLabel?: string;
    discountAmount?: number;
    finalPrice: number;
    features?: string[];
  }>;
  complimentaryAddOns?: string[];
  taxCreditNote?: string;
  scopeItems?: string[];
  exclusions?: string[];
  terms?: string[];
  referredBy?: string;
}

export interface DuctCleaningFormData {
  squareFootage?: number;
  numSystems?: number;
  numStories?: number;
  numBedrooms?: number;
  propertyType?: string;
  tiers: Array<{
    name: string;
    badge?: string;
    price: number;
    scopeItems: string[];
    description?: string;
  }>;
  addOnRecommendations?: Array<{ name: string; price: number; description?: string }>;
  exclusions?: string[];
  warrantyInfo?: string;
  referredBy?: string;
}

export interface HailDamageFormData {
  referredBy?: string;
  referredByCompany?: string;
  serviceType?: string;
  equipment: Array<{
    unitLabel?: string;
    manufacturer?: string;
    model?: string;
    serial?: string;
    type?: string;
    size?: string;
    refrigerant?: string;
    electricalSpecs?: string;
    voltage?: string;
    minCircuitAmps?: string;
    maxFuseBreaker?: string;
    approxAge?: string;
    location?: string;
  }>;
  findings: string[];
  measurements?: Array<{
    parameter: string;
    value: string;
    normalRange?: string;
    status?: string;
  }>;
  repairAttemptNotes?: string;
  recommendations: string[];
  causeOfDamage?: string;
  disclaimer?: string;
}

export interface NewConstructionFormData {
  projectName?: string;
  projectAddress?: string;
  projectCity?: string;
  projectType?: string;
  lotNumber?: string;
  builder?: string;
  engineerDesigner?: string;
  equipmentSpecs?: Array<{
    label: string;
    brand: string;
    model: string;
    specs: string;
  }>;
  equipmentDescription?: string;
  roughInScope?: string[];
  trimOutScope?: string[];
  startupScope?: string[];
  testingScope?: string[];
  ductworkScope?: string[];
  registersScope?: string[];
  exhaustScope?: string[];
  flashingScope?: string[];
  materialsIncluded?: string[];
  warrantyItems?: string[];
  totalPrice: number;
  lineItems?: Array<{ description: string; amount: number }>;
  exclusions?: string[];
  terms?: string[];
}

// ─── Replacement Estimate PDF ────────────────────────────────────

export function generateReplacementPdfHtml(data: {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  formData: ReplacementFormData;
  createdAt: Date;
}): string {
  const { formData: fd, createdAt } = data;
  const dateStr = formatDate(createdAt);

  // Current equipment info
  const hasEquipment = fd.existingBrand || fd.existingModel;
  const equipmentInfo = hasEquipment ? `
    ${pdfNavyBanner("Current Equipment")}
    <div class="equip-grid">
      ${fd.existingBrand ? `<div class="eg-row"><span class="eg-label">Brand</span><span class="eg-value">${esc(fd.existingBrand)}</span></div>` : ""}
      ${fd.existingModel ? `<div class="eg-row"><span class="eg-label">Model</span><span class="eg-value">${esc(fd.existingModel)}</span></div>` : ""}
      ${fd.existingTonnage ? `<div class="eg-row"><span class="eg-label">Tonnage</span><span class="eg-value">${esc(fd.existingTonnage)}</span></div>` : ""}
      ${fd.existingRefrigerant ? `<div class="eg-row"><span class="eg-label">Refrigerant</span><span class="eg-value">${esc(fd.existingRefrigerant)}</span></div>` : ""}
      ${fd.existingAge ? `<div class="eg-row"><span class="eg-label">Approximate Age</span><span class="eg-value">${esc(fd.existingAge)}</span></div>` : ""}
      ${fd.existingLocation ? `<div class="eg-row"><span class="eg-label">Location</span><span class="eg-value">${esc(fd.existingLocation)}</span></div>` : ""}
    </div>` : "";

  // Option cards
  const optionCards = fd.options.map((opt) => {
    const isRec = opt.badge?.toLowerCase().includes("recommend");
    const badgeClass = opt.tier.toLowerCase() === "good" ? "badge-good" :
      opt.tier.toLowerCase() === "better" ? "badge-better" : "badge-best";
    const hasDiscount = opt.originalPrice && opt.discountAmount;
    const features = (opt.features || []).map(f => `<li>${esc(f)}</li>`).join("");

    return `
    <div class="option-card ${isRec ? "option-card-rec" : ""}">
      <div class="option-card-header">
        <div>
          <span class="option-badge ${badgeClass}">${esc(opt.tier)}</span>
          ${opt.badge ? `<span class="${isRec ? "badge-rec" : "badge-not-rec"}">${esc(opt.badge)}</span>` : ""}
        </div>
        <div class="option-price">${formatCurrency(opt.finalPrice)}</div>
      </div>
      <div class="option-card-body">
        <div class="scope-subhead" style="margin-top:0;">${esc(opt.brand)} \u2014 ${esc(opt.description)}</div>
        <div class="equip-grid" style="margin-top:8px;">
          <div class="eg-row"><span class="eg-label">Model</span><span class="eg-value">${esc(opt.model)}</span></div>
          <div class="eg-row"><span class="eg-label">SEER2 Rating</span><span class="eg-value">${opt.seer2}</span></div>
          <div class="eg-row"><span class="eg-label">Tonnage</span><span class="eg-value">${opt.tonnage} Ton</span></div>
          <div class="eg-row"><span class="eg-label">Refrigerant</span><span class="eg-value">${esc(opt.refrigerant)}</span></div>
        </div>
        ${hasDiscount ? `
          <div style="margin-top:12px; padding:10px 16px; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:6px;">
            <div style="font-size:10.5px; color:#6b7280; text-decoration:line-through;">${formatCurrency(opt.originalPrice!)}</div>
            <div style="font-size:11px; color:#15803d; font-weight:700;">${esc(opt.discountLabel || "Discount")}: \u2212${formatCurrency(opt.discountAmount!)}</div>
            <div style="font-size:15px; font-weight:800; color:#333; margin-top:4px;">Your Price: ${formatCurrency(opt.finalPrice)}</div>
          </div>` : ""}
        ${features ? `<ul class="scope-list" style="margin-top:12px;">${features}</ul>` : ""}
      </div>
    </div>`;
  }).join("");

  // Complimentary add-ons
  const addOns = (fd.complimentaryAddOns && fd.complimentaryAddOns.length > 0) ? `
    <div class="callout callout-green">
      <div class="callout-title">\u2705 Complimentary Add-Ons Included</div>
      <div class="callout-text">${fd.complimentaryAddOns.map(a => esc(a)).join(" &bull; ")}</div>
    </div>` : "";

  // Tax credit callout
  const taxCredit = fd.taxCreditNote ? `
    <div class="callout callout-green">
      <div class="callout-title">Federal Tax Credit Eligible</div>
      <div class="callout-text">${esc(fd.taxCreditNote)}</div>
    </div>` : "";

  // Scope of work
  const scope = (fd.scopeItems && fd.scopeItems.length > 0) ? `
    ${pdfNavyBanner("Scope of Work \u2014 Included")}
    <ul class="scope-list">
      ${fd.scopeItems.map(s => `<li>${esc(s)}</li>`).join("")}
    </ul>` : "";

  // Exclusions
  const exclusions = (fd.exclusions && fd.exclusions.length > 0) ? `
    ${pdfNavyBanner("Exclusions")}
    ${pdfExclusionsBox(fd.exclusions)}` : "";

  // Terms
  const terms = (fd.terms && fd.terms.length > 0) ? `
    ${pdfBlueSubheader("Terms & Conditions", true)}
    <ul class="scope-list">
      ${fd.terms.map(t => `<li>${esc(t)}</li>`).join("")}
    </ul>` : "";

  const body = `
    ${pdfHeader(dateStr, "HVAC REPLACEMENT<br>ESTIMATE")}
    <div class="page-wrap">
      ${pdfPreparedFor(
        { name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail },
        fd.referredBy ? { label: "Referred By", lines: [fd.referredBy] } : undefined
      )}
      ${equipmentInfo}
      ${pdfNavyBanner("Equipment Options")}
      ${optionCards}
      ${addOns}
      ${taxCredit}
      ${scope}
      ${exclusions}
      ${terms}
      ${pdfAuthBlock(data.customerName)}
      ${pdfFooter()}
    </div>`;

  return pdfWrap(PDF_CSS, body);
}

// ─── Duct Cleaning Estimate PDF ──────────────────────────────────

export function generateDuctCleaningEstimatePdfHtml(data: {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  formData: DuctCleaningFormData;
  createdAt: Date;
}): string {
  const { formData: fd, createdAt } = data;
  const dateStr = formatDate(createdAt);

  // Intro paragraph
  const intro = `<p class="intro-paragraph">Thank you for the opportunity to provide this proposal. Polar Air is pleased to submit the following duct cleaning estimate for your review. Our service includes a thorough cleaning of your HVAC duct system to improve indoor air quality and system efficiency.</p>`;

  // Tier cards — render as centered equipment-style cards
  const tierCards = fd.tiers.map((tier) => {
    const isRec = tier.badge?.toLowerCase().includes("recommend") && !tier.badge?.toLowerCase().includes("not");
    const isNotRec = tier.badge?.toLowerCase().includes("not");

    return `
    <div class="equip-card" style="${isRec ? "border-color:#d4a843;" : ""}">
      <div class="equip-card-title">${esc(tier.name)}</div>
      <div class="equip-card-subtitle">
        Duct Cleaning Service
        ${tier.badge ? ` &mdash; <span style="font-weight:700; color:${isNotRec ? "#9ca3af" : isRec ? "#d4a843" : "#4a7fb5"};">${esc(tier.badge)}</span>` : ""}
      </div>
      <div class="equip-card-body">
        <ul class="scope-list">
          ${tier.scopeItems.map(s => `<li>${esc(s)}</li>`).join("")}
        </ul>
      </div>
      <div class="equip-card-price">
        <div class="price-label">Total Price</div>
        <div class="price-value">${formatCurrency(tier.price)}</div>
      </div>
    </div>`;
  }).join("");

  // Scope of work — combine all tier items into categorized sections
  const scopeSection = (fd.tiers.length > 0) ? `
    ${pdfNavyBanner("Scope of Work \u2014 Included")}
    ${fd.tiers.map(tier => `
      ${pdfBlueSubheader(tier.name + " Package")}
      <ul class="scope-list">
        ${tier.scopeItems.map(s => `<li>${esc(s)}</li>`).join("")}
      </ul>
    `).join("")}` : "";

  // Add-on recommendations
  const addOns = (fd.addOnRecommendations && fd.addOnRecommendations.length > 0) ? `
    ${pdfNavyBanner("Recommended Add-Ons")}
    <table class="pricing-table">
      <thead>
        <tr>
          <th>Service</th>
          <th style="text-align:right;">Price</th>
        </tr>
      </thead>
      <tbody>
        ${fd.addOnRecommendations.map(a => `
          <tr>
            <td>${esc(a.name)}${a.description ? `<br><span style="font-size:10px;color:#6B7280;">${esc(a.description)}</span>` : ""}</td>
            <td style="text-align:right;">${formatCurrency(a.price)}</td>
          </tr>`).join("")}
      </tbody>
    </table>` : "";

  // Exclusions
  const exclusions = (fd.exclusions && fd.exclusions.length > 0) ? `
    ${pdfNavyBanner("Exclusions")}
    ${pdfExclusionsBox(fd.exclusions)}` : "";

  // Warranty
  const warranty = fd.warrantyInfo ? `
    ${pdfNavyBanner("Warranty")}
    <ul class="scope-list">
      <li>${esc(fd.warrantyInfo)}</li>
    </ul>` : "";

  const body = `
    ${pdfHeader(dateStr, "ESTIMATE")}
    <div class="page-wrap">
      ${pdfPreparedFor(
        { name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail },
        fd.referredBy ? { label: "Service", lines: ["Duct Cleaning", fd.referredBy ? `Referred by: ${fd.referredBy}` : ""] } : { label: "Service", lines: ["Duct Cleaning"] }
      )}
      ${intro}
      ${pdfNavyBanner("Selected Service Package")}
      ${tierCards}
      ${scopeSection}
      ${addOns}
      ${exclusions}
      ${warranty}
      ${pdfBlueSubheader("Terms & Conditions", true)}
      <p class="scope-text">This proposal is valid for thirty (30) days from the date above. Payment is due upon completion of service. Sales tax not included in above price. 65% taxable if applicable.</p>
      ${pdfAuthBlock(data.customerName)}
      ${pdfFooter()}
    </div>`;

  return pdfWrap(PDF_CSS, body);
}

// ─── Hail Damage Inspection Report PDF ───────────────────────────

export function generateHailDamagePdfHtml(data: {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  formData: HailDamageFormData;
  createdAt: Date;
}): string {
  const { formData: fd, createdAt } = data;
  const dateStr = formatDate(createdAt);

  // Build right-column info for customer box
  const rightLines: string[] = [];
  if (fd.serviceType) rightLines.push(fd.serviceType);
  rightLines.push(`Report Date: ${dateStr}`);

  // Additional info rows for referred-by
  const referredByRow = (fd.referredBy || fd.referredByCompany) ? `
    <div class="customer-box" style="margin-top:-12px; margin-bottom:24px;">
      ${fd.referredBy ? `
      <div class="cbox-col">
        <div class="cbox-label">Referred By</div>
        <div class="cbox-detail">${esc(fd.referredBy)}</div>
        ${fd.referredByCompany ? `<div class="cbox-detail">${esc(fd.referredByCompany)}</div>` : ""}
      </div>` : ""}
      ${fd.serviceType ? `
      <div class="cbox-col">
        <div class="cbox-label">Service Type</div>
        <div class="cbox-detail">${esc(fd.serviceType)}</div>
      </div>` : ""}
    </div>` : "";

  // Equipment identification — two-column grid per unit
  const equipmentSections = fd.equipment.map((eq, i) => {
    const unitTitle = eq.unitLabel || (fd.equipment.length > 1 ? `Unit ${i + 1}` : "");
    const leftSpecs = [
      eq.manufacturer ? ["Manufacturer", eq.manufacturer] : null,
      eq.model ? ["Model", eq.model] : null,
      eq.serial ? ["Serial Number", eq.serial] : null,
      eq.type ? ["Type", eq.type] : null,
      eq.size ? ["Size", eq.size] : null,
    ].filter(Boolean) as string[][];
    const rightSpecs = [
      eq.refrigerant ? ["Refrigerant", eq.refrigerant] : null,
      eq.voltage ? ["Voltage", eq.voltage] : null,
      eq.electricalSpecs ? ["Electrical", eq.electricalSpecs] : null,
      eq.minCircuitAmps ? ["Min Circuit Amps", eq.minCircuitAmps] : null,
      eq.maxFuseBreaker ? ["Max Fuse/Breaker", eq.maxFuseBreaker] : null,
      eq.approxAge ? ["Age", eq.approxAge] : null,
      eq.location ? ["Location", eq.location] : null,
    ].filter(Boolean) as string[][];

    return `
    ${unitTitle ? `<div class="scope-subhead" style="margin-bottom:10px;">${esc(unitTitle)}</div>` : ""}
    <div class="equip-grid">
      ${leftSpecs.map(([label, value]) => `
        <div class="eg-row"><span class="eg-label">${esc(label)}</span><span class="eg-value">${esc(value)}</span></div>
      `).join("")}
      ${rightSpecs.map(([label, value]) => `
        <div class="eg-row"><span class="eg-label">${esc(label)}</span><span class="eg-value">${esc(value)}</span></div>
      `).join("")}
    </div>`;
  }).join("");

  // Inspection findings (numbered)
  const findings = fd.findings.length > 0 ? `
    ${pdfNavyBanner("Inspection Findings")}
    <ol class="numbered-list">
      ${fd.findings.map(f => `<li>${esc(f)}</li>`).join("")}
    </ol>` : "";

  // Field measurements table with color-coded status
  const measurements = (fd.measurements && fd.measurements.length > 0) ? `
    ${pdfNavyBanner("Field Measurements")}
    <table class="ratings-table">
      <thead>
        <tr>
          <th>Parameter</th>
          <th>Reading</th>
          <th>Normal Range</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${fd.measurements.map(m => {
          const statusClass = m.status === "OK" ? "status-ok" :
            m.status === "ELEVATED" ? "status-elevated" :
            m.status === "LOW" ? "status-low" :
            m.status === "CRITICAL" ? "status-critical" : "";
          return `
          <tr>
            <td>${esc(m.parameter)}</td>
            <td>${esc(m.value)}</td>
            <td>${esc(m.normalRange || "\u2014")}</td>
            <td><span class="${statusClass}">${esc(m.status || "\u2014")}</span></td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>` : "";

  // Repair attempt notes
  const repairNotes = fd.repairAttemptNotes ? `
    ${pdfNavyBanner("Repair Attempt")}
    <ul class="scope-list">
      ${fd.repairAttemptNotes.split("\n").filter(l => l.trim()).map(l => `<li>${esc(l.trim())}</li>`).join("")}
    </ul>` : "";

  // Recommendations (numbered)
  const recommendations = fd.recommendations.length > 0 ? `
    ${pdfNavyBanner("Recommendations")}
    <ol class="numbered-list">
      ${fd.recommendations.map(r => `<li>${esc(r)}</li>`).join("")}
    </ol>` : "";

  // Cause of damage opinion
  const causeOfDamage = fd.causeOfDamage ? `
    ${pdfBlueSubheader("Cause of Damage \u2014 Professional Opinion", true)}
    <p class="scope-text">${escNl(fd.causeOfDamage)}</p>` : "";

  // Disclaimer
  const disclaimerText = fd.disclaimer || "This report documents the operational status and physical condition of the HVAC equipment at the time of inspection. Findings are based on visual observation and standard field measurements. This report does not constitute a guarantee of future performance or a warranty of any kind. Recommendations are provided as professional guidance and should be reviewed with the property owner before any work is authorized.";
  const disclaimer = `
    <div class="disclaimer-box">
      <div class="disc-title">Disclaimer \u2014 Informational Purposes Only</div>
      <div class="disc-text">${escNl(disclaimerText)}</div>
    </div>`;

  const body = `
    ${pdfHeader(dateStr, "INSPECTION<br>REPORT")}
    <div class="page-wrap">
      ${pdfPreparedFor(
        { name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail },
        { label: "Report Details", lines: rightLines }
      )}
      ${referredByRow}
      ${pdfNavyBanner("Equipment Identification")}
      ${equipmentSections}
      ${findings}
      ${measurements}
      ${repairNotes}
      ${recommendations}
      ${causeOfDamage}
      ${disclaimer}
      ${pdfAuthBlock(data.customerName)}
      ${pdfFooter()}
    </div>`;

  return pdfWrap(PDF_CSS, body);
}

// ─── New Construction Bid PDF ────────────────────────────────────

export function generateNewConstructionPdfHtml(data: {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  formData: NewConstructionFormData;
  createdAt: Date;
}): string {
  const { formData: fd, createdAt } = data;
  const dateStr = formatDate(createdAt);

  // Project right column
  const projectLines: string[] = [];
  if (fd.projectName) projectLines.push(`${fd.projectName}${fd.projectType ? ` \u2014 ${fd.projectType}` : ""}`);
  if (fd.projectAddress) projectLines.push(fd.projectAddress);
  if (fd.projectCity) projectLines.push(fd.projectCity);
  if (fd.lotNumber) projectLines.push(`Lot: ${fd.lotNumber}`);

  // Intro paragraph
  const intro = fd.engineerDesigner ? `
    <p class="intro-paragraph">Thank you for the opportunity to provide this proposal. Polar Air is pleased to submit the following estimate for the complete HVAC scope of work per the approved mechanical plan prepared by ${esc(fd.engineerDesigner)} for the ${esc(fd.projectName || "project")}${fd.projectType ? ` ${esc(fd.projectType)}` : ""}. Pricing includes complete installation, all ductwork, exhaust ventilation, and project closeout as detailed below.</p>` : "";

  // Equipment description + card
  const equipmentSection = (fd.equipmentSpecs && fd.equipmentSpecs.length > 0) ? `
    ${pdfNavyBanner("Equipment Option")}
    ${fd.equipmentDescription ? `<p class="scope-text">${escNl(fd.equipmentDescription)}</p>` : ""}
    ${fd.equipmentSpecs.map(eq => `
    <div class="equip-card">
      <div class="equip-card-title">${esc(eq.brand)} \u2014 ${esc(eq.label)}</div>
      <div class="equip-card-body">
        <div class="spec-row"><span class="spec-label">${esc(eq.label)}:</span> ${esc(eq.model)}</div>
        <div class="spec-row">${esc(eq.specs)}</div>
      </div>
      <div class="equip-card-price">
        <div class="price-label">Lump Sum Total</div>
        <div class="price-value">${formatCurrency(fd.totalPrice)}</div>
      </div>
    </div>`).join("")}` : `
    ${pdfNavyBanner("Pricing")}
    <div class="equip-card">
      <div class="equip-card-price" style="border-top:none;">
        <div class="price-label">Lump Sum Total</div>
        <div class="price-value">${formatCurrency(fd.totalPrice)}</div>
      </div>
    </div>`;

  // Scope of work sections with blue sub-headers
  const scopeItems = [
    { title: "Rooftop Package Heat Pump Units", items: fd.roughInScope },
    { title: "Ductwork", items: fd.ductworkScope || fd.trimOutScope },
    { title: "Registers & Grilles", items: fd.registersScope },
    { title: "Exhaust & Ventilation", items: fd.exhaustScope || fd.startupScope },
    { title: "Flashing & Penetrations", items: fd.flashingScope },
    { title: "Testing & Closeout", items: fd.testingScope },
  ].filter(s => s.items && s.items.length > 0);

  const scopeOfWork = scopeItems.length > 0 ? `
    ${pdfNavyBanner("Scope of Work \u2014 Included")}
    ${scopeItems.map(s => `
      ${pdfBlueSubheader(s.title!)}
      <ul class="scope-list">
        ${s.items!.map(item => `<li>${esc(item)}</li>`).join("")}
      </ul>
    `).join("")}` : "";

  // Warranty
  const warranty = (fd.warrantyItems && fd.warrantyItems.length > 0) ? `
    ${pdfNavyBanner("Warranty")}
    <ul class="scope-list">
      ${fd.warrantyItems.map(w => `<li>${esc(w)}</li>`).join("")}
    </ul>` : "";

  // Exclusions
  const exclusions = (fd.exclusions && fd.exclusions.length > 0) ? `
    ${pdfNavyBanner("Exclusions")}
    <ul class="scope-list">
      ${fd.exclusions.map(e => `<li>${esc(e)}</li>`).join("")}
    </ul>` : "";

  // Terms
  const terms = (fd.terms && fd.terms.length > 0) ? `
    ${pdfBlueSubheader("Terms & Conditions", true)}
    ${fd.terms.map(t => `<p class="scope-text">${escNl(t)}</p>`).join("")}` : "";

  const body = `
    ${pdfHeader(dateStr, "ESTIMATE")}
    <div class="page-wrap">
      ${pdfPreparedFor(
        { name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail },
        projectLines.length > 0 ? { label: "Project", lines: projectLines } : undefined
      )}
      ${intro}
      ${equipmentSection}
      ${scopeOfWork}
      ${warranty}
      ${exclusions}
      ${terms}
      ${pdfAuthBlock(data.customerName)}
      ${pdfFooter()}
    </div>`;

  return pdfWrap(PDF_CSS, body);
}
