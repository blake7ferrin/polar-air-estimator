/**
 * Document Generator PDF Templates
 * Replacement Estimate, Duct Cleaning Estimate, Hail Damage Inspection, New Construction Bid
 * All use the shared Polar Air branded PDF styles.
 */
import {
  PDF_CSS, pdfWrap, pdfHeader, pdfDocTitle, pdfPreparedFor,
  pdfSectionHeader, pdfPricingTable, pdfExclusionsBox, pdfAuthBlock,
  pdfFooter, esc, escNl, formatDate, formatCurrency, formatCurrencyWhole,
} from "./pdfStyles";

// ─── Type Definitions ────────────────────────────────────────────

export interface ReplacementFormData {
  // Existing equipment
  existingBrand?: string;
  existingModel?: string;
  existingTonnage?: string;
  existingRefrigerant?: string;
  existingAge?: string;
  existingLocation?: string;
  // Options (Good/Better/Best)
  options: Array<{
    tier: string; // "Good" | "Better" | "Best"
    badge?: string; // e.g. "Budget Friendly", "Recommended", "Premium"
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
  // Complimentary add-ons
  complimentaryAddOns?: string[];
  // Tax credit callout
  taxCreditNote?: string;
  // Scope of work
  scopeItems?: string[];
  // Exclusions
  exclusions?: string[];
  // Terms
  terms?: string[];
  // Referred by
  referredBy?: string;
}

export interface DuctCleaningFormData {
  // Property details
  squareFootage?: number;
  numSystems?: number;
  numStories?: number;
  numBedrooms?: number;
  propertyType?: string;
  // Tiered options
  tiers: Array<{
    name: string; // "Basic" | "Standard" | "Premium"
    badge?: string; // "Not Recommended" | "Recommended" | "Best Value"
    price: number;
    scopeItems: string[];
    description?: string;
  }>;
  // Add-on recommendations
  addOnRecommendations?: Array<{ name: string; price: number; description?: string }>;
  // Exclusions
  exclusions?: string[];
  // Warranty info
  warrantyInfo?: string;
  // Referred by
  referredBy?: string;
}

export interface HailDamageFormData {
  // Referred by
  referredBy?: string;
  referredByCompany?: string;
  // Equipment identification
  equipment: Array<{
    unitLabel?: string; // e.g. "Unit 1 — Rooftop Package"
    manufacturer?: string;
    model?: string;
    serial?: string;
    type?: string;
    size?: string;
    refrigerant?: string;
    electricalSpecs?: string;
    approxAge?: string;
    location?: string;
  }>;
  // Inspection findings (numbered)
  findings: string[];
  // Field measurements
  measurements?: Array<{
    parameter: string;
    value: string;
    normalRange?: string;
    status?: string; // "OK" | "ELEVATED" | "LOW" | "CRITICAL"
  }>;
  // Repair attempt notes
  repairAttemptNotes?: string;
  // Recommendations (numbered)
  recommendations: string[];
  // Cause of damage opinion
  causeOfDamage?: string;
  // Disclaimer
  disclaimer?: string;
}

export interface NewConstructionFormData {
  // Project info
  projectName?: string;
  projectAddress?: string;
  lotNumber?: string;
  builder?: string;
  // Equipment specifications
  equipmentSpecs?: Array<{
    label: string;
    brand: string;
    model: string;
    specs: string;
  }>;
  // Scope sections
  roughInScope?: string[];
  trimOutScope?: string[];
  startupScope?: string[];
  testingScope?: string[];
  // Materials included
  materialsIncluded?: string[];
  // Pricing
  totalPrice: number;
  lineItems?: Array<{ description: string; amount: number }>;
  // Exclusions
  exclusions?: string[];
  // Terms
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

  // Existing equipment info row
  const equipmentInfo = (fd.existingBrand || fd.existingModel) ? `
    ${pdfSectionHeader("Current Equipment")}
    <table class="data-table">
      ${fd.existingBrand ? `<tr><td>Brand</td><td>${esc(fd.existingBrand)}</td></tr>` : ""}
      ${fd.existingModel ? `<tr><td>Model</td><td>${esc(fd.existingModel)}</td></tr>` : ""}
      ${fd.existingTonnage ? `<tr><td>Tonnage</td><td>${esc(fd.existingTonnage)}</td></tr>` : ""}
      ${fd.existingRefrigerant ? `<tr><td>Refrigerant</td><td>${esc(fd.existingRefrigerant)}</td></tr>` : ""}
      ${fd.existingAge ? `<tr><td>Approximate Age</td><td>${esc(fd.existingAge)}</td></tr>` : ""}
      ${fd.existingLocation ? `<tr><td>Location</td><td>${esc(fd.existingLocation)}</td></tr>` : ""}
    </table>` : "";

  // Option cards
  const optionCards = fd.options.map((opt, i) => {
    const badgeClass = opt.tier.toLowerCase() === "good" ? "badge-good" :
      opt.tier.toLowerCase() === "better" ? "badge-better" : "badge-best";
    const hasDiscount = opt.originalPrice && opt.discountAmount;
    const features = (opt.features || []).map(f => `<li>${esc(f)}</li>`).join("");

    return `
    <div class="option-card">
      <div class="option-card-header">
        <div>
          <span class="option-badge ${badgeClass}">${esc(opt.tier)}</span>
          ${opt.badge ? `<span class="badge-rec">${esc(opt.badge)}</span>` : ""}
        </div>
        <div class="option-price">${formatCurrency(opt.finalPrice)}</div>
      </div>
      <div class="option-card-body">
        <div class="scope-subhead">${esc(opt.brand)} — ${esc(opt.description)}</div>
        <table class="data-table" style="margin-top:8px;">
          <tr><td>Model</td><td>${esc(opt.model)}</td></tr>
          <tr><td>SEER2 Rating</td><td>${opt.seer2}</td></tr>
          <tr><td>Tonnage</td><td>${opt.tonnage} Ton</td></tr>
          <tr><td>Refrigerant</td><td>${esc(opt.refrigerant)}</td></tr>
        </table>
        ${hasDiscount ? `
          <div style="margin-top:10px; padding:10px 14px; background:#f0fdf4; border-radius:4px; border-left:3px solid #15803d;">
            <div style="font-size:11px; color:#6b7280; text-decoration:line-through;">${formatCurrency(opt.originalPrice!)}</div>
            <div style="font-size:11px; color:#15803d; font-weight:700;">${esc(opt.discountLabel || "Discount")}: −${formatCurrency(opt.discountAmount!)}</div>
            <div style="font-size:14px; font-weight:800; color:#2C3E50; margin-top:2px;">Your Price: ${formatCurrency(opt.finalPrice)}</div>
          </div>` : ""}
        ${features ? `<ul class="scope-list" style="margin-top:10px;">${features}</ul>` : ""}
      </div>
    </div>`;
  }).join("");

  // Complimentary add-ons
  const addOns = (fd.complimentaryAddOns && fd.complimentaryAddOns.length > 0) ? `
    <div class="callout callout-green">
      <div class="callout-title">Complimentary Add-Ons Included</div>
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
    ${pdfSectionHeader("Scope of Work")}
    <ul class="scope-list">
      ${fd.scopeItems.map(s => `<li>${esc(s)}</li>`).join("")}
    </ul>` : "";

  // Exclusions
  const exclusions = (fd.exclusions && fd.exclusions.length > 0) ? `
    ${pdfSectionHeader("Exclusions", true)}
    ${pdfExclusionsBox(fd.exclusions)}` : "";

  // Terms
  const terms = (fd.terms && fd.terms.length > 0) ? `
    ${pdfSectionHeader("Terms & Conditions")}
    <ul class="scope-list">
      ${fd.terms.map(t => `<li>${esc(t)}</li>`).join("")}
    </ul>` : "";

  const body = `
    ${pdfHeader(dateStr)}
    <div class="page-wrap">
      ${pdfDocTitle("Replacement Estimate", fd.referredBy ? `Referred by: ${esc(fd.referredBy)}` : undefined)}
      ${pdfPreparedFor({ name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail })}
      ${equipmentInfo}
      ${pdfSectionHeader("Equipment Options")}
      ${optionCards}
      ${addOns}
      ${taxCredit}
      ${scope}
      ${exclusions}
      ${terms}
      ${pdfSectionHeader("Authorization")}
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

  // Property details
  const propertyDetails = (fd.squareFootage || fd.numSystems || fd.propertyType) ? `
    ${pdfSectionHeader("Property Details")}
    <table class="data-table">
      ${fd.propertyType ? `<tr><td>Property Type</td><td>${esc(fd.propertyType)}</td></tr>` : ""}
      ${fd.squareFootage ? `<tr><td>Square Footage</td><td>${fd.squareFootage.toLocaleString()} sq ft</td></tr>` : ""}
      ${fd.numSystems ? `<tr><td>HVAC Systems</td><td>${fd.numSystems}</td></tr>` : ""}
      ${fd.numStories ? `<tr><td>Stories</td><td>${fd.numStories}</td></tr>` : ""}
      ${fd.numBedrooms ? `<tr><td>Bedrooms</td><td>${fd.numBedrooms}</td></tr>` : ""}
    </table>` : "";

  // Tier option cards
  const tierCards = fd.tiers.map((tier, i) => {
    const badgeClass = tier.name.toLowerCase().includes("basic") ? "badge-good" :
      tier.name.toLowerCase().includes("standard") ? "badge-better" : "badge-best";
    const isRecommended = tier.badge?.toLowerCase().includes("recommend");

    return `
    <div class="option-card">
      <div class="option-card-header">
        <div>
          <span class="option-badge ${badgeClass}">${esc(tier.name)}</span>
          ${tier.badge ? `<span class="badge-rec" style="${tier.badge.toLowerCase().includes("not") ? "background:#dc2626;" : ""}">${esc(tier.badge)}</span>` : ""}
        </div>
        <div class="option-price">${formatCurrency(tier.price)}</div>
      </div>
      <div class="option-card-body">
        ${tier.description ? `<p class="scope-text">${esc(tier.description)}</p>` : ""}
        <ul class="scope-list">
          ${tier.scopeItems.map(s => `<li>${esc(s)}</li>`).join("")}
        </ul>
      </div>
    </div>`;
  }).join("");

  // Add-on recommendations
  const addOns = (fd.addOnRecommendations && fd.addOnRecommendations.length > 0) ? `
    ${pdfSectionHeader("Recommended Add-Ons")}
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
    ${pdfSectionHeader("Exclusions", true)}
    ${pdfExclusionsBox(fd.exclusions)}` : "";

  // Warranty
  const warranty = fd.warrantyInfo ? `
    <div class="callout callout-green">
      <div class="callout-title">Warranty</div>
      <div class="callout-text">${esc(fd.warrantyInfo)}</div>
    </div>` : "";

  const body = `
    ${pdfHeader(dateStr)}
    <div class="page-wrap">
      ${pdfDocTitle("Duct Cleaning Estimate", fd.referredBy ? `Referred by: ${esc(fd.referredBy)}` : undefined)}
      ${pdfPreparedFor({ name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail })}
      ${propertyDetails}
      ${pdfSectionHeader("Service Options")}
      ${tierCards}
      ${addOns}
      ${warranty}
      ${exclusions}
      ${pdfSectionHeader("Authorization")}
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

  // Referred by info
  const referredBy = (fd.referredBy || fd.referredByCompany) ? `
    <div class="info-row">
      ${fd.referredBy ? `<div class="col"><span class="col-label">Referred By:</span> <span class="col-value">${esc(fd.referredBy)}</span></div>` : ""}
      ${fd.referredByCompany ? `<div class="col"><span class="col-label">Company:</span> <span class="col-value">${esc(fd.referredByCompany)}</span></div>` : ""}
    </div>` : "";

  // Equipment identification
  const equipmentSections = fd.equipment.map((eq, i) => `
    ${eq.unitLabel ? `<div class="scope-subhead">${esc(eq.unitLabel)}</div>` : (fd.equipment.length > 1 ? `<div class="scope-subhead">Unit ${i + 1}</div>` : "")}
    <table class="data-table">
      ${eq.manufacturer ? `<tr><td>Manufacturer</td><td>${esc(eq.manufacturer)}</td></tr>` : ""}
      ${eq.model ? `<tr><td>Model</td><td>${esc(eq.model)}</td></tr>` : ""}
      ${eq.serial ? `<tr><td>Serial Number</td><td>${esc(eq.serial)}</td></tr>` : ""}
      ${eq.type ? `<tr><td>Type</td><td>${esc(eq.type)}</td></tr>` : ""}
      ${eq.size ? `<tr><td>Size</td><td>${esc(eq.size)}</td></tr>` : ""}
      ${eq.refrigerant ? `<tr><td>Refrigerant</td><td>${esc(eq.refrigerant)}</td></tr>` : ""}
      ${eq.electricalSpecs ? `<tr><td>Electrical</td><td>${esc(eq.electricalSpecs)}</td></tr>` : ""}
      ${eq.approxAge ? `<tr><td>Approximate Age</td><td>${esc(eq.approxAge)}</td></tr>` : ""}
      ${eq.location ? `<tr><td>Location</td><td>${esc(eq.location)}</td></tr>` : ""}
    </table>`).join("");

  // Inspection findings (numbered)
  const findings = fd.findings.length > 0 ? `
    ${pdfSectionHeader("Inspection Findings")}
    <ol class="scope-list" style="list-style-type:decimal;">
      ${fd.findings.map(f => `<li>${esc(f)}</li>`).join("")}
    </ol>` : "";

  // Field measurements table
  const measurements = (fd.measurements && fd.measurements.length > 0) ? `
    ${pdfSectionHeader("Field Measurements")}
    <table class="ratings-table">
      <thead>
        <tr>
          <th>Parameter</th>
          <th>Measured Value</th>
          <th>Normal Range</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        ${fd.measurements.map(m => {
          const statusColor = m.status === "OK" ? "#15803d" :
            m.status === "ELEVATED" ? "#d97706" :
            m.status === "LOW" ? "#2563eb" :
            m.status === "CRITICAL" ? "#dc2626" : "#6B7280";
          const statusBg = m.status === "OK" ? "#f0fdf4" :
            m.status === "ELEVATED" ? "#fef3c7" :
            m.status === "LOW" ? "#eff6ff" :
            m.status === "CRITICAL" ? "#fef2f2" : "transparent";
          return `
          <tr>
            <td>${esc(m.parameter)}</td>
            <td>${esc(m.value)}</td>
            <td>${esc(m.normalRange || "—")}</td>
            <td><span style="display:inline-block;padding:2px 8px;border-radius:3px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;background:${statusBg};color:${statusColor};">${esc(m.status || "—")}</span></td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>` : "";

  // Repair attempt notes
  const repairNotes = fd.repairAttemptNotes ? `
    ${pdfSectionHeader("Repair Attempt Notes")}
    <p class="scope-text">${escNl(fd.repairAttemptNotes)}</p>` : "";

  // Recommendations (numbered)
  const recommendations = fd.recommendations.length > 0 ? `
    ${pdfSectionHeader("Recommendations")}
    <ol class="scope-list" style="list-style-type:decimal;">
      ${fd.recommendations.map(r => `<li>${esc(r)}</li>`).join("")}
    </ol>` : "";

  // Cause of damage opinion
  const causeOfDamage = fd.causeOfDamage ? `
    ${pdfSectionHeader("Professional Opinion — Cause of Damage")}
    <p class="scope-text">${escNl(fd.causeOfDamage)}</p>` : "";

  // Disclaimer
  const disclaimer = fd.disclaimer ? `
    <div class="callout callout-amber" style="margin-top:24px;">
      <div class="callout-title">Disclaimer</div>
      <div class="callout-text">${escNl(fd.disclaimer)}</div>
    </div>` : `
    <div class="callout callout-amber" style="margin-top:24px;">
      <div class="callout-title">Disclaimer</div>
      <div class="callout-text">This report documents the operational status and physical condition of the HVAC equipment at the time of inspection. Findings are based on visual observation and standard field measurements. This report does not constitute a guarantee of future performance or a warranty of any kind. Recommendations are provided as professional guidance and should be reviewed with the property owner before any work is authorized.</div>
    </div>`;

  const body = `
    ${pdfHeader(dateStr)}
    <div class="page-wrap">
      ${pdfDocTitle("Hail Damage Inspection Report")}
      ${pdfPreparedFor({ name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail })}
      ${referredBy}
      ${pdfSectionHeader("Equipment Identification")}
      ${equipmentSections}
      ${findings}
      ${measurements}
      ${repairNotes}
      ${recommendations}
      ${causeOfDamage}
      ${disclaimer}
      ${pdfSectionHeader("Acknowledgment")}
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

  // Project info
  const projectInfo = (fd.projectName || fd.lotNumber || fd.builder) ? `
    ${pdfSectionHeader("Project Information")}
    <table class="data-table">
      ${fd.projectName ? `<tr><td>Project Name</td><td>${esc(fd.projectName)}</td></tr>` : ""}
      ${fd.projectAddress ? `<tr><td>Project Address</td><td>${esc(fd.projectAddress)}</td></tr>` : ""}
      ${fd.lotNumber ? `<tr><td>Lot Number</td><td>${esc(fd.lotNumber)}</td></tr>` : ""}
      ${fd.builder ? `<tr><td>Builder</td><td>${esc(fd.builder)}</td></tr>` : ""}
    </table>` : "";

  // Equipment specifications
  const equipmentSpecs = (fd.equipmentSpecs && fd.equipmentSpecs.length > 0) ? `
    ${pdfSectionHeader("Equipment Specifications")}
    ${fd.equipmentSpecs.map(eq => `
      <div class="option-card">
        <div class="option-card-header">
          <div><span class="option-badge badge-better">${esc(eq.label)}</span></div>
        </div>
        <div class="option-card-body">
          <table class="data-table mb-0">
            <tr><td>Brand</td><td>${esc(eq.brand)}</td></tr>
            <tr><td>Model</td><td>${esc(eq.model)}</td></tr>
            <tr><td>Specifications</td><td>${esc(eq.specs)}</td></tr>
          </table>
        </div>
      </div>`).join("")}` : "";

  // Scope sections helper
  const scopeSection = (title: string, items?: string[]) => {
    if (!items || items.length === 0) return "";
    return `
      <div class="scope-subhead">${title}</div>
      <ul class="scope-list">
        ${items.map(s => `<li>${esc(s)}</li>`).join("")}
      </ul>`;
  };

  const scopeOfWork = (fd.roughInScope || fd.trimOutScope || fd.startupScope || fd.testingScope) ? `
    ${pdfSectionHeader("Scope of Work")}
    ${scopeSection("Rough-In Phase", fd.roughInScope)}
    ${scopeSection("Trim-Out Phase", fd.trimOutScope)}
    ${scopeSection("Startup & Commissioning", fd.startupScope)}
    ${scopeSection("Testing & Verification", fd.testingScope)}` : "";

  // Materials included
  const materials = (fd.materialsIncluded && fd.materialsIncluded.length > 0) ? `
    ${pdfSectionHeader("Materials Included")}
    <ul class="scope-list">
      ${fd.materialsIncluded.map(m => `<li>${esc(m)}</li>`).join("")}
    </ul>` : "";

  // Pricing
  const pricing = fd.lineItems && fd.lineItems.length > 0 ? `
    ${pdfSectionHeader("Pricing")}
    ${pdfPricingTable(
      fd.lineItems.map(li => ({ description: li.description, qty: 1, unitPrice: li.amount, total: li.amount })),
      fd.totalPrice
    )}` : `
    ${pdfSectionHeader("Pricing")}
    <div style="text-align:center; padding:20px; background:#F5F7FA; border-radius:4px; margin-bottom:16px;">
      <div style="font-size:11px; color:#6B7280; margin-bottom:4px;">Total Project Price</div>
      <div style="font-size:28px; font-weight:800; color:#3D5A80;">${formatCurrency(fd.totalPrice)}</div>
    </div>`;

  // Exclusions
  const exclusions = (fd.exclusions && fd.exclusions.length > 0) ? `
    ${pdfSectionHeader("Exclusions", true)}
    ${pdfExclusionsBox(fd.exclusions)}` : "";

  // Terms
  const terms = (fd.terms && fd.terms.length > 0) ? `
    ${pdfSectionHeader("Terms & Conditions")}
    <ul class="scope-list">
      ${fd.terms.map(t => `<li>${esc(t)}</li>`).join("")}
    </ul>` : "";

  const body = `
    ${pdfHeader(dateStr)}
    <div class="page-wrap">
      ${pdfDocTitle("New Construction Bid")}
      ${pdfPreparedFor({ name: data.customerName, address: data.customerAddress, phone: data.customerPhone, email: data.customerEmail })}
      ${projectInfo}
      ${equipmentSpecs}
      ${scopeOfWork}
      ${materials}
      ${pricing}
      ${exclusions}
      ${terms}
      ${pdfSectionHeader("Authorization")}
      ${pdfAuthBlock(data.customerName)}
      ${pdfFooter()}
    </div>`;

  return pdfWrap(PDF_CSS, body);
}
