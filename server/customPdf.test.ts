import { describe, it, expect } from "vitest";

// We need to test the generateCustomPdfHtml function indirectly since it's not exported.
// Instead, we test the pdfStyles helpers that the custom PDF now uses, and validate the
// tool definition structure.

import {
  PDF_CSS,
  pdfHeader,
  pdfPreparedFor,
  pdfNavyBanner,
  pdfPricingTable,
  pdfExclusionsBox,
  pdfAuthBlock,
  pdfFooter,
  pdfWrap,
  esc,
  formatCurrency,
  formatDate,
} from "./pdfStyles";

describe("Custom PDF Template (pdfStyles integration)", () => {
  it("pdfHeader renders Polar Air branding with logo and date", () => {
    const html = pdfHeader("March 27, 2026", "Duct Cleaning Estimate");
    expect(html).toContain("Polar Air");
    expect(html).toContain("March 27, 2026");
    // Should contain the logo image
    expect(html).toContain("<img");
    expect(html).toContain("polar-air");
  });

  it("pdfPreparedFor renders customer info", () => {
    const html = pdfPreparedFor({
      name: "John Doe",
      address: "123 Main St, Phoenix AZ",
      phone: "602-555-1234",
      email: "john@example.com",
    });
    expect(html).toContain("John Doe");
    expect(html).toContain("123 Main St");
    expect(html).toContain("602-555-1234");
    expect(html).toContain("john@example.com");
    // Check for prepared-for section
    expect(html.toLowerCase()).toContain("prepared");
  });

  it("pdfPreparedFor handles null fields gracefully", () => {
    const html = pdfPreparedFor({
      name: "Jane Smith",
      address: null,
      phone: null,
      email: null,
    });
    expect(html).toContain("Jane Smith");
    // Should not crash
    expect(html).toBeDefined();
  });

  it("pdfNavyBanner renders a section header", () => {
    const html = pdfNavyBanner("Pricing Options");
    expect(html).toContain("Pricing Options");
  });

  it("pdfPricingTable renders line items with total", () => {
    const items = [
      { description: "Vent Cleaning", qty: 10, unitPrice: 25, total: 250 },
      { description: "Sanitizer", qty: 1, unitPrice: 150, total: 150 },
    ];
    const html = pdfPricingTable(items, 400);
    expect(html).toContain("Vent Cleaning");
    expect(html).toContain("Sanitizer");
    // Total should be formatted
    expect(html).toContain("400");
  });

  it("pdfExclusionsBox renders exclusion items", () => {
    const exclusions = [
      "Mold remediation",
      "Ductwork replacement",
      "Asbestos abatement",
    ];
    const html = pdfExclusionsBox(exclusions);
    expect(html).toContain("Mold remediation");
    expect(html).toContain("Ductwork replacement");
    expect(html).toContain("Asbestos abatement");
  });

  it("pdfFooter renders company info", () => {
    const html = pdfFooter();
    expect(html).toContain("Polar Air");
  });

  it("pdfWrap produces a complete HTML document", () => {
    const html = pdfWrap(PDF_CSS, "<p>Test content</p>");
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<html");
    expect(html).toContain("Test content");
    expect(html).toContain("</html>");
  });

  it("esc escapes HTML entities", () => {
    expect(esc("<script>alert('xss')</script>")).not.toContain("<script>");
    expect(esc("A & B")).toContain("&amp;");
    // esc returns a dash for null/undefined values
    expect(esc(null as any)).toBeDefined();
    expect(esc(undefined as any)).toBeDefined();
  });

  it("formatCurrency formats numbers as USD", () => {
    const result = formatCurrency(1234.5);
    expect(result).toContain("1,234");
    expect(result).toContain("50");
    expect(result).toContain("$");
  });

  it("formatDate returns a formatted date string", () => {
    const d = new Date("2026-03-27T12:00:00Z");
    const result = formatDate(d);
    expect(result).toContain("2026");
    expect(result).toContain("March");
  });

  it("pdfAuthBlock renders signature lines", () => {
    const html = pdfAuthBlock("John Doe");
    expect(html.toLowerCase()).toContain("john doe");
    // Should have signature lines
    expect(html.toLowerCase()).toContain("sig-line");
  });
});

describe("Option card CSS classes exist in PDF_CSS", () => {
  it("PDF_CSS contains option-card styles", () => {
    expect(PDF_CSS).toContain(".option-card");
    expect(PDF_CSS).toContain(".option-card-header");
    expect(PDF_CSS).toContain(".option-card-body");
    expect(PDF_CSS).toContain(".option-badge");
    expect(PDF_CSS).toContain(".option-price");
  });

  it("PDF_CSS contains badge variant styles", () => {
    expect(PDF_CSS).toContain(".badge-good");
    expect(PDF_CSS).toContain(".badge-better");
    expect(PDF_CSS).toContain(".badge-best");
  });

  it("PDF_CSS contains recommended badge style", () => {
    expect(PDF_CSS).toContain(".badge-rec");
  });

  it("PDF_CSS contains pricing-table styles", () => {
    expect(PDF_CSS).toContain(".pricing-table");
  });
});
