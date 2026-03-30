import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Tests for batch features:
 * 1. Clone/Duplicate estimates (install, repair, duct cleaning)
 * 2. Duct cleaning clone
 */

// Track what createEstimate and createDuctCleaningEstimate receive
let capturedEstimateInput: any = null;
let capturedDuctInput: any = null;

const _mockEstimate = {
  id: 1, shareId: "orig123", customerName: "John Doe", customerAddress: "123 Main St",
  customerPhone: "480-555-1234", customerEmail: "john@test.com",
  userId: 1,
  existingBrand: "Trane", existingModel: "XR15", existingSerial: "SN123",
  existingTonnage: "3", existingRefrigerant: "R410A", existingAge: "12 years",
  dataPlateImageUrl: null, systemType: "Heat Pump", tonnage: "3",
  installType: "change_out", addOns: [], additionalLaborHours: 0, weekendInstall: "none",
  selectedOption: "better",
  goodOption: { equipment: {}, pricing: { customerPrice: 5000 } },
  betterOption: { equipment: {}, pricing: { customerPrice: 7000 } },
  bestOption: { equipment: {}, pricing: { customerPrice: 9000 } },
  equipmentCost: 3000, taxAmount: 300, laborCost: 2000, surcharges: 200,
  additionalLabor: 0, totalCost: 7000, customerPrice: 7000,
  status: "sent", pdfUrl: null, createdAt: new Date(), updatedAt: new Date(),
};

const _mockRepairEstimate = {
  ..._mockEstimate, id: 2, shareId: "repair123", systemType: "Repair", installType: "repair",
  goodOption: { items: [{ name: "Capacitor", qty: 1, unitPrice: 150, total: 150, category: "Parts" }], notes: "Bad cap", total: 150 },
  betterOption: { items: [{ name: "Capacitor", qty: 1, unitPrice: 150, total: 150, category: "Parts" }, { name: "Contactor", qty: 1, unitPrice: 200, total: 200, category: "Parts" }], notes: "Bad cap + contactor", total: 350 },
  bestOption: null, customerPrice: 350, totalCost: 350,
};

const _mockDuctCleaning = {
  id: 10, shareId: "duct123", customerName: "Jane Smith", customerAddress: "456 Oak Ave",
  customerPhone: "480-555-5678", customerEmail: "jane@test.com",
  squareFootage: 2000, numSystems: 1, numStories: 1, numBedrooms: 3,
  postMoldRemediation: false, pets: true, recentRenovation: false,
  smokerHousehold: false, neverBeenCleaned: true, onsiteInspection: false, hasPhotos: false,
  goodTier: { tier: "good", label: "Standard", price: 399, includes: ["Supply vents"], modifiers: [] },
  betterTier: { tier: "better", label: "Deep Clean", price: 599, includes: ["Supply + return vents"], modifiers: [] },
  bestTier: { tier: "best", label: "Premium", price: 899, includes: ["Full system"], modifiers: [] },
  selectedTier: "better", customerPrice: 599, referralSource: "Google",
  status: "draft", pdfUrl: null, createdAt: new Date(), updatedAt: new Date(),
};

vi.mock("./db", () => {
  const mockEstimate = {
    id: 1, shareId: "orig123", customerName: "John Doe", customerAddress: "123 Main St",
    customerPhone: "480-555-1234", customerEmail: "john@test.com",
    existingBrand: "Trane", existingModel: "XR15", existingSerial: "SN123",
    existingTonnage: "3", existingRefrigerant: "R410A", existingAge: "12 years",
    dataPlateImageUrl: null, systemType: "Heat Pump", tonnage: "3",
    installType: "change_out", addOns: [], additionalLaborHours: 0, weekendInstall: "none",
    selectedOption: "better",
    goodOption: { equipment: {}, pricing: { customerPrice: 5000 } },
    betterOption: { equipment: {}, pricing: { customerPrice: 7000 } },
    bestOption: { equipment: {}, pricing: { customerPrice: 9000 } },
    equipmentCost: 3000, taxAmount: 300, laborCost: 2000, surcharges: 200,
    additionalLabor: 0, totalCost: 7000, customerPrice: 7000,
    status: "sent", pdfUrl: null, createdAt: new Date(), updatedAt: new Date(),
  };
  const mockRepairEstimate = {
    ...mockEstimate, id: 2, shareId: "repair123", systemType: "Repair", installType: "repair",
    goodOption: { items: [{ name: "Capacitor", qty: 1, unitPrice: 150, total: 150, category: "Parts" }], notes: "Bad cap", total: 150 },
    betterOption: { items: [{ name: "Capacitor", qty: 1, unitPrice: 150, total: 150, category: "Parts" }, { name: "Contactor", qty: 1, unitPrice: 200, total: 200, category: "Parts" }], notes: "Bad cap + contactor", total: 350 },
    bestOption: null, customerPrice: 350, totalCost: 350,
  };
  const mockDuctCleaning = {
    id: 10, shareId: "duct123", customerName: "Jane Smith", customerAddress: "456 Oak Ave",
    customerPhone: "480-555-5678", customerEmail: "jane@test.com",
    squareFootage: 2000, numSystems: 1, numStories: 1, numBedrooms: 3,
    postMoldRemediation: false, pets: true, recentRenovation: false,
    smokerHousehold: false, neverBeenCleaned: true, onsiteInspection: false, hasPhotos: false,
    goodTier: { tier: "good", label: "Standard", price: 399, includes: ["Supply vents"], modifiers: [] },
    betterTier: { tier: "better", label: "Deep Clean", price: 599, includes: ["Supply + return vents"], modifiers: [] },
    bestTier: { tier: "best", label: "Premium", price: 899, includes: ["Full system"], modifiers: [] },
    selectedTier: "better", customerPrice: 599, referralSource: "Google",
    status: "draft", pdfUrl: null, createdAt: new Date(), updatedAt: new Date(),
  };
  return {
    createEstimate: vi.fn().mockImplementation((data: any) => {
      capturedEstimateInput = data;
      return Promise.resolve({ id: 99, ...data });
    }),
    getEstimateByShareId: vi.fn().mockImplementation((shareId: string) => {
      if (shareId === "orig123") return Promise.resolve(mockEstimate);
      if (shareId === "repair123") return Promise.resolve(mockRepairEstimate);
      return Promise.resolve(null);
    }),
    getEstimateById: vi.fn().mockImplementation((id: number) => {
      if (id === 1) return Promise.resolve(mockEstimate);
      if (id === 2) return Promise.resolve(mockRepairEstimate);
      return Promise.resolve(null);
    }),
    getAllEstimates: vi.fn().mockResolvedValue([mockEstimate, mockRepairEstimate]),
    getEstimatesByUserId: vi.fn().mockResolvedValue([mockEstimate, mockRepairEstimate]),
    updateEstimate: vi.fn().mockImplementation((id: number, data: any) => Promise.resolve({ id, ...data })),
    deleteEstimate: vi.fn().mockResolvedValue(undefined),
    createInspectionReport: vi.fn().mockResolvedValue({ id: 1 }),
    getInspectionReportByShareId: vi.fn().mockResolvedValue(null),
    getAllInspectionReports: vi.fn().mockResolvedValue([]),
    updateInspectionReport: vi.fn().mockResolvedValue({ id: 1 }),
    deleteInspectionReport: vi.fn().mockResolvedValue(undefined),
    createDuctCleaningEstimate: vi.fn().mockImplementation((data: any) => {
      capturedDuctInput = data;
      return Promise.resolve({ id: 88, ...data });
    }),
    getDuctCleaningEstimateByShareId: vi.fn().mockImplementation((shareId: string) => {
      if (shareId === "duct123") return Promise.resolve(mockDuctCleaning);
      return Promise.resolve(null);
    }),
    getAllDuctCleaningEstimates: vi.fn().mockResolvedValue([mockDuctCleaning]),
    updateDuctCleaningEstimate: vi.fn().mockResolvedValue({ id: 10 }),
    deleteDuctCleaningEstimate: vi.fn().mockResolvedValue(undefined),
    createDocument: vi.fn().mockResolvedValue({ id: 1 }),
    getDocumentsByEstimateId: vi.fn().mockResolvedValue([]),
    getAllDocuments: vi.fn().mockResolvedValue([]),
    deleteDocument: vi.fn().mockResolvedValue(undefined),
    upsertUser: vi.fn(),
    getUserByOpenId: vi.fn(),
  };
});

vi.mock("./visionLLM", () => ({
  invokeVisionLLM: vi.fn().mockResolvedValue({ choices: [{ message: { content: "{}" } }] }),
}));

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({ choices: [{ message: { content: "{}" } }] }),
}));

vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ url: "https://cdn.test/file.html", key: "test" }),
  storageGet: vi.fn().mockResolvedValue({ url: "https://cdn.test/file.html", key: "test" }),
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

import { appRouter } from "./routers";

// Create a caller with authenticated context
function createCaller() {
  return appRouter.createCaller({
    user: {
      id: 1,
      openId: "test-open-id",
      email: "test@example.com",
      name: "Test User",
      loginMethod: "email",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {} as any,
    res: { clearCookie: vi.fn() } as any,
  });
}

function createCallerAsUser(userId: number) {
  return appRouter.createCaller({
    user: {
      id: userId,
      openId: `test-open-id-${userId}`,
      email: `test${userId}@example.com`,
      name: `Test User ${userId}`,
      loginMethod: "email",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {} as any,
    res: { clearCookie: vi.fn() } as any,
  });
}

describe("Clone / Duplicate Estimates", () => {
  beforeEach(() => {
    capturedEstimateInput = null;
    capturedDuctInput = null;
    vi.clearAllMocks();
  });

  it("clones an install estimate with a new shareId and draft status", async () => {
    const caller = createCaller();
    const result = await caller.estimates.clone({ shareId: "orig123" });

    expect(result).toBeDefined();
    expect(result.id).toBe(99);
    // Should have a new shareId (not the original)
    expect(capturedEstimateInput.shareId).not.toBe("orig123");
    expect(capturedEstimateInput.shareId).toHaveLength(12);
    // Should be draft
    expect(capturedEstimateInput.status).toBe("draft");
    expect(capturedEstimateInput.userId).toBe(1);
    // Customer info should be carried over
    expect(capturedEstimateInput.customerName).toBe("John Doe");
    expect(capturedEstimateInput.customerAddress).toBe("123 Main St");
    expect(capturedEstimateInput.customerPhone).toBe("480-555-1234");
    expect(capturedEstimateInput.customerEmail).toBe("john@test.com");
    // Equipment data carried over
    expect(capturedEstimateInput.systemType).toBe("Heat Pump");
    expect(capturedEstimateInput.tonnage).toBe("3");
    expect(capturedEstimateInput.selectedOption).toBe("better");
    expect(capturedEstimateInput.customerPrice).toBe(7000);
  });

  it("clones a repair estimate with a new shareId and draft status", async () => {
    const caller = createCaller();
    const result = await caller.estimates.clone({ shareId: "repair123" });

    expect(result).toBeDefined();
    expect(capturedEstimateInput.shareId).not.toBe("repair123");
    expect(capturedEstimateInput.status).toBe("draft");
    expect(capturedEstimateInput.userId).toBe(1);
    expect(capturedEstimateInput.installType).toBe("repair");
    expect(capturedEstimateInput.systemType).toBe("Repair");
    // Repair tiers carried over
    expect(capturedEstimateInput.goodOption).toEqual(_mockRepairEstimate.goodOption);
    expect(capturedEstimateInput.betterOption).toEqual(_mockRepairEstimate.betterOption);
  });

  it("throws error when cloning non-existent estimate", async () => {
    const caller = createCaller();
    await expect(caller.estimates.clone({ shareId: "nonexistent" })).rejects.toThrow("Estimate not found");
  });

  it("clones a duct cleaning estimate with a new shareId and draft status", async () => {
    const caller = createCaller();
    const result = await caller.ductCleaning.clone({ shareId: "duct123" });

    expect(result).toBeDefined();
    expect(result.id).toBe(88);
    expect(capturedDuctInput.shareId).not.toBe("duct123");
    expect(capturedDuctInput.shareId).toHaveLength(12);
    expect(capturedDuctInput.status).toBe("draft");
    // Customer info carried over
    expect(capturedDuctInput.customerName).toBe("Jane Smith");
    expect(capturedDuctInput.customerAddress).toBe("456 Oak Ave");
    // Property details carried over
    expect(capturedDuctInput.squareFootage).toBe(2000);
    expect(capturedDuctInput.numSystems).toBe(1);
    expect(capturedDuctInput.pets).toBe(true);
    expect(capturedDuctInput.neverBeenCleaned).toBe(true);
    // Tiers carried over
    expect(capturedDuctInput.selectedTier).toBe("better");
    expect(capturedDuctInput.customerPrice).toBe(599);
    expect(capturedDuctInput.goodTier).toEqual(_mockDuctCleaning.goodTier);
  });

  it("throws error when cloning non-existent duct cleaning estimate", async () => {
    const caller = createCaller();
    await expect(caller.ductCleaning.clone({ shareId: "nonexistent" })).rejects.toThrow("Duct cleaning estimate not found");
  });
});

describe("Estimate List for Dashboard Filtering", () => {
  it("returns all estimates for filtering on the frontend", async () => {
    const caller = createCaller();
    const estimates = await caller.estimates.list();
    expect(Array.isArray(estimates)).toBe(true);
    expect(estimates.length).toBe(2);
  });

  it("returns all duct cleaning estimates for filtering", async () => {
    const caller = createCaller();
    const dcEstimates = await caller.ductCleaning.list();
    expect(Array.isArray(dcEstimates)).toBe(true);
    expect(dcEstimates.length).toBe(1);
  });

  it("returns all inspection reports for filtering", async () => {
    const caller = createCaller();
    const inspections = await caller.inspection.list();
    expect(Array.isArray(inspections)).toBe(true);
  });
});

describe("Status Update (for Send to Customer auto-update)", () => {
  it("updates estimate status to sent", async () => {
    const caller = createCaller();
    const result = await caller.estimates.updateStatus({ id: 1, status: "sent" });
    expect(result).toBeDefined();
  });

  it("updates duct cleaning status to sent", async () => {
    const caller = createCaller();
    const result = await caller.ductCleaning.updateStatus({ id: 10, status: "sent" });
    expect(result).toBeDefined();
  });

  it("blocks non-owner users from updating estimate status", async () => {
    const caller = createCallerAsUser(2);
    await expect(caller.estimates.updateStatus({ id: 1, status: "sent" })).rejects.toThrow("You do not have access to this record");
  });
});
