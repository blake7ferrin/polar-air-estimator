import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * Tests for the three new features:
 * 1. Delete functionality (estimates + inspection reports)
 * 2. Status tracking (estimate status update)
 * 3. AI Chat Editor endpoint (aiEdit mutation)
 */

// Mock the database module
vi.mock("./db", () => ({
  createEstimate: vi.fn().mockResolvedValue({ id: 1, shareId: "test123", status: "draft", customerName: "Test" }),
  getEstimateByShareId: vi.fn().mockResolvedValue({ id: 1, shareId: "test123", userId: 1, status: "draft", customerName: "Test" }),
  getEstimateById: vi.fn().mockResolvedValue({ id: 1, shareId: "test123", userId: 1, status: "draft", customerName: "Test" }),
  getAllEstimates: vi.fn().mockResolvedValue([
    { id: 1, shareId: "test123", userId: 1, status: "draft", customerName: "Test" },
    { id: 2, shareId: "test456", userId: 1, status: "sent", customerName: "Test 2" },
  ]),
  getEstimatesByUserId: vi.fn().mockResolvedValue([
    { id: 1, shareId: "test123", userId: 1, status: "draft", customerName: "Test" },
    { id: 2, shareId: "test456", userId: 1, status: "sent", customerName: "Test 2" },
  ]),
  updateEstimate: vi.fn().mockImplementation((id, data) =>
    Promise.resolve({ id, shareId: "test123", ...data })
  ),
  deleteEstimate: vi.fn().mockResolvedValue(undefined),
  createInspectionReport: vi.fn().mockResolvedValue({ id: 1, shareId: "insp123" }),
  getInspectionReportByShareId: vi.fn().mockResolvedValue({ id: 1, shareId: "insp123", customerName: "Test" }),
  getAllInspectionReports: vi.fn().mockResolvedValue([{ id: 1, shareId: "insp123" }]),
  updateInspectionReport: vi.fn().mockResolvedValue({ id: 1 }),
  deleteInspectionReport: vi.fn().mockResolvedValue(undefined),
  getBlueprintAnalysisById: vi.fn().mockResolvedValue({ id: 1, userId: 1 }),
  getBlueprintAnalysesByUserId: vi.fn().mockResolvedValue([]),
  getDocDraftsByUserId: vi.fn().mockResolvedValue([]),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

// Mock the visionLLM module for AI edit tests
vi.mock("./visionLLM", () => ({
  invokeVisionLLM: vi.fn().mockResolvedValue({
    choices: [{
      message: {
        content: JSON.stringify({
          changes: { customerName: "New Name" },
          reloadEquipment: false,
          message: "Updated the customer name to New Name.",
          needsMoreInfo: false,
        }),
      },
    }],
  }),
}));

// Mock the LLM module
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "{}" } }],
  }),
}));

// Mock storage
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ key: "test", url: "https://example.com/test.html" }),
}));

import { appRouter } from "./routers";
import { deleteEstimate, deleteInspectionReport, updateEstimate } from "./db";
import type { TrpcContext } from "./_core/context";

function createProtectedContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user",
      name: "Test User",
      email: "test@example.com",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("Feature: Delete Functionality", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deletes an estimate by id", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.delete({ id: 1 });

    expect(result).toEqual({ success: true });
    expect(deleteEstimate).toHaveBeenCalledWith(1);
  });

  it("deletes an inspection report by id", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.inspection.delete({ id: 1 });

    expect(result).toEqual({ success: true });
    expect(deleteInspectionReport).toHaveBeenCalledWith(1);
  });
});

describe("Feature: Status Tracking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates estimate status to sent", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.updateStatus({ id: 1, status: "sent" });

    expect(updateEstimate).toHaveBeenCalledWith(1, { status: "sent" });
    expect(result).toBeDefined();
  });

  it("updates estimate status to accepted", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.updateStatus({ id: 1, status: "accepted" });

    expect(updateEstimate).toHaveBeenCalledWith(1, { status: "accepted" });
    expect(result).toBeDefined();
  });

  it("updates estimate status to declined", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.updateStatus({ id: 1, status: "declined" });

    expect(updateEstimate).toHaveBeenCalledWith(1, { status: "declined" });
    expect(result).toBeDefined();
  });

  it("updates estimate status to draft", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.updateStatus({ id: 1, status: "draft" });

    expect(updateEstimate).toHaveBeenCalledWith(1, { status: "draft" });
    expect(result).toBeDefined();
  });

  it("rejects invalid status values", async () => {
    const caller = appRouter.createCaller(createProtectedContext());

    await expect(
      caller.estimates.updateStatus({ id: 1, status: "invalid" as any })
    ).rejects.toThrow();
  });
});

describe("Feature: AI Chat Editor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("processes a natural language edit request", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.aiEdit({
      estimateData: {
        customerName: "Old Name",
        systemType: "Gas Split",
        tonnage: "3",
      },
      message: "Change the customer name to New Name",
      chatHistory: [],
    });

    expect(result).toBeDefined();
    expect(result.message).toBeDefined();
    expect(typeof result.message).toBe("string");
  });

  it("handles chat history in AI edit", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.aiEdit({
      estimateData: {
        customerName: "Test",
        systemType: "Gas Split",
        tonnage: "3",
      },
      message: "Now change the tonnage to 4",
      chatHistory: [
        { role: "user", content: "Change the name to Test" },
        { role: "assistant", content: "Done! Changed the name." },
      ],
    });

    expect(result).toBeDefined();
    expect(result.message).toBeDefined();
  });

  it("returns changes object from AI edit", async () => {
    const caller = appRouter.createCaller(createProtectedContext());
    const result = await caller.estimates.aiEdit({
      estimateData: { customerName: "Old" },
      message: "Change name to New Name",
    });

    expect(result.changes).toBeDefined();
    expect(result.changes.customerName).toBe("New Name");
    expect(result.reloadEquipment).toBe(false);
  });
});
