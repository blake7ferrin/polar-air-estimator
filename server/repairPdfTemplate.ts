const LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663287938760/WSU5bBXxu8vE4M4CTxS7TM/polar-air-logo-dark_c4997d22.png";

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

function esc(s: string | null | undefined): string {
  return (s || "\u2014").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escNl(s: string | null | undefined): string {
  return (s || "\u2014").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
}

function renderRepairTier(option: any, tierKey: string, tierLabel: string, isSelected: boolean): string {
  if (!option) return "";

  const items: RepairItem[] = option.items || [];
  const total = items.reduce((s: number, i: RepairItem) => s + (i.total || i.unitPrice * i.qty), 0);
  const diagnosis = option.notes || "";

  const colors: Record<string, { badge: string; badgeBg: string; border: string }> = {
    good: { badge: "#6b7280", badgeBg: "#f3f4f6", border: "#d1d5db" },
    better: { badge: "#2B5797", badgeBg: "#E8EFF7", border: "#93c5fd" },
    best: { badge: "#d97706", badgeBg: "#fef3c7", border: "#fcd34d" },
  };
  const c = colors[tierKey] || colors.good;

  return `
    <div style="border:2px solid ${isSelected ? '#2B5797' : c.border};border-radius:8px;padding:16px;margin-bottom:12px;${isSelected ? 'background:#f0f5ff;' : ''}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <span style="display:inline-block;background:${c.badgeBg};color:${c.badge};font-weight:700;font-size:11px;padding:3px 10px;border-radius:20px;text-transform:uppercase;margin-right:8px;">${tierLabel}</span>
          ${tierKey === "better" ? '<span style="display:inline-block;background:#2B5797;color:white;font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;margin-left:4px;">RECOMMENDED</span>' : ''}
          ${isSelected ? '<span style="display:inline-block;background:#059669;color:white;font-size:9px;font-weight:700;padding:2px 8px;border-radius:10px;margin-left:4px;">SELECTED</span>' : ''}
        </div>
        <div style="font-size:22px;font-weight:800;color:#2B5797;">$${total.toLocaleString()}</div>
      </div>

      <!-- Items table -->
      <table style="width:100%;border-collapse:collapse;font-size:10px;">
        <thead>
          <tr style="background:#f9fafb;">
            <th style="text-align:left;padding:6px 8px;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb;">Item</th>
            <th style="text-align:left;padding:6px 8px;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb;">Category</th>
            <th style="text-align:center;padding:6px 8px;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb;">Qty</th>
            <th style="text-align:right;padding:6px 8px;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb;">Unit Price</th>
            <th style="text-align:right;padding:6px 8px;font-weight:700;color:#374151;border-bottom:1px solid #e5e7eb;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item: RepairItem, i: number) => `
            <tr style="${i % 2 === 0 ? '' : 'background:#f9fafb;'}">
              <td style="padding:5px 8px;color:#1f2937;">${esc(item.name)}</td>
              <td style="padding:5px 8px;color:#6b7280;font-size:9px;">${esc(item.category)}</td>
              <td style="padding:5px 8px;text-align:center;color:#374151;">${item.qty}</td>
              <td style="padding:5px 8px;text-align:right;color:#374151;">$${item.unitPrice.toLocaleString()}</td>
              <td style="padding:5px 8px;text-align:right;font-weight:600;color:#1f2937;">$${(item.total || item.unitPrice * item.qty).toLocaleString()}</td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="border-top:2px solid #2B5797;">
            <td colspan="4" style="padding:8px;text-align:right;font-weight:700;color:#2B5797;font-size:12px;">Total:</td>
            <td style="padding:8px;text-align:right;font-weight:800;color:#2B5797;font-size:14px;">$${total.toLocaleString()}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
}

export function generateRepairPdfHtml(estimate: RepairEstimateData): string {
  const date = new Date(estimate.createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  const hasMultipleTiers = estimate.betterOption || estimate.bestOption;
  const diagnosis = estimate.goodOption?.notes || "";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1f2937; font-size: 12px; line-height: 1.5; }
    .page { padding: 20px 30px; }
  </style>
</head>
<body>
  <div class="page">
    <!-- Header -->
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #2B5797;padding-bottom:12px;margin-bottom:16px;">
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="${LOGO_URL}" style="height:45px;" />
        <div>
          <div style="font-size:20px;font-weight:800;color:#2B5797;">Polar Air</div>
          <div style="font-size:10px;color:#6b7280;">ROC# 359982 &middot; (480) 788-1624</div>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:16px;font-weight:700;color:#2B5797;">Repair Estimate</div>
        <div style="font-size:10px;color:#6b7280;">${date}</div>
      </div>
    </div>

    <!-- Customer Info -->
    <div style="background:#f9fafb;border-radius:8px;padding:12px;margin-bottom:16px;">
      <div style="font-size:11px;font-weight:700;color:#2B5797;margin-bottom:6px;">Customer Information</div>
      <div style="font-size:11px;"><strong>${esc(estimate.customerName)}</strong></div>
      <div style="font-size:10px;color:#6b7280;">${esc(estimate.customerAddress)}</div>
      ${estimate.customerPhone ? `<div style="font-size:10px;color:#6b7280;">${esc(estimate.customerPhone)}</div>` : ''}
      ${estimate.customerEmail ? `<div style="font-size:10px;color:#6b7280;">${esc(estimate.customerEmail)}</div>` : ''}
    </div>

    ${diagnosis ? `
    <!-- Diagnosis -->
    <div style="background:#E8EFF7;border-radius:8px;padding:12px;margin-bottom:16px;border-left:4px solid #2B5797;">
      <div style="font-size:11px;font-weight:700;color:#2B5797;margin-bottom:4px;">Diagnostic Assessment</div>
      <div style="font-size:10px;color:#374151;line-height:1.6;white-space:pre-wrap;">${escNl(diagnosis)}</div>
    </div>
    ` : ''}

    <!-- Repair Options -->
    <div style="margin-bottom:16px;">
      <div style="font-size:14px;font-weight:700;color:#2B5797;margin-bottom:10px;">${hasMultipleTiers ? 'Repair Options' : 'Repair Items'}</div>
      ${renderRepairTier(estimate.goodOption, "good", hasMultipleTiers ? "GOOD — Quick Fix" : "REPAIR ITEMS", estimate.selectedOption === "good")}
      ${renderRepairTier(estimate.betterOption, "better", "BETTER — Proper Repair", estimate.selectedOption === "better")}
      ${renderRepairTier(estimate.bestOption, "best", "BEST — Full Service", estimate.selectedOption === "best")}
    </div>

    <!-- Footer -->
    <div style="border-top:2px solid #e5e7eb;padding-top:10px;text-align:center;">
      <div style="font-size:10px;color:#6b7280;">
        Polar Air &middot; ROC# 359982 &middot; (480) 788-1624 &middot; Licensed, Bonded & Insured
      </div>
      <div style="font-size:9px;color:#9ca3af;margin-top:4px;">
        This estimate is valid for 30 days from the date above. Prices may vary based on actual conditions found during repair.
      </div>
    </div>
  </div>
</body>
</html>`;
}
