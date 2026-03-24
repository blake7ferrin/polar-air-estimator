/**
 * Shared PDF Styles — matches the Polar Air reference estimate format.
 * Dark navy header band, blue section headers, professional pricing tables,
 * amber exclusions box, signature block, and branded footer.
 */

// White logo on transparent background for the dark header band
const LOGO_WHITE_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-white_32c13ae4.png";

// ─── Brand Colors ────────────────────────────────────────────────
const NAVY = "#3D5A80";
const NAVY_DARK = "#2C4A6E";
const BLUE_ACCENT = "#4A6B8A";
const TEXT_DARK = "#2C3E50";
const TEXT_BODY = "#444444";
const TEXT_MUTED = "#6B7280";
const BORDER_LIGHT = "#E0E0E0";
const BG_LIGHT = "#F5F7FA";
const BG_WHITE = "#FFFFFF";
const AMBER_BORDER = "#D4A843";
const AMBER_BG = "#FFF8E7";
const AMBER_TEXT = "#92400E";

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
    padding: 0 50px 40px;
  }

  /* ── HEADER BAND ── */
  .header-band {
    background: ${NAVY};
    padding: 20px 50px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 30px;
  }
  .header-band img {
    height: 60px;
    width: auto;
  }
  .header-right {
    text-align: right;
    color: white;
    font-size: 11px;
    line-height: 1.6;
  }
  .header-right .roc { font-weight: 400; }
  .header-right .date { font-weight: 600; }

  /* ── DOCUMENT TITLE ── */
  .doc-title {
    text-align: center;
    margin-bottom: 6px;
  }
  .doc-title h1 {
    font-size: 22px;
    font-weight: 700;
    color: ${TEXT_DARK};
    margin-bottom: 4px;
  }
  .doc-title .subtitle {
    font-size: 11px;
    color: ${TEXT_MUTED};
  }

  /* ── PREPARED FOR BOX ── */
  .prepared-for {
    border: 1px solid ${BORDER_LIGHT};
    border-radius: 4px;
    padding: 16px 20px;
    margin-bottom: 28px;
    background: ${BG_WHITE};
  }
  .prepared-for .label {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1.5px;
    color: ${BLUE_ACCENT};
    margin-bottom: 6px;
  }
  .prepared-for .name {
    font-size: 14px;
    font-weight: 700;
    color: ${TEXT_DARK};
    margin-bottom: 2px;
  }
  .prepared-for .detail {
    font-size: 11px;
    color: ${TEXT_BODY};
    line-height: 1.6;
  }

  /* ── SECTION HEADERS ── */
  .section-header {
    display: flex;
    align-items: center;
    background: ${BG_LIGHT};
    border-left: 4px solid ${NAVY};
    padding: 10px 16px;
    margin: 28px 0 16px;
    page-break-after: avoid;
  }
  .section-header h2 {
    font-size: 13px;
    font-weight: 700;
    color: ${TEXT_DARK};
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .section-header-amber {
    border-left-color: ${AMBER_BORDER};
  }
  .section-header-amber h2 {
    color: ${AMBER_TEXT};
  }

  /* ── INFO ROW (two-column) ── */
  .info-row {
    display: flex;
    gap: 0;
    background: ${BG_LIGHT};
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

  /* ── PRICING TABLE ── */
  .pricing-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 8px;
    font-size: 11px;
  }
  .pricing-table thead th {
    background: ${NAVY};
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
    border-bottom: 1px solid #EEE;
    color: ${TEXT_DARK};
  }
  .pricing-table tbody tr:nth-child(even) td {
    background: #FAFBFC;
  }
  .pricing-table tbody td:nth-child(2) { text-align: center; }
  .pricing-table tbody td:nth-child(3),
  .pricing-table tbody td:nth-child(4) { text-align: right; }
  .pricing-table tfoot td {
    background: ${NAVY};
    color: white;
    font-weight: 700;
    padding: 10px 14px;
    font-size: 13px;
  }
  .pricing-table tfoot td:last-child { text-align: right; }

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
    color: ${TEXT_DARK};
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
  }

  /* ── EXCLUSIONS BOX ── */
  .exclusions-box {
    background: ${AMBER_BG};
    border-radius: 4px;
    padding: 16px 20px;
    margin-bottom: 20px;
    columns: 2;
    column-gap: 24px;
  }
  .exclusions-box .item {
    font-size: 11px;
    color: ${AMBER_TEXT};
    line-height: 1.7;
    break-inside: avoid;
  }

  /* ── AUTHORIZATION / SIGNATURE ── */
  .auth-intro {
    font-size: 11px;
    color: ${TEXT_BODY};
    font-style: italic;
    margin-bottom: 16px;
    line-height: 1.5;
  }
  .auth-box {
    border: 1px solid ${BORDER_LIGHT};
    border-radius: 4px;
    padding: 20px 24px;
    margin-bottom: 24px;
    page-break-inside: avoid;
  }
  .auth-box .auth-title {
    font-size: 12px;
    font-weight: 700;
    color: ${TEXT_DARK};
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding-bottom: 10px;
    border-bottom: 1px solid ${BORDER_LIGHT};
    margin-bottom: 24px;
  }
  .sig-grid {
    display: flex;
    gap: 40px;
    margin-bottom: 10px;
  }
  .sig-col {
    flex: 1;
  }
  .sig-line {
    border-bottom: 1px solid ${TEXT_DARK};
    height: 28px;
    margin-bottom: 4px;
  }
  .sig-label {
    font-size: 9px;
    color: ${TEXT_MUTED};
  }
  .sig-disclaimer {
    font-size: 9px;
    color: ${TEXT_MUTED};
    font-style: italic;
    margin-top: 8px;
  }

  /* ── FOOTER ── */
  .pdf-footer {
    border-top: 1px solid ${BORDER_LIGHT};
    padding-top: 12px;
    margin-top: 30px;
    text-align: center;
  }
  .pdf-footer .footer-line {
    font-size: 10px;
    color: ${TEXT_MUTED};
    margin-bottom: 4px;
  }
  .pdf-footer .footer-disclaimer {
    font-size: 9px;
    color: #999;
    line-height: 1.5;
    max-width: 540px;
    margin: 0 auto;
  }

  /* ── CALLOUT BOXES ── */
  .callout {
    border-left: 4px solid ${NAVY};
    background: ${BG_LIGHT};
    border-radius: 0 4px 4px 0;
    padding: 14px 18px;
    margin-bottom: 16px;
    page-break-inside: avoid;
  }
  .callout-green {
    border-left-color: #15803d;
    background: #f0fdf4;
  }
  .callout-amber {
    border-left-color: ${AMBER_BORDER};
    background: ${AMBER_BG};
  }
  .callout-red {
    border-left-color: #dc2626;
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

  /* ── OPTION CARDS (for Good/Better/Best) ── */
  .option-card {
    border: 1px solid ${BORDER_LIGHT};
    border-radius: 6px;
    overflow: hidden;
    margin-bottom: 16px;
    page-break-inside: avoid;
  }
  .option-card-header {
    background: ${BG_LIGHT};
    padding: 10px 16px;
    border-bottom: 1px solid ${BORDER_LIGHT};
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .option-card-body {
    padding: 14px 16px;
  }
  .option-badge {
    display: inline-block;
    font-size: 10px;
    font-weight: 700;
    padding: 3px 10px;
    border-radius: 4px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .badge-good { background: #f3f4f6; color: #6b7280; }
  .badge-better { background: #E8EFF7; color: ${NAVY}; }
  .badge-best { background: #fef3c7; color: #d97706; }
  .badge-rec { background: ${NAVY}; color: white; font-size: 8px; padding: 2px 8px; border-radius: 3px; margin-left: 6px; }
  .badge-selected { background: #059669; color: white; font-size: 8px; padding: 2px 8px; border-radius: 3px; margin-left: 6px; }
  .option-price {
    font-size: 20px;
    font-weight: 800;
    color: ${NAVY};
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
    border-bottom: 1px solid #EEE;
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
    background: #FAFBFC;
  }

  /* ── RATINGS TABLE ── */
  .ratings-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 16px;
    font-size: 11px;
  }
  .ratings-table th {
    background: ${NAVY};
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
    border-bottom: 1px solid #EEE;
  }
  .ratings-table tr:nth-child(even) td {
    background: #FAFBFC;
  }

  /* ── MISC ── */
  .no-break { page-break-inside: avoid; }
  .page-break { page-break-before: always; }
  .mb-0 { margin-bottom: 0; }
  .mt-0 { margin-top: 0; }
  .text-center { text-align: center; }
`;

// ─── Reusable HTML Blocks ────────────────────────────────────────

export function pdfHeader(dateStr: string): string {
  return `
  <div class="header-band">
    <img src="${LOGO_WHITE_URL}" alt="Polar Air" />
    <div class="header-right">
      <div class="roc">ROC# 359982</div>
      <div class="roc">(480) 788-1624</div>
      <div class="date">${dateStr}</div>
    </div>
  </div>`;
}

export function pdfDocTitle(title: string, subtitle?: string): string {
  return `
  <div class="doc-title">
    <h1>${title}</h1>
    ${subtitle ? `<div class="subtitle">${subtitle}</div>` : ""}
  </div>`;
}

export function pdfPreparedFor(data: {
  name: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}): string {
  return `
  <div class="prepared-for">
    <div class="label">Prepared For</div>
    <div class="name">${esc(data.name)}</div>
    ${data.address ? `<div class="detail">${esc(data.address)}</div>` : ""}
    ${data.phone ? `<div class="detail">${esc(data.phone)}</div>` : ""}
    ${data.email ? `<div class="detail">${esc(data.email)}</div>` : ""}
  </div>`;
}

export function pdfSectionHeader(title: string, amber = false): string {
  return `
  <div class="section-header ${amber ? "section-header-amber" : ""}">
    <h2>${title}</h2>
  </div>`;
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
    ${items.map(item => `<div class="item">${esc(item)}</div>`).join("")}
  </div>`;
}

export function pdfAuthBlock(customerName: string | null): string {
  return `
  <div class="auth-intro">
    This estimate is valid for 30 days from the date of issue. To authorize this work, please sign below and return a copy to Polar Air.
  </div>
  <div class="auth-box">
    <div class="auth-title">Authorization &amp; Acceptance</div>
    <div class="sig-grid">
      <div class="sig-col">
        <div class="sig-line"></div>
        <div class="sig-label">Customer Signature</div>
      </div>
      <div class="sig-col">
        <div class="sig-line"></div>
        <div class="sig-label">Date</div>
      </div>
    </div>
    <div class="sig-grid" style="margin-top:16px;">
      <div class="sig-col">
        <div class="sig-line"></div>
        <div class="sig-label">Print Name</div>
      </div>
      <div class="sig-col">
        <div class="sig-disclaimer">By signing, customer authorizes the above scope of work.</div>
      </div>
    </div>
  </div>`;
}

export function pdfFooter(): string {
  return `
  <div class="pdf-footer">
    <div class="footer-line">Polar Air &bull; ROC# 359982 &bull; (480) 788-1624</div>
    <div class="footer-disclaimer">
      This estimate is not a guarantee of final cost. Final pricing may vary based on field conditions. All work performed in accordance with Arizona state licensing requirements.
    </div>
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
