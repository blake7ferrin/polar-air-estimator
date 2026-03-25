/**
 * Shared PDF Styles — matches the Polar Air reference PDF format.
 * Logo + company info on left, doc type on right, blue accent rule,
 * navy section banners, gray customer info box, professional tables,
 * amber exclusions box, dual signature block, branded footer.
 */

// Logo URLs
const LOGO_DARK_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-dark_c4997d22.png";
const LOGO_WHITE_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-white_32c13ae4.png";

// ─── Brand Colors (from reference PDFs) ─────────────────────────
const NAVY_BANNER = "#2d3748";       // Dark slate for section banners
const BLUE_ACCENT = "#4a7fb5";       // Steel blue for labels, accent rule, sub-headers
const TEXT_DARK = "#333333";          // Primary body text
const TEXT_BODY = "#444444";          // Secondary body text
const TEXT_MUTED = "#6b7280";         // Muted/gray text
const BORDER_LIGHT = "#e0e0e0";      // Light borders
const BG_GRAY = "#f5f5f5";           // Gray info boxes
const BG_WHITE = "#ffffff";
const AMBER_BORDER = "#d4a843";      // Gold/amber for exclusions
const AMBER_BG = "#fef9e7";          // Cream background for exclusions
const AMBER_TEXT = "#92400e";         // Dark amber text
const STATUS_RED = "#dc3545";
const STATUS_AMBER = "#f0ad4e";
const STATUS_GREEN = "#28a745";

// ─── Helpers ─────────────────────────────────────────────────────
export function esc(s: string | null | undefined): string {
  return (s || "\u2014").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/'/g, "&#x27;");
}

export function escNl(s: string | null | undefined): string {
  return esc(s).replace(/\n/g, "<br>");
}

export function formatDate(d: Date): string {
  return new Date(d).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });
}

export function formatCurrency(n: number): string {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatCurrencyWhole(n: number): string {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

// ─── Shared CSS ──────────────────────────────────────────────────
export const PDF_CSS = `
  @page { size: letter; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif;
    color: ${TEXT_DARK};
    font-size: 11px;
    line-height: 1.55;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page-wrap {
    padding: 0 44px 40px;
  }

  /* ── HEADER ── */
  .header {
    padding: 28px 44px 0;
    margin-bottom: 0;
  }
  .header-inner {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .header-left {
    display: flex;
    align-items: flex-start;
    gap: 16px;
  }
  .header-left img {
    height: 70px;
    width: auto;
  }
  .header-company {
    padding-top: 4px;
  }
  .header-company .company-name {
    font-size: 18px;
    font-weight: 800;
    color: ${TEXT_DARK};
    letter-spacing: 0.5px;
    margin-bottom: 2px;
  }
  .header-company .company-detail {
    font-size: 10px;
    color: ${TEXT_BODY};
    line-height: 1.6;
  }
  .header-right {
    text-align: right;
    padding-top: 4px;
  }
  .header-right .doc-type {
    font-size: 28px;
    font-weight: 800;
    color: ${TEXT_DARK};
    letter-spacing: 0.5px;
    line-height: 1.1;
  }
  .header-right .doc-date {
    font-size: 11px;
    color: ${TEXT_MUTED};
    margin-top: 4px;
    font-style: italic;
  }
  .accent-rule {
    height: 3px;
    background: ${BLUE_ACCENT};
    margin: 16px 0 24px;
    border: none;
  }

  /* ── CUSTOMER INFO BOX ── */
  .customer-box {
    background: ${BG_GRAY};
    border-radius: 4px;
    padding: 20px 24px;
    margin-bottom: 24px;
    display: flex;
    gap: 0;
  }
  .customer-box .cbox-col {
    flex: 1;
    padding: 0 16px;
  }
  .customer-box .cbox-col:first-child {
    padding-left: 0;
  }
  .customer-box .cbox-col:last-child {
    padding-right: 0;
  }
  .customer-box .cbox-col + .cbox-col {
    border-left: 1px solid ${BORDER_LIGHT};
  }
  .cbox-label {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1.5px;
    color: ${BLUE_ACCENT};
    margin-bottom: 6px;
  }
  .cbox-name {
    font-size: 13px;
    font-weight: 700;
    color: ${TEXT_DARK};
    margin-bottom: 2px;
    font-style: italic;
  }
  .cbox-detail {
    font-size: 10.5px;
    color: ${TEXT_BODY};
    line-height: 1.6;
    font-style: italic;
  }

  /* ── NAVY SECTION BANNERS ── */
  .navy-banner {
    background: ${NAVY_BANNER};
    color: white;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    padding: 10px 18px;
    border-radius: 4px;
    margin: 28px 0 16px;
    page-break-after: avoid;
  }

  /* ── LEGACY section-header (kept for backward compat with other templates) ── */
  .section-header {
    background: ${NAVY_BANNER};
    color: white;
    border-radius: 4px;
    padding: 10px 18px;
    margin: 28px 0 16px;
    page-break-after: avoid;
    border-left: none;
  }
  .section-header h2 {
    font-size: 12px;
    font-weight: 700;
    color: white;
    text-transform: uppercase;
    letter-spacing: 0.8px;
  }
  .section-header-amber {
    background: ${AMBER_BG};
    border: 2px solid ${AMBER_BORDER};
  }
  .section-header-amber h2 {
    color: ${AMBER_TEXT};
  }

  /* ── BLUE SUB-SECTION HEADERS ── */
  .blue-subheader {
    font-size: 12px;
    font-weight: 700;
    color: ${BLUE_ACCENT};
    margin: 18px 0 8px;
    padding-top: 8px;
  }
  .blue-subheader-bordered {
    border-top: 1px solid ${BORDER_LIGHT};
    padding-top: 16px;
    margin-top: 24px;
  }

  /* ── INFO ROW (two-column) ── */
  .info-row {
    display: flex;
    gap: 0;
    background: ${BG_GRAY};
    border-radius: 4px;
    margin-bottom: 16px;
    font-size: 11px;
  }
  .info-row .col {
    flex: 1;
    padding: 10px 16px;
  }
  .info-row .col + .col {
    border-left: 1px solid ${BORDER_LIGHT};
  }
  .info-row .col-label {
    font-weight: 700;
    color: ${TEXT_DARK};
  }
  .info-row .col-value {
    color: ${TEXT_BODY};
  }

  /* ── INTRO PARAGRAPH ── */
  .intro-paragraph {
    font-size: 11px;
    color: ${TEXT_BODY};
    line-height: 1.65;
    margin-bottom: 20px;
  }

  /* ── PRICING TABLE ── */
  .pricing-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 8px;
    font-size: 11px;
  }
  .pricing-table thead th {
    background: ${NAVY_BANNER};
    color: white;
    font-weight: 700;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 10px 14px;
    text-align: left;
  }
  .pricing-table thead th:nth-child(2) { text-align: center; }
  .pricing-table thead th:nth-child(3),
  .pricing-table thead th:nth-child(4) { text-align: right; }
  .pricing-table tbody td {
    padding: 10px 14px;
    border-bottom: 1px solid #eee;
    color: ${TEXT_DARK};
  }
  .pricing-table tbody tr:nth-child(even) td {
    background: #fafbfc;
  }
  .pricing-table tbody td:nth-child(2) { text-align: center; }
  .pricing-table tbody td:nth-child(3),
  .pricing-table tbody td:nth-child(4) { text-align: right; }
  .pricing-table tfoot td {
    background: ${NAVY_BANNER};
    color: white;
    font-weight: 700;
    padding: 10px 14px;
    font-size: 13px;
  }
  .pricing-table tfoot td:last-child { text-align: right; }

  /* ── EQUIPMENT CARD (centered, bordered) ── */
  .equip-card {
    border: 2px solid ${BORDER_LIGHT};
    border-radius: 8px;
    max-width: 480px;
    margin: 16px auto 20px;
    overflow: hidden;
    page-break-inside: avoid;
  }
  .equip-card-title {
    text-align: center;
    font-size: 14px;
    font-weight: 800;
    color: ${TEXT_DARK};
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 16px 20px 4px;
  }
  .equip-card-subtitle {
    text-align: center;
    font-size: 10.5px;
    color: ${TEXT_MUTED};
    padding: 0 20px 12px;
  }
  .equip-card-body {
    padding: 0 20px 4px;
    font-size: 11px;
    color: ${TEXT_BODY};
    line-height: 1.6;
  }
  .equip-card-body .spec-row {
    padding: 6px 0;
    border-bottom: 1px solid #eee;
  }
  .equip-card-body .spec-row:last-child {
    border-bottom: none;
  }
  .equip-card-body .spec-label {
    font-weight: 700;
    color: ${BLUE_ACCENT};
    font-style: italic;
  }
  .equip-card-price {
    text-align: center;
    padding: 14px 20px 18px;
    border-top: 2px solid ${BORDER_LIGHT};
    background: #fafbfc;
  }
  .equip-card-price .price-label {
    font-size: 10px;
    color: ${TEXT_MUTED};
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 2px;
  }
  .equip-card-price .price-value {
    font-size: 28px;
    font-weight: 800;
    color: ${TEXT_DARK};
  }

  /* ── OPTION CARDS (for Good/Better/Best replacement estimates) ── */
  .option-card {
    border: 2px solid ${BORDER_LIGHT};
    border-radius: 8px;
    overflow: hidden;
    margin-bottom: 16px;
    page-break-inside: avoid;
  }
  .option-card-rec {
    border-color: ${AMBER_BORDER};
  }
  .option-card-header {
    background: ${BG_GRAY};
    padding: 12px 18px;
    border-bottom: 1px solid ${BORDER_LIGHT};
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .option-card-body {
    padding: 16px 18px;
  }
  .option-badge {
    display: inline-block;
    font-size: 10px;
    font-weight: 700;
    padding: 3px 12px;
    border-radius: 4px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .badge-good { background: #e5e7eb; color: #6b7280; }
  .badge-better { background: #dbeafe; color: #2563eb; }
  .badge-best { background: #fef3c7; color: #d97706; }
  .badge-rec {
    display: inline-block;
    background: ${AMBER_BORDER};
    color: white;
    font-size: 9px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 3px;
    margin-left: 8px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .badge-not-rec {
    display: inline-block;
    background: #9ca3af;
    color: white;
    font-size: 9px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 3px;
    margin-left: 8px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .badge-selected {
    display: inline-block;
    background: #059669;
    color: white;
    font-size: 9px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 3px;
    margin-left: 8px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .option-price {
    font-size: 22px;
    font-weight: 800;
    color: ${TEXT_DARK};
  }

  /* ── SCOPE LIST ── */
  .scope-text {
    font-size: 11px;
    color: ${TEXT_BODY};
    line-height: 1.65;
    margin-bottom: 16px;
  }
  .scope-subhead {
    font-size: 12px;
    font-weight: 700;
    color: ${BLUE_ACCENT};
    margin: 16px 0 8px;
  }
  .scope-list {
    padding-left: 24px;
    margin-bottom: 12px;
  }
  .scope-list li {
    font-size: 11px;
    color: ${TEXT_BODY};
    line-height: 1.7;
    margin-bottom: 3px;
    padding-bottom: 3px;
    border-bottom: 1px solid #f0f0f0;
  }
  .scope-list li:last-child {
    border-bottom: none;
  }

  /* ── EXCLUSIONS BOX ── */
  .exclusions-box {
    background: ${AMBER_BG};
    border: 2px solid ${AMBER_BORDER};
    border-radius: 6px;
    padding: 18px 22px;
    margin-bottom: 20px;
  }
  .exclusions-box .excl-title {
    font-size: 11px;
    font-weight: 700;
    color: ${AMBER_TEXT};
    margin-bottom: 10px;
  }
  .exclusions-box .excl-list {
    padding-left: 20px;
    margin: 0;
  }
  .exclusions-box .excl-list li {
    font-size: 10.5px;
    color: ${AMBER_TEXT};
    line-height: 1.7;
    margin-bottom: 2px;
  }

  /* ── DISCLAIMER BOX ── */
  .disclaimer-box {
    background: ${AMBER_BG};
    border: 2px solid ${AMBER_BORDER};
    border-radius: 6px;
    padding: 18px 22px;
    margin: 24px 0 20px;
    page-break-inside: avoid;
  }
  .disclaimer-box .disc-title {
    font-size: 11px;
    font-weight: 700;
    color: ${AMBER_TEXT};
    margin-bottom: 8px;
  }
  .disclaimer-box .disc-text {
    font-size: 10.5px;
    color: ${TEXT_BODY};
    line-height: 1.65;
  }

  /* ── SIGNATURE BLOCK ── */
  .sig-block {
    margin-top: 36px;
    page-break-inside: avoid;
  }
  .sig-grid {
    display: flex;
    gap: 60px;
  }
  .sig-col {
    flex: 1;
  }
  .sig-line {
    border-bottom: 1px solid ${TEXT_DARK};
    height: 32px;
    margin-bottom: 4px;
  }
  .sig-label {
    font-size: 10px;
    color: ${TEXT_BODY};
  }
  .sig-label-italic {
    font-style: italic;
    color: ${AMBER_BORDER};
  }

  /* ── FOOTER ── */
  .pdf-footer {
    border-top: 1px solid ${BORDER_LIGHT};
    padding-top: 14px;
    margin-top: 36px;
    text-align: center;
  }
  .pdf-footer .footer-line {
    font-size: 10px;
    color: ${TEXT_MUTED};
  }

  /* ── CALLOUT BOXES ── */
  .callout {
    border: 2px solid ${BORDER_LIGHT};
    background: ${BG_GRAY};
    border-radius: 6px;
    padding: 14px 18px;
    margin-bottom: 16px;
    page-break-inside: avoid;
  }
  .callout-green {
    border-color: #15803d;
    background: #f0fdf4;
  }
  .callout-amber {
    border-color: ${AMBER_BORDER};
    background: ${AMBER_BG};
  }
  .callout-red {
    border-color: ${STATUS_RED};
    background: #fef2f2;
  }
  .callout .callout-title {
    font-size: 12px;
    font-weight: 700;
    color: ${TEXT_DARK};
    margin-bottom: 4px;
  }
  .callout .callout-text {
    font-size: 11px;
    color: ${TEXT_BODY};
    line-height: 1.6;
  }

  /* ── DATA TABLE (generic two-col key-value) ── */
  .data-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
    font-size: 11px;
  }
  .data-table td {
    padding: 8px 14px;
    border-bottom: 1px solid #eee;
  }
  .data-table td:first-child {
    font-weight: 600;
    color: ${TEXT_MUTED};
    width: 40%;
  }
  .data-table td:last-child {
    color: ${TEXT_DARK};
  }
  .data-table tr:nth-child(even) td {
    background: #fafbfc;
  }

  /* ── EQUIPMENT GRID (two-column for hail inspection) ── */
  .equip-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 32px;
    margin-bottom: 16px;
  }
  .equip-grid .eg-row {
    display: flex;
    justify-content: space-between;
    padding: 7px 0;
    border-bottom: 1px solid #eee;
    font-size: 11px;
  }
  .equip-grid .eg-label {
    font-weight: 700;
    color: ${TEXT_DARK};
  }
  .equip-grid .eg-value {
    color: ${TEXT_BODY};
  }

  /* ── RATINGS/MEASUREMENTS TABLE ── */
  .ratings-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
    font-size: 11px;
  }
  .ratings-table th {
    background: ${NAVY_BANNER};
    color: white;
    font-weight: 700;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 10px 14px;
    text-align: left;
  }
  .ratings-table td {
    padding: 8px 14px;
    border-bottom: 1px solid #eee;
  }
  .ratings-table tr:nth-child(even) td {
    background: #fafbfc;
  }
  .status-ok { color: ${STATUS_GREEN}; font-weight: 700; }
  .status-elevated { color: ${STATUS_RED}; font-weight: 700; }
  .status-low { color: ${STATUS_AMBER}; font-weight: 700; }
  .status-critical { color: ${STATUS_RED}; font-weight: 800; text-decoration: underline; }

  /* ── NUMBERED LIST ── */
  .numbered-list {
    padding-left: 24px;
    margin-bottom: 16px;
    counter-reset: item;
    list-style-type: none;
  }
  .numbered-list li {
    font-size: 11px;
    color: ${TEXT_BODY};
    line-height: 1.7;
    margin-bottom: 8px;
    counter-increment: item;
    position: relative;
    padding-left: 8px;
  }
  .numbered-list li::before {
    content: counter(item) ".";
    position: absolute;
    left: -24px;
    font-weight: 700;
    color: ${TEXT_DARK};
  }

  /* ── MISC ── */
  .no-break { page-break-inside: avoid; }
  .page-break { page-break-before: always; }
  .mb-0 { margin-bottom: 0; }
  .mt-0 { margin-top: 0; }
  .text-center { text-align: center; }
`;

// ─── Reusable HTML Blocks ────────────────────────────────────────

export function pdfHeader(dateStr: string, docType?: string): string {
  return `
  <div class="header">
    <div class="header-inner">
      <div class="header-left">
        <img src="${LOGO_DARK_URL}" alt="Polar Air" />
        <div class="header-company">
          <div class="company-name">POLAR AIR</div>
          <div class="company-detail">Blake Ferrin, Owner</div>
          <div class="company-detail">1710 E Germann Rd, Chandler, AZ 85286</div>
          <div class="company-detail">(480) 788-1624 | blake@polarservicesaz.com</div>
          <div class="company-detail">ROC #359982</div>
        </div>
      </div>
      <div class="header-right">
        ${docType ? `<div class="doc-type">${docType}</div>` : ""}
        <div class="doc-date">${dateStr}</div>
      </div>
    </div>
    <hr class="accent-rule" />
  </div>`;
}

export function pdfDocTitle(title: string, subtitle?: string): string {
  // For backward compatibility — now the doc type is in the header.
  // This renders a centered title only if called without docType in pdfHeader.
  return `
  <div style="text-align:center; margin-bottom:6px;">
    <div style="font-size:20px; font-weight:700; color:${TEXT_DARK}; margin-bottom:4px;">${title}</div>
    ${subtitle ? `<div style="font-size:11px; color:${TEXT_MUTED};">${subtitle}</div>` : ""}
  </div>`;
}

export function pdfPreparedFor(data: {
  name: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}, rightColumn?: { label: string; lines: string[] }): string {
  return `
  <div class="customer-box">
    <div class="cbox-col">
      <div class="cbox-label">Prepared For</div>
      <div class="cbox-name">${esc(data.name)}</div>
      ${data.address ? `<div class="cbox-detail">${esc(data.address)}</div>` : ""}
      ${data.phone ? `<div class="cbox-detail">${esc(data.phone)}</div>` : ""}
      ${data.email ? `<div class="cbox-detail">${esc(data.email)}</div>` : ""}
    </div>
    ${rightColumn ? `
    <div class="cbox-col">
      <div class="cbox-label">${esc(rightColumn.label)}</div>
      ${rightColumn.lines.map(l => `<div class="cbox-detail">${esc(l)}</div>`).join("")}
    </div>` : ""}
  </div>`;
}

/** Full-width navy banner section header (matches reference PDFs) */
export function pdfSectionHeader(title: string, amber = false): string {
  if (amber) {
    return `<div class="section-header section-header-amber"><h2>${title}</h2></div>`;
  }
  return `<div class="section-header"><h2>${title}</h2></div>`;
}

/** Navy banner (alias for pdfSectionHeader, for new templates) */
export function pdfNavyBanner(title: string): string {
  return `<div class="navy-banner">${title}</div>`;
}

/** Blue sub-section header */
export function pdfBlueSubheader(title: string, bordered = false): string {
  return `<div class="blue-subheader ${bordered ? "blue-subheader-bordered" : ""}">${title}</div>`;
}

export function pdfPricingTable(items: Array<{ description: string; qty: number; unitPrice: number; total: number }>, totalAmount: number): string {
  const rows = items.map((item, i) => `
    <tr>
      <td>${esc(item.description)}</td>
      <td>${item.qty}</td>
      <td>${formatCurrency(item.unitPrice)}</td>
      <td>${formatCurrency(item.total)}</td>
    </tr>`).join("");

  return `
  <table class="pricing-table">
    <thead>
      <tr>
        <th>Description</th>
        <th>Qty</th>
        <th>Unit Price</th>
        <th>Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr>
        <td colspan="3">Total</td>
        <td>${formatCurrency(totalAmount)}</td>
      </tr>
    </tfoot>
  </table>`;
}

export function pdfExclusionsBox(items: string[]): string {
  if (items.length === 0) return "";
  return `
  <div class="exclusions-box">
    <div class="excl-title">Exclusions \u2014 the following are NOT included in this estimate:</div>
    <ul class="excl-list">
      ${items.map(item => `<li>${esc(item)}</li>`).join("")}
    </ul>
  </div>`;
}

export function pdfAuthBlock(customerName: string | null): string {
  return `
  <div class="sig-block">
    <div class="sig-grid">
      <div class="sig-col">
        <div class="sig-line"></div>
        <div class="sig-label">Blake Ferrin, Polar Air \u2014 Date</div>
      </div>
      <div class="sig-col">
        <div class="sig-line"></div>
        <div class="sig-label"><span class="sig-label-italic">${esc(customerName)}</span>, Owner \u2014 Date</div>
      </div>
    </div>
  </div>`;
}

export function pdfFooter(): string {
  return `
  <div class="pdf-footer">
    <div class="footer-line">Polar Air | 1710 E Germann Rd, Chandler, AZ 85286 | (480) 788-1624 | ROC #359982</div>
  </div>`;
}

export function pdfWrap(css: string, body: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>${css}</style>
</head>
<body>
${body}
</body>
</html>`;
}
