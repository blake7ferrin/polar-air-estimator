import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * Tests for the AI Repair Estimate flow:
 * 1. repair.createEstimate — saves Good/Better/Best tiers correctly
 * 2. repair.generatePdf — generates PDF for a repair estimate
 * 3. estimates.getByShareId — retrieves a repair estimate by shareId
 * 4. estimates.updateStatus — updates status on a repair estimate
 * 5. estimates.delete — deletes a repair estimate
 */

// Mock the database module
vi.mock("./db", () => ({
  createEstimate: vi.fn().mockResolvedValue({
    id: 42,
    shareId: "repair123",
    installType: "repair",
    systemType: "Repair",
    status: "draft",
    customerName: "Tony Stark",
    customerAddress: "10880 Malibu Point",
    customerPhone: "555-1234",
    customerEmail: "tony@starkindustries.com",
    goodOption: JSON.stringify({
      items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }],
      notes: "Dual run capacitor failed causing compressor not to start.",
      total: 272.84,
    }),
    betterOption: JSON.stringify({
      items: [
        { name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" },
        { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" },
      ],
      notes: "Dual run capacitor failed causing compressor not to start.",
      total: 397.84,
    }),
    bestOption: JSON.stringify({
      items: [
        { name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" },
        { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" },
        { name: "Condenser Coil Cleaning – Standard (Ground-Level)", qty: 1, unitPrice: 460.94, total: 460.94, category: "Maintenance" },
      ],
      notes: "Dual run capacitor failed causing compressor not to start.",
      total: 858.78,
    }),
    selectedOption: "better",
    totalCost: 397.84,
    customerPrice: 397.84,
    createdAt: new Date(),
  }),
  getEstimateByShareId: vi.fn().mockResolvedValue({
    id: 42,
    shareId: "repair123",
    userId: 1,
    installType: "repair",
    systemType: "Repair",
    status: "draft",
    customerName: "Tony Stark",
    goodOption: { items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }], notes: "Diagnosis", total: 272.84 },
    betterOption: { items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }, { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" }], notes: "Diagnosis", total: 397.84 },
    bestOption: { items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }, { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" }, { name: "Condenser Coil Cleaning – Standard (Ground-Level)", qty: 1, unitPrice: 460.94, total: 460.94, category: "Maintenance" }], notes: "Diagnosis", total: 858.78 },
    selectedOption: "better",
    customerPrice: 397.84,
    createdAt: new Date(),
  }),
  getEstimateById: vi.fn().mockResolvedValue({
    id: 42,
    shareId: "repair123",
    userId: 1,
    installType: "repair",
    systemType: "Repair",
    status: "draft",
    customerName: "Tony Stark",
    goodOption: { items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }], notes: "Diagnosis", total: 272.84 },
    betterOption: { items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }, { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" }], notes: "Diagnosis", total: 397.84 },
    bestOption: { items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }, { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" }, { name: "Condenser Coil Cleaning – Standard (Ground-Level)", qty: 1, unitPrice: 460.94, total: 460.94, category: "Maintenance" }], notes: "Diagnosis", total: 858.78 },
    selectedOption: "better",
    customerPrice: 397.84,
    createdAt: new Date(),
  }),
  getAllEstimates: vi.fn().mockResolvedValue([]),
  updateEstimate: vi.fn().mockImplementation((id, data) => Promise.resolve({ id, shareId: "repair123", ...data })),
  deleteEstimate: vi.fn().mockResolvedValue(undefined),
  createInspectionReport: vi.fn(),
  getInspectionReportByShareId: vi.fn(),
  getAllInspectionReports: vi.fn().mockResolvedValue([]),
  updateInspectionReport: vi.fn(),
  deleteInspectionReport: vi.fn(),
  createDuctCleaningEstimate: vi.fn(),
  getDuctCleaningEstimateByShareId: vi.fn(),
  getAllDuctCleaningEstimates: vi.fn().mockResolvedValue([]),
  updateDuctCleaningEstimate: vi.fn(),
  deleteDuctCleaningEstimate: vi.fn(),
  createDocument: vi.fn().mockResolvedValue({ id: 1 }),
  getDocumentsByEstimateId: vi.fn().mockResolvedValue([]),
  getAllDocuments: vi.fn().mockResolvedValue([]),
  deleteDocument: vi.fn(),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

// Mock visionLLM for AI analysis
vi.mock("./visionLLM", () => ({
  invokeVisionLLM: vi.fn().mockResolvedValue({
    choices: [{
      message: {
        content: JSON.stringify({
          diagnosis: "The dual run capacitor has failed, causing the compressor to not start. This is a common failure on units of this age. If left unrepaired, the compressor may overheat and fail.",
          equipmentInfo: { brand: "Carrier", model: "24ACC636A003", serial: "1234567890", age: "8 years", issues: "Capacitor failure, compressor not starting" },
          good: {
            label: "Good — Quick Fix",
            description: "Replace the failed capacitor to get the system running immediately.",
            items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, category: "Capacitors" }],
          },
          better: {
            label: "Better — Proper Repair",
            description: "Replace capacitor and include diagnostic to verify no other components were damaged.",
            items: [
              { name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, category: "Capacitors" },
              { name: "Residential Diagnostic", qty: 1, unitPrice: 125, category: "Diagnostics" },
            ],
          },
          best: {
            label: "Best — Full Service",
            description: "Full repair plus preventive coil cleaning given the unit's age and condition.",
            items: [
              { name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, category: "Capacitors" },
              { name: "Residential Diagnostic", qty: 1, unitPrice: 125, category: "Diagnostics" },
              { name: "Condenser Coil Cleaning – Standard (Ground-Level)", qty: 1, unitPrice: 460.94, category: "Maintenance" },
            ],
          },
        }),
      },
    }],
  }),
}));

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({ choices: [{ message: { content: "{}" } }] }),
}));

// Mock storage
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ key: "repair-estimates/repair123.html", url: "https://cdn.example.com/repair123.html" }),
}));

import { appRouter } from "./routers";
import { createEstimate, deleteEstimate, updateEstimate, createDocument } from "./db";
import type { TrpcContext } from "./_core/context";

function createPublicContext(): TrpcContext {
  const user = {
    id: 1,
    openId: "test-openid",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("Repair Estimate: createEstimate", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a repair estimate with all three tiers", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.repair.createEstimate({
      customerName: "Tony Stark",
      customerAddress: "10880 Malibu Point",
      customerPhone: "555-1234",
      customerEmail: "tony@starkindustries.com",
      diagnosis: "Dual run capacitor failed.",
      selectedTier: "better",
      goodItems: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }],
      betterItems: [
        { name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" },
        { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" },
      ],
      bestItems: [
        { name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" },
        { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" },
        { name: "Condenser Coil Cleaning – Standard (Ground-Level)", qty: 1, unitPrice: 460.94, total: 460.94, category: "Maintenance" },
      ],
      items: [
        { name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" },
        { name: "Residential Diagnostic", qty: 1, unitPrice: 125, total: 125, category: "Diagnostics" },
      ],
      totalPrice: 397.84,
    });

    expect(result).toBeDefined();
    expect(result.shareId).toBe("repair123");
    expect(createEstimate).toHaveBeenCalledOnce();

    // Verify the call was made with repair-specific fields
    const callArg = (createEstimate as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(callArg.installType).toBe("repair");
    expect(callArg.systemType).toBe("Repair");
    expect(callArg.selectedOption).toBe("better");
  });

  it("creates a repair estimate with only required fields (no customer info)", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.repair.createEstimate({
      items: [{ name: "Capacitor Replacement – Dual Run (Any Size)", qty: 1, unitPrice: 272.84, total: 272.84, category: "Capacitors" }],
      totalPrice: 272.84,
    });

    expect(result).toBeDefined();
    expect(result.shareId).toBe("repair123");
  });
});

describe("Repair Estimate: analyzeRepair (AI)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns a valid Good/Better/Best structure from AI", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.repair.analyzeRepair({
      techNotes: "Unit not cooling. Capacitor reads low. Carrier unit, ~8 years old.",
    });

    expect(result).toBeDefined();
    expect(result.diagnosis).toBeTruthy();
    expect(result.good).toBeDefined();
    expect(result.better).toBeDefined();
    expect(result.best).toBeDefined();
    expect(Array.isArray(result.good.items)).toBe(true);
    expect(Array.isArray(result.better.items)).toBe(true);
    expect(Array.isArray(result.best.items)).toBe(true);
    expect(result.good.items.length).toBeGreaterThan(0);
    expect(result.better.items.length).toBeGreaterThanOrEqual(result.good.items.length);
    expect(result.best.items.length).toBeGreaterThanOrEqual(result.better.items.length);
  });

  it("returns equipment info when photos are provided", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.repair.analyzeRepair({
      images: ["data:image/jpeg;base64,/9j/fake"],
      techNotes: "Compressor not starting.",
    });

    expect(result.equipmentInfo).toBeDefined();
    expect(result.equipmentInfo).toHaveProperty("brand");
    expect(result.equipmentInfo).toHaveProperty("model");
  });

  it("handles no photos or notes gracefully", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.repair.analyzeRepair({});

    expect(result).toBeDefined();
    expect(result.good).toBeDefined();
    expect(result.better).toBeDefined();
    expect(result.best).toBeDefined();
  });
});

describe("Repair Estimate: generatePdf", () => {
  beforeEach(() => vi.clearAllMocks());

  it("generates a PDF for a repair estimate and returns a URL", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.repair.generatePdf({ shareId: "repair123" });

    expect(result).toBeDefined();
    expect(result.url).toBeTruthy();
    expect(result.url).toContain("https://");
    expect(createDocument).toHaveBeenCalledOnce();
  });
});

describe("Repair Estimate: status and delete via estimates router", () => {
  beforeEach(() => vi.clearAllMocks());

  it("updates status of a repair estimate", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.estimates.updateStatus({ id: 42, status: "accepted" });

    expect(updateEstimate).toHaveBeenCalledWith(42, { status: "accepted" });
    expect(result).toBeDefined();
  });

  it("deletes a repair estimate", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.estimates.delete({ id: 42 });

    expect(result).toEqual({ success: true });
    expect(deleteEstimate).toHaveBeenCalledWith(42);
  });

  it("retrieves a repair estimate by shareId", async () => {
    const caller = appRouter.createCaller(createPublicContext());
    const result = await caller.estimates.getByShareId({ shareId: "repair123" });

    expect(result).toBeDefined();
    expect(result?.shareId).toBe("repair123");
    expect(result?.installType).toBe("repair");
  });
});
