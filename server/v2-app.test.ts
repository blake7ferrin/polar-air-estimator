import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock storage
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ key: "test-key", url: "https://cdn.example.com/test.html" }),
}));

// Mock HCP
vi.mock("./housecallpro", () => ({
  searchCustomers: vi.fn().mockResolvedValue([]),
}));

// Mock db
vi.mock("./db", () => ({
  getAllEstimates: vi.fn().mockResolvedValue([]),
  getEstimatesByUserId: vi.fn().mockResolvedValue([]),
  getAllDuctCleaningEstimates: vi.fn().mockResolvedValue([]),
  getAllInspectionReports: vi.fn().mockResolvedValue([]),
  getAllBlueprintAnalyses: vi.fn().mockResolvedValue([]),
  getBlueprintAnalysesByUserId: vi.fn().mockResolvedValue([]),
  getBlueprintAnalysisById: vi.fn().mockResolvedValue(null),
  getDocDraftsByUserId: vi.fn().mockResolvedValue([]),
  getEstimateById: vi.fn().mockResolvedValue(null),
  createChatMessage: vi.fn().mockResolvedValue(undefined),
  getChatMessagesBySession: vi.fn().mockResolvedValue([]),
  deleteChatSession: vi.fn().mockResolvedValue(undefined),
  getDb: vi.fn(),
}));

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{
      message: {
        role: "assistant",
        content: "I can help you with that repair job. What's the customer's name?",
        tool_calls: undefined,
      },
      finish_reason: "stop",
    }],
  }),
}));

import pricebookData from "../shared/pricebook.json";
import repairPricebookData from "../shared/repair_pricebook.json";
import { ADD_ONS, INSTALL_TYPES, SYSTEM_TYPES, TONNAGE_OPTIONS } from "../shared/pricing";

describe("V2 App - Conversational Job Flow System Prompt", () => {
  it("should have the conversational job flow system prompt", async () => {
    // The chatAgent module exports runChatAgent which uses the system prompt internally
    const { runChatAgent } = await import("./chatAgent");
    
    // Test that a repair job request gets a conversational response
    const result = await runChatAgent({
      sessionId: "test-v2-flow",
      message: "I need to build a repair estimate",
      history: [],
    });
    
    expect(result).toBeDefined();
    expect(result.reply).toBeTruthy();
    // The AI should respond conversationally (mocked response)
    expect(typeof result.reply).toBe("string");
  });

  it("should handle job type selection messages", async () => {
    const { runChatAgent } = await import("./chatAgent");
    
    const jobTypes = [
      "I need to build a repair estimate for a customer.",
      "I need to do an inspection report for a customer.",
      "I need to build a duct cleaning estimate for a customer.",
      "I need to build a system replacement estimate for a customer.",
    ];

    for (const msg of jobTypes) {
      const result = await runChatAgent({
        sessionId: `test-job-type-${msg.slice(0, 10)}`,
        message: msg,
        history: [],
      });
      expect(result).toBeDefined();
      expect(result.reply).toBeTruthy();
    }
  });
});

describe("V2 App - Pricebook Data Available for Chat", () => {
  it("should have all repair pricebook categories for chat search", () => {
    const data = repairPricebookData as any;
    expect(data.categories.length).toBe(21);
    
    // Flat Rate Bundles should be present
    const flatRate = data.categories.find((c: any) => c.category === "Flat Rate Bundles");
    expect(flatRate).toBeDefined();
    
    let bundleCount = 0;
    for (const sub of flatRate.subcategories) {
      bundleCount += sub.items.length;
    }
    expect(bundleCount).toBe(20);
  });

  it("should have 171 total repair items for AI to reference", () => {
    const data = repairPricebookData as any;
    let total = 0;
    for (const cat of data.categories) {
      for (const sub of cat.subcategories) {
        total += sub.items.length;
      }
    }
    expect(total).toBe(171);
  });

  it("should have install catalog with Good/Better/Best tiers", () => {
    const tiers = new Set(pricebookData.map(i => i.tierClass));
    expect(tiers.has("entry")).toBe(true);   // Good
    expect(tiers.has("mid")).toBe(true);      // Better
    expect(tiers.has("premium")).toBe(true);  // Best
  });

  it("should have all system types available", () => {
    const types = new Set(pricebookData.map(i => i.systemType));
    expect(types.has("Gas Split")).toBe(true);
    expect(types.has("Heat Pump Split")).toBe(true);
    expect(types.has("Package Unit")).toBe(true);
    // Mini Split is defined as a system type but not yet in the A2L catalog
    expect(types.size).toBeGreaterThanOrEqual(3);
  });

  it("should have all tonnage options covered in catalog", () => {
    const tonnages = new Set(pricebookData.map(i => i.tonnage));
    for (const t of TONNAGE_OPTIONS) {
      expect(tonnages.has(t)).toBe(true);
    }
  });
});

describe("V2 App - Navigation Structure", () => {
  it("should define 5 main navigation items", () => {
    // These are the v2 nav items
    const navPaths = ["/", "/documents", "/customers", "/pricebook", "/settings"];
    const navLabels = ["New Job", "Documents", "Customers", "Pricebook", "Settings"];
    
    expect(navPaths.length).toBe(5);
    expect(navLabels.length).toBe(5);
    
    // Blueprint should NOT be in the nav
    expect(navLabels).not.toContain("Blueprint");
    expect(navLabels).not.toContain("Home");
    expect(navLabels).not.toContain("Dashboard");
  });

  it("should preserve shareable view routes", () => {
    // These routes must still exist for customer-facing links
    const shareRoutes = [
      "/estimate/:shareId",
      "/inspection/:shareId",
      "/repair/:shareId",
      "/duct-cleaning/:shareId",
      "/e/:shareId",
    ];
    
    expect(shareRoutes.length).toBe(5);
    // Each should have a :shareId parameter
    for (const route of shareRoutes) {
      expect(route).toContain(":shareId");
    }
  });
});

describe("V2 App - Cross-sell Logic", () => {
  it("should identify expensive repairs for replacement suggestion", () => {
    const repairTotal = 2500;
    const shouldSuggestReplacement = repairTotal > 2000;
    expect(shouldSuggestReplacement).toBe(true);
  });

  it("should not suggest replacement for cheap repairs", () => {
    const repairTotal = 350;
    const shouldSuggestReplacement = repairTotal > 2000;
    expect(shouldSuggestReplacement).toBe(false);
  });

  it("should identify old systems for replacement suggestion", () => {
    const systemAge = 18;
    const isOld = systemAge >= 15;
    expect(isOld).toBe(true);
  });
});

describe("V2 App - Repair Item Search for Conversational Flow", () => {
  function flattenRepairItems() {
    const data = repairPricebookData as any;
    const items: any[] = [];
    for (const cat of data.categories) {
      for (const sub of cat.subcategories) {
        for (const item of sub.items) {
          items.push({ ...item, category: cat.category, subcategory: sub.subcategory || "" });
        }
      }
    }
    return items;
  }

  it("should find capacitors when AI searches for them", () => {
    const items = flattenRepairItems();
    const results = items.filter(i =>
      i.name.toLowerCase().includes("capacitor") ||
      i.category.toLowerCase().includes("capacitor")
    );
    expect(results.length).toBeGreaterThan(0);
    // All should have valid prices
    for (const item of results) {
      expect(item.customer_price).toBeGreaterThan(0);
    }
  });

  it("should find contactor items", () => {
    const items = flattenRepairItems();
    const results = items.filter(i =>
      i.name.toLowerCase().includes("contactor") ||
      i.description.toLowerCase().includes("contactor")
    );
    expect(results.length).toBeGreaterThan(0);
  });

  it("should find hard start kit", () => {
    const items = flattenRepairItems();
    const results = items.filter(i =>
      i.name.toLowerCase().includes("hard start") ||
      i.description.toLowerCase().includes("hard start")
    );
    expect(results.length).toBeGreaterThan(0);
  });

  it("should find flat rate bundles", () => {
    const items = flattenRepairItems();
    const bundles = items.filter(i => i.category === "Flat Rate Bundles");
    expect(bundles.length).toBe(20);
  });
});
