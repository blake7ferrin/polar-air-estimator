import {
  PDF_CSS, pdfHeader, pdfDocTitle, pdfPreparedFor, pdfSectionHeader,
  pdfFooter, pdfWrap,
  esc, formatDate,
} from "./pdfStyles";

interface ConditionRatings {
  compressor?: number;
  condenserCoil?: number;
  evaporatorCoil?: number;
  blowerMotor?: number;
  electrical?: number;
  ductwork?: number;
  thermostat?: number;
  refrigerantLines?: number;
  drainLine?: number;
  airFilter?: number;
  [key: string]: number | undefined;
}

interface EnrichedAnalysis {
  analysis?: string;
  physicalObservations?: string[];
  primaryIssues?: Array<{ title: string; evidence: string[] }>;
  performanceAnalysis?: string;
  overallAssessment?: string;
}

interface EnrichedRecommendations {
  recommendations?: string;
  replacementRecommended?: boolean;
  replacementReasons?: string[];
  replacementSummary?: string;
}

interface InspectionData {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  propertyType: string | null;
  systemBrand: string | null;
  systemModel: string | null;
  systemSerial: string | null;
  systemAge: string | null;
  systemTonnage: string | null;
  refrigerantType: string | null;
  systemType: string | null;
  systemLocation: string | null;
  conditionRatings: any;
  overallRating: string | null;
  overallNotes: string | null;
  aiAnalysis: string | null;
  aiRecommendations: string | null;
  photoUrls: any;
  createdAt: Date;
  shareId?: string;
}

function escPlain(s: string | null | undefined): string {
  return (s || "\u2014").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const COMPONENT_LABELS: Record<string, string> = {
  compressor: "Compressor",
  condenserCoil: "Condenser Coil",
  evaporatorCoil: "Evaporator Coil",
  blowerMotor: "Blower Motor",
  electrical: "Electrical Components",
  ductwork: "Ductwork",
  thermostat: "Thermostat",
  refrigerantLines: "Refrigerant Lines",
  drainLine: "Drain Line",
  airFilter: "Air Filter",
};

function getRatingLabel(rating: number): string {
  if (rating >= 5) return "Excellent";
  if (rating >= 4) return "Good";
  if (rating >= 3) return "Fair";
  if (rating >= 2) return "Poor";
  return "Critical";
}

function getRatingColor(rating: number): string {
  if (rating >= 5) return "#15803d";
  if (rating >= 4) return "#3D5A80";
  if (rating >= 3) return "#d97706";
  if (rating >= 2) return "#ea580c";
  return "#dc2626";
}

function getRatingBg(rating: number): string {
  if (rating >= 5) return "#f0fdf4";
  if (rating >= 4) return "#EDF2F7";
  if (rating >= 3) return "#fef3c7";
  if (rating >= 2) return "#fff7ed";
  return "#fef2f2";
}

function renderRatingRow(key: string, rating: number): string {
  const label = COMPONENT_LABELS[key] || key;
  const ratingLabel = getRatingLabel(rating);
  const color = getRatingColor(rating);
  const bg = getRatingBg(rating);
  const dots = Array.from({ length: 5 }, (_, i) =>
    `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:2px;${i < rating ? `background:${color};` : 'background:#E0E0E0;'}"></span>`
  ).join("");

  return `<tr>
    <td style="font-weight:500;color:#2C3E50;">${label}</td>
    <td>${dots}</td>
    <td><span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:600;background:${bg};color:${color};">${ratingLabel} (${rating}/5)</span></td>
  </tr>`;
}

function parseEnriched(text: string | null): any | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function generateInspectionPdfHtml(report: InspectionData): string {
  const dateStr = formatDate(report.createdAt);
  const reportId = report.shareId ? `PA-${new Date(report.createdAt).getFullYear()}-${report.shareId.toUpperCase().slice(0, 4)}` : "PA-DRAFT";

  const ratings = (report.conditionRatings || {}) as ConditionRatings;
  const ratingEntries = Object.entries(ratings).filter(([_, v]) => v !== undefined && v !== null);
  const avgRating = ratingEntries.length > 0
    ? (ratingEntries.reduce((sum, [_, v]) => sum + (v || 0), 0) / ratingEntries.length).toFixed(1)
    : "N/A";

  const overallColor = report.overallRating === "good" ? "#15803d" :
    report.overallRating === "fair" ? "#d97706" :
    report.overallRating === "poor" ? "#dc2626" : "#3D5A80";

  const overallBg = report.overallRating === "good" ? "#f0fdf4" :
    report.overallRating === "fair" ? "#fef3c7" :
    report.overallRating === "poor" ? "#fef2f2" : "#EDF2F7";

  const overallLabel = report.overallRating
    ? report.overallRating.charAt(0).toUpperCase() + report.overallRating.slice(1)
    : "Pending";

  const enrichedAnalysis: EnrichedAnalysis | null = parseEnriched(report.aiAnalysis);
  const enrichedRecs: EnrichedRecommendations | null = parseEnriched(report.aiRecommendations);
  const analysisText = enrichedAnalysis?.analysis || report.aiAnalysis || "";
  const recsText = enrichedRecs?.recommendations || report.aiRecommendations || "";

  const body = `
  ${pdfHeader(dateStr)}
  <div class="page-wrap">

    ${pdfDocTitle("HVAC System Evaluation Report", `Report #: ${reportId}`)}

    ${pdfPreparedFor({
      name: report.customerName,
      address: report.customerAddress,
      phone: report.customerPhone,
      email: report.customerEmail,
    })}

    ${enrichedAnalysis?.overallAssessment ? `
    ${pdfSectionHeader("EXECUTIVE SUMMARY")}
    <div class="callout no-break">
      <div class="callout-text">${esc(enrichedAnalysis.overallAssessment)}</div>
    </div>` : ""}

    ${pdfSectionHeader("EQUIPMENT INFORMATION")}
    <table class="data-table">
      <tr><td>Brand / Manufacturer</td><td>${escPlain(report.systemBrand)}</td></tr>
      <tr><td>Model Number</td><td>${escPlain(report.systemModel)}</td></tr>
      <tr><td>Serial Number</td><td>${escPlain(report.systemSerial)}</td></tr>
      <tr><td>System Type</td><td>${escPlain(report.systemType)}</td></tr>
      <tr><td>Approximate Age</td><td>${escPlain(report.systemAge)}</td></tr>
      <tr><td>Tonnage / Capacity</td><td>${report.systemTonnage ? `${escPlain(report.systemTonnage)} Tons` : "\u2014"}</td></tr>
      <tr><td>Refrigerant Type</td><td>${escPlain(report.refrigerantType)}</td></tr>
      <tr><td>System Location</td><td>${escPlain(report.systemLocation)}</td></tr>
    </table>

    ${pdfSectionHeader("COMPONENT CONDITION RATINGS")}
    ${ratingEntries.length > 0 ? `
    <table class="ratings-table">
      <tr><th>Component</th><th>Rating</th><th>Condition</th></tr>
      ${ratingEntries.map(([key, val]) => renderRatingRow(key, val || 0)).join("\n")}
    </table>` : `<p style="color:#6B7280;margin-bottom:16px;">No component ratings recorded.</p>`}

    <div class="no-break" style="background:${overallBg};border:2px solid ${overallColor};border-radius:6px;padding:16px;margin-bottom:20px;text-align:center;">
      <div style="font-size:12px;font-weight:700;color:${overallColor};text-transform:uppercase;letter-spacing:1px;">Overall System Assessment</div>
      <div style="font-size:32px;font-weight:800;color:${overallColor};margin:4px 0;">${avgRating}/5 &mdash; ${overallLabel}</div>
      ${report.overallNotes ? `<div style="font-size:11px;color:#444;">${escPlain(report.overallNotes)}</div>` : ""}
    </div>

    ${enrichedAnalysis?.physicalObservations && enrichedAnalysis.physicalObservations.length > 0 ? `
    ${pdfSectionHeader("PHYSICAL CONDITION OBSERVATIONS")}
    <ul class="scope-list">
      ${enrichedAnalysis.physicalObservations.map((obs: string) => `<li>${escPlain(obs)}</li>`).join("\n      ")}
    </ul>` : ""}

    ${enrichedAnalysis?.primaryIssues && enrichedAnalysis.primaryIssues.length > 0 ? `
    ${pdfSectionHeader("PRIMARY ISSUES IDENTIFIED")}
    ${enrichedAnalysis.primaryIssues.map((issue: { title: string; evidence: string[] }, i: number) => `
    <div class="callout callout-red no-break" style="margin-bottom:10px;">
      <div class="callout-title" style="color:#991b1b;">${i + 1}. ${escPlain(issue.title)}</div>
      ${issue.evidence?.length > 0 ? `<ul class="scope-list" style="margin-bottom:0;">
        ${issue.evidence.map((ev: string) => `<li style="color:#7f1d1d;font-size:10px;">${escPlain(ev)}</li>`).join("\n        ")}
      </ul>` : ""}
    </div>`).join("")}` : ""}

    ${enrichedAnalysis?.performanceAnalysis ? `
    ${pdfSectionHeader("PERFORMANCE ANALYSIS")}
    <div class="callout no-break">
      <div class="callout-text">${esc(enrichedAnalysis.performanceAnalysis)}</div>
    </div>` : ""}

    ${analysisText && !enrichedAnalysis?.performanceAnalysis ? `
    ${pdfSectionHeader("PROFESSIONAL ANALYSIS")}
    <div class="callout no-break">
      <div class="callout-text" style="white-space:pre-wrap;">${esc(analysisText)}</div>
    </div>` : ""}

    ${recsText ? `
    ${pdfSectionHeader("RECOMMENDATIONS")}
    <div class="callout callout-green no-break">
      <div class="callout-text" style="white-space:pre-wrap;">${esc(recsText)}</div>
    </div>` : ""}

    ${enrichedRecs?.replacementRecommended ? `
    <div class="callout callout-amber no-break" style="margin-top:12px;">
      <div class="callout-title" style="color:#92400E;">&#9888; System Replacement Recommended</div>
      ${enrichedRecs.replacementReasons && enrichedRecs.replacementReasons.length > 0 ? `
      <ul class="scope-list" style="margin-bottom:6px;">
        ${enrichedRecs.replacementReasons.map((r: string) => `<li style="color:#92400E;">${escPlain(r)}</li>`).join("\n        ")}
      </ul>` : ""}
      ${enrichedRecs.replacementSummary ? `<div class="callout-text" style="color:#78350f;margin-top:6px;">${esc(enrichedRecs.replacementSummary)}</div>` : ""}
    </div>` : ""}

    <div class="no-break" style="background:#3D5A80;color:white;border-radius:6px;padding:20px;text-align:center;margin:24px 0;">
      <div style="font-size:16px;font-weight:700;margin-bottom:6px;">Ready to Upgrade?</div>
      <div style="font-size:12px;opacity:0.9;">
        Based on this evaluation, we can provide a detailed replacement estimate with Good, Better, and Best options tailored to your home.<br>
        Contact us at <strong>(480) 788-1624</strong> to discuss your options.
      </div>
    </div>

    <div style="font-size:9px;color:#999;font-style:italic;line-height:1.5;margin-bottom:16px;">
      This report is based on a visual inspection and available data at the time of service. Actual system performance may vary based on usage patterns, environmental conditions, and maintenance history. All recommendations are professional opinions intended to help the homeowner make informed decisions about their HVAC system.
    </div>

    ${pdfFooter()}
  </div>`;

  return pdfWrap(PDF_CSS, body);
}
