const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-dark_c4997d22.png";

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

function esc(s: string | null | undefined): string {
  return (s || "—").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function getRatingLabel(rating: number): string {
  if (rating >= 5) return "Excellent";
  if (rating >= 4) return "Good";
  if (rating >= 3) return "Fair";
  if (rating >= 2) return "Poor";
  return "Critical";
}

function getRatingColor(rating: number): string {
  if (rating >= 5) return "#15803d";
  if (rating >= 4) return "#4472C4";
  if (rating >= 3) return "#d97706";
  if (rating >= 2) return "#ea580c";
  return "#dc2626";
}

function getRatingBg(rating: number): string {
  if (rating >= 5) return "#f0fdf4";
  if (rating >= 4) return "#E8EFF7";
  if (rating >= 3) return "#fef3c7";
  if (rating >= 2) return "#fff7ed";
  return "#fef2f2";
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

function renderRatingRow(key: string, rating: number): string {
  const label = COMPONENT_LABELS[key] || key;
  const ratingLabel = getRatingLabel(rating);
  const color = getRatingColor(rating);
  const bg = getRatingBg(rating);
  const dots = Array.from({ length: 5 }, (_, i) =>
    `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:3px;${i < rating ? `background:${color};` : 'background:#e5e7eb;'}"></span>`
  ).join("");

  return `<tr>
    <td style="padding:8px 12px;font-weight:500;color:#333;">${label}</td>
    <td style="padding:8px 12px;">${dots}</td>
    <td style="padding:8px 12px;"><span style="display:inline-block;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:600;background:${bg};color:${color};">${ratingLabel} (${rating}/5)</span></td>
  </tr>`;
}

export function generateInspectionPdfHtml(report: InspectionData): string {
  const dateStr = new Date(report.createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  const ratings = (report.conditionRatings || {}) as ConditionRatings;
  const ratingEntries = Object.entries(ratings).filter(([_, v]) => v !== undefined && v !== null);
  const avgRating = ratingEntries.length > 0
    ? (ratingEntries.reduce((sum, [_, v]) => sum + (v || 0), 0) / ratingEntries.length).toFixed(1)
    : "N/A";

  const overallColor = report.overallRating === "good" ? "#15803d" :
    report.overallRating === "fair" ? "#d97706" :
    report.overallRating === "poor" ? "#dc2626" : "#4472C4";

  const overallBg = report.overallRating === "good" ? "#f0fdf4" :
    report.overallRating === "fair" ? "#fef3c7" :
    report.overallRating === "poor" ? "#fef2f2" : "#E8EFF7";

  const overallLabel = report.overallRating
    ? report.overallRating.charAt(0).toUpperCase() + report.overallRating.slice(1)
    : "Pending";

  const reportId = report.shareId ? `RPT-${report.shareId.toUpperCase().slice(0, 8)}` : "RPT-DRAFT";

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
  .pdf-header { text-align: center; margin-bottom: 6px; }
  .pdf-header img { height: 80px; width: auto; margin-bottom: 8px; }
  .pdf-title { font-size: 24px; font-weight: 800; color: #2B5797; letter-spacing: 0.5px; margin-bottom: 4px; }
  .pdf-subtitle { font-size: 12px; color: #666; margin-bottom: 8px; }
  .blue-rule { height: 3px; background: #2B5797; border: none; margin-bottom: 18px; }

  .info-box { display: flex; gap: 0; border: 1px solid #ddd; border-radius: 4px; overflow: hidden; margin-bottom: 20px; }
  .info-col { flex: 1; padding: 12px 16px; background: #f9fafb; }
  .info-col + .info-col { border-left: 1px solid #ddd; }
  .info-heading { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #2B5797; margin-bottom: 6px; }
  .info-line { font-size: 11px; color: #333; line-height: 1.6; }
  .info-line strong { color: #111; }

  .section-title { font-size: 16px; font-weight: 700; color: #2B5797; margin: 22px 0 4px; }
  .section-rule { height: 2px; background: #2B5797; border: none; margin-bottom: 12px; }

  .system-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  .system-table td { padding: 6px 12px; border-bottom: 1px solid #e5e7eb; font-size: 11px; }
  .system-table td:first-child { font-weight: 600; color: #555; width: 40%; }

  .ratings-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  .ratings-table th { padding: 8px 12px; text-align: left; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: white; background: #4472C4; }
  .ratings-table td { border-bottom: 1px solid #e5e7eb; }
  .ratings-table tr:nth-child(even) td { background: #f9fafb; }

  .overall-box { background: ${overallBg}; border: 2px solid ${overallColor}; border-radius: 8px; padding: 16px; margin-bottom: 20px; text-align: center; }
  .overall-label { font-size: 13px; font-weight: 700; color: ${overallColor}; text-transform: uppercase; letter-spacing: 1px; }
  .overall-score { font-size: 36px; font-weight: 800; color: ${overallColor}; margin: 4px 0; }
  .overall-desc { font-size: 11px; color: #555; }

  .analysis-box { background: #f9fafb; border: 1px solid #e5e7eb; border-left: 4px solid #2B5797; border-radius: 4px; padding: 14px 16px; margin-bottom: 16px; }
  .analysis-title { font-size: 12px; font-weight: 700; color: #2B5797; margin-bottom: 6px; }
  .analysis-text { font-size: 11px; color: #444; line-height: 1.65; white-space: pre-wrap; }

  .cta-box { background: #2B5797; color: white; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; }
  .cta-title { font-size: 16px; font-weight: 700; margin-bottom: 6px; }
  .cta-text { font-size: 12px; opacity: 0.9; }

  .pdf-footer { text-align: center; font-size: 10px; color: #999; border-top: 1px solid #e5e7eb; padding-top: 10px; margin-top: 24px; }
  .no-break { page-break-inside: avoid; }
</style>
</head>
<body>

  <div class="pdf-header">
    <img src="${LOGO_URL}" alt="Polar Air">
    <div class="pdf-title">HVAC System Evaluation Report</div>
    <div class="pdf-subtitle">Polar Air &bull; ROC 359982 &bull; (480) 788-1624</div>
  </div>
  <hr class="blue-rule">

  <div class="info-box">
    <div class="info-col">
      <div class="info-heading">Property Information</div>
      <div class="info-line"><strong>Client:</strong> ${esc(report.customerName)}</div>
      <div class="info-line"><strong>Address:</strong> ${esc(report.customerAddress)}</div>
      ${report.customerPhone ? `<div class="info-line"><strong>Phone:</strong> ${esc(report.customerPhone)}</div>` : ""}
      ${report.propertyType ? `<div class="info-line"><strong>Property Type:</strong> ${esc(report.propertyType)}</div>` : ""}
    </div>
    <div class="info-col">
      <div class="info-heading">Report Details</div>
      <div class="info-line"><strong>Date:</strong> ${dateStr}</div>
      <div class="info-line"><strong>Inspected By:</strong> Polar Air</div>
      <div class="info-line"><strong>Report ID:</strong> ${reportId}</div>
    </div>
  </div>

  <div class="section-title">System Information</div>
  <hr class="section-rule">
  <table class="system-table">
    <tr><td>Brand / Manufacturer</td><td>${esc(report.systemBrand)}</td></tr>
    <tr><td>Model Number</td><td>${esc(report.systemModel)}</td></tr>
    <tr><td>Serial Number</td><td>${esc(report.systemSerial)}</td></tr>
    <tr><td>System Type</td><td>${esc(report.systemType)}</td></tr>
    <tr><td>Approximate Age</td><td>${esc(report.systemAge)}</td></tr>
    <tr><td>Tonnage / Capacity</td><td>${report.systemTonnage ? `${esc(report.systemTonnage)} Tons` : "—"}</td></tr>
    <tr><td>Refrigerant Type</td><td>${esc(report.refrigerantType)}</td></tr>
    <tr><td>System Location</td><td>${esc(report.systemLocation)}</td></tr>
  </table>

  <div class="section-title">Component Condition Ratings</div>
  <hr class="section-rule">

  ${ratingEntries.length > 0 ? `
  <table class="ratings-table">
    <tr><th>Component</th><th>Rating</th><th>Condition</th></tr>
    ${ratingEntries.map(([key, val]) => renderRatingRow(key, val || 0)).join("\n")}
  </table>
  ` : "<p style='color:#666;margin-bottom:16px;'>No component ratings recorded.</p>"}

  <div class="overall-box no-break">
    <div class="overall-label">Overall System Assessment</div>
    <div class="overall-score">${avgRating}/5 &mdash; ${overallLabel}</div>
    ${report.overallNotes ? `<div class="overall-desc">${esc(report.overallNotes)}</div>` : ""}
  </div>

  ${report.aiAnalysis ? `
  <div class="section-title">Professional Analysis</div>
  <hr class="section-rule">
  <div class="analysis-box no-break">
    <div class="analysis-title">System Analysis</div>
    <div class="analysis-text">${esc(report.aiAnalysis)}</div>
  </div>
  ` : ""}

  ${report.aiRecommendations ? `
  <div class="analysis-box no-break" style="border-left-color:#15803d;">
    <div class="analysis-title" style="color:#15803d;">Recommendations</div>
    <div class="analysis-text">${esc(report.aiRecommendations)}</div>
  </div>
  ` : ""}

  <div class="cta-box no-break">
    <div class="cta-title">Ready to Upgrade?</div>
    <div class="cta-text">
      Based on this evaluation, we can provide a detailed replacement estimate with Good, Better, and Best options tailored to your home.<br>
      Contact us at <strong>(480) 788-1624</strong> to discuss your options.
    </div>
  </div>

  <div class="pdf-footer">
    Polar Air &nbsp;|&nbsp; ROC 359982 &nbsp;|&nbsp; (480) 788-1624
  </div>

</body>
</html>`;
}
