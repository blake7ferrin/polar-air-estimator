import {
  PDF_CSS, pdfHeader, pdfDocTitle, pdfPreparedFor, pdfSectionHeader,
  pdfPricingTable, pdfAuthBlock, pdfFooter, pdfWrap,
  esc, escNl, formatDate, formatCurrency,
} from "./pdfStyles";

interface RepairItem {
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
  category: string;
}

interface RepairEstimateData {
  customerName: string | null;
  customerAddress: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  goodOption: any;
  betterOption: any;
  bestOption: any;
  selectedOption: string | null;
  customerPrice: number | null;
  createdAt: Date;
  shareId?: string;
}

function renderRepairTier(option: any, tierKey: string, tierLabel: string, isSelected: boolean): string {
  if (!option) return "";

  const items: RepairItem[] = option.items || [];
  const total = items.reduce((s: number, i: RepairItem) => s + (i.total || i.unitPrice * i.qty), 0);
  const diagnosis = option.notes || "";

  const badgeClass = tierKey === "good" ? "badge-good" : tierKey === "better" ? "badge-better" : "badge-best";

  const pricingRows = items.map((item: RepairItem) => ({
    description: item.name,
    qty: item.qty,
    unitPrice: item.unitPrice,
    total: item.total || item.unitPrice * item.qty,
  }));

  return `
  <div class="option-card no-break" style="margin-bottom:20px;">
    <div class="option-card-header">
      <div>
        <span class="option-badge ${badgeClass}">${tierLabel}</span>
        ${tierKey === "better" ? '<span class="badge-rec">RECOMMENDED</span>' : ""}
        ${isSelected ? '<span class="badge-selected">SELECTED</span>' : ""}
      </div>
      <div class="option-price">${formatCurrency(total)}</div>
    </div>
    <div class="option-card-body" style="padding:0;">
      <table class="pricing-table" style="margin:0;">
        <thead>
          <tr>
            <th>Item</th>
            <th>Qty</th>
            <th>Unit Price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item: RepairItem, i: number) => `
          <tr>
            <td>
              ${esc(item.name)}
              <span style="display:block;font-size:9px;color:#6B7280;">${esc(item.category)}</span>
            </td>
            <td>${item.qty}</td>
            <td>${formatCurrency(item.unitPrice)}</td>
            <td>${formatCurrency(item.total || item.unitPrice * item.qty)}</td>
          </tr>`).join("")}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3">Total</td>
            <td>${formatCurrency(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>`;
}

export function generateRepairPdfHtml(estimate: RepairEstimateData): string {
  const dateStr = formatDate(estimate.createdAt);
  const hasMultipleTiers = estimate.betterOption || estimate.bestOption;
  const diagnosis = estimate.goodOption?.notes || "";
  const estimateId = estimate.shareId ? `PA-${new Date(estimate.createdAt).getFullYear()}-${estimate.shareId.toUpperCase().slice(0, 4)}` : "PA-DRAFT";

  const body = `
  ${pdfHeader(dateStr)}
  <div class="page-wrap">

    ${pdfDocTitle("Repair Estimate", `Estimate #: ${estimateId}`)}

    ${pdfPreparedFor({
      name: estimate.customerName,
      address: estimate.customerAddress,
      phone: estimate.customerPhone,
      email: estimate.customerEmail,
    })}

    ${diagnosis ? `
    ${pdfSectionHeader("DIAGNOSTIC ASSESSMENT")}
    <div class="callout no-break">
      <div class="callout-text" style="white-space:pre-wrap;">${escNl(diagnosis)}</div>
    </div>` : ""}

    ${pdfSectionHeader(hasMultipleTiers ? "REPAIR OPTIONS" : "PRICING")}
    ${renderRepairTier(estimate.goodOption, "good", hasMultipleTiers ? "GOOD \u2014 Quick Fix" : "REPAIR ITEMS", estimate.selectedOption === "good")}
    ${renderRepairTier(estimate.betterOption, "better", "BETTER \u2014 Proper Repair", estimate.selectedOption === "better")}
    ${renderRepairTier(estimate.bestOption, "best", "BEST \u2014 Full Service", estimate.selectedOption === "best")}

    ${pdfSectionHeader("AUTHORIZATION & ACCEPTANCE")}
    ${pdfAuthBlock(estimate.customerName)}

    ${pdfFooter()}
  </div>`;

  return pdfWrap(PDF_CSS, body);
}
