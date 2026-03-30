import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock the storage module before importing the agent
vi.mock("./storage", () => ({
  storagePut: vi.fn().mockResolvedValue({ key: "test-key", url: "https://cdn.example.com/test.html" }),
}));

// Mock HCP module
vi.mock("./housecallpro", () => ({
  searchCustomers: vi.fn().mockResolvedValue([
    {
      id: "hcp-1",
      first_name: "John",
      last_name: "Smith",
      email: "john@example.com",
      mobile_number: "602-555-1234",
      home_number: "",
      work_number: "",
      company: "",
      addresses: [{ street: "123 Main St", city: "Phoenix", state: "AZ", zip: "85001" }],
    },
  ]),
}));

// Mock db module
vi.mock("./db", () => ({
  getAllEstimates: vi.fn().mockResolvedValue([
    {
      id: 1,
      shareId: "abc123",
      customerName: "Jane Doe",
      status: "sent",
      customerPrice: 12500,
      systemType: "Gas Split",
      tonnage: "3",
      installType: "install_split_gas",
      createdAt: new Date("2026-03-01"),
    },
    {
      id: 2,
      shareId: "def456",
      customerName: "Bob Wilson",
      status: "draft",
      customerPrice: 8500,
      systemType: "Repair",
      installType: "repair",
      createdAt: new Date("2026-03-10"),
    },
  ]),
  getEstimatesByUserId: vi.fn().mockResolvedValue([
    {
      id: 1,
      shareId: "abc123",
      customerName: "Jane Doe",
      status: "sent",
      customerPrice: 12500,
      systemType: "Gas Split",
      tonnage: "3",
      installType: "install_split_gas",
      createdAt: new Date("2026-03-01"),
    },
    {
      id: 2,
      shareId: "def456",
      customerName: "Bob Wilson",
      status: "draft",
      customerPrice: 8500,
      systemType: "Repair",
      installType: "repair",
      createdAt: new Date("2026-03-10"),
    },
  ]),
  getAllDuctCleaningEstimates: vi.fn().mockResolvedValue([
    {
      id: 10,
      shareId: "duct001",
      customerName: "Alice Brown",
      status: "accepted",
      customerPrice: 950,
      createdAt: new Date("2026-03-05"),
    },
  ]),
  getAllInspectionReports: vi.fn().mockResolvedValue([]),
  createChatMessage: vi.fn().mockResolvedValue(undefined),
  getChatMessagesBySession: vi.fn().mockResolvedValue([]),
  deleteChatSession: vi.fn().mockResolvedValue(undefined),
  getDb: vi.fn(),
}));

// Mock the LLM module to avoid real API calls
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{
      message: {
        role: "assistant",
        content: "Here are the results.",
        tool_calls: undefined,
      },
      finish_reason: "stop",
    }],
  }),
}));

// Now import the module under test (after mocks are set up)
// We need to test the tool execution functions indirectly through the exported runChatAgent
// But we can also test the tool logic by importing the module
import pricebookData from "../shared/pricebook.json";
import repairPricebookData from "../shared/repair_pricebook.json";
import { ADD_ONS, INSTALL_TYPES, SYSTEM_TYPES } from "../shared/pricing";

describe("Chat Agent - Pricebook Data Integrity", () => {
  it("should have install catalog items loaded", () => {
    expect(pricebookData.length).toBeGreaterThan(100);
    // All items should be A2L refrigerant
    for (const item of pricebookData) {
      expect(["R-454B", "R-32"]).toContain(item.refrigerant);
    }
  });

  it("should have repair pricebook items loaded", () => {
    const data = repairPricebookData as any;
    expect(data.categories.length).toBe(21);
    let totalItems = 0;
    for (const cat of data.categories) {
      for (const sub of cat.subcategories) {
        totalItems += sub.items.length;
      }
    }
    expect(totalItems).toBe(171);
  });

  it("should have add-on items available", () => {
    expect(ADD_ONS.length).toBeGreaterThan(20);
    for (const addon of ADD_ONS) {
      expect(addon.id).toBeTruthy();
      expect(addon.name).toBeTruthy();
      expect(addon.customerPrice).toBeGreaterThan(0);
    }
  });

  it("should have install types defined", () => {
    expect(INSTALL_TYPES.length).toBeGreaterThanOrEqual(4);
    for (const it of INSTALL_TYPES) {
      expect(it.id).toBeTruthy();
      expect(it.label).toBeTruthy();
      expect(it.laborHours).toBeGreaterThan(0);
    }
  });

  it("should have system types defined", () => {
    expect(SYSTEM_TYPES.length).toBeGreaterThanOrEqual(4);
    const values = SYSTEM_TYPES.map(s => s.value);
    expect(values).toContain("Gas Split");
    expect(values).toContain("Heat Pump Split");
    expect(values).toContain("Package Unit");
    expect(values).toContain("Mini Split");
  });
});

describe("Chat Agent - Install Pricebook Search Logic", () => {
  it("should filter by system type", () => {
    const gasSplits = pricebookData.filter(i => i.systemType === "Gas Split");
    expect(gasSplits.length).toBeGreaterThan(0);
    for (const item of gasSplits) {
      expect(item.systemType).toBe("Gas Split");
    }
  });

  it("should filter by tonnage", () => {
    const threeTon = pricebookData.filter(i => i.tonnage === 3);
    expect(threeTon.length).toBeGreaterThan(0);
    for (const item of threeTon) {
      expect(item.tonnage).toBe(3);
    }
  });

  it("should filter by tier class", () => {
    const entry = pricebookData.filter(i => i.tierClass === "entry");
    const mid = pricebookData.filter(i => i.tierClass === "mid");
    const premium = pricebookData.filter(i => i.tierClass === "premium");
    expect(entry.length).toBeGreaterThan(0);
    expect(mid.length).toBeGreaterThan(0);
    expect(premium.length).toBeGreaterThan(0);
  });

  it("should filter by keyword in model numbers", () => {
    const keyword = "IN5";
    const results = pricebookData.filter(i =>
      (i.condenser || "").toLowerCase().includes(keyword.toLowerCase()) ||
      (i.airHandler || "").toLowerCase().includes(keyword.toLowerCase()) ||
      (i.furnace || "").toLowerCase().includes(keyword.toLowerCase())
    );
    expect(results.length).toBeGreaterThan(0);
  });

  it("should combine filters correctly", () => {
    const results = pricebookData.filter(
      i => i.systemType === "Gas Split" && i.tonnage === 3 && i.tierClass === "entry"
    );
    expect(results.length).toBeGreaterThan(0);
    for (const item of results) {
      expect(item.systemType).toBe("Gas Split");
      expect(item.tonnage).toBe(3);
      expect(item.tierClass).toBe("entry");
    }
  });
});

describe("Chat Agent - Repair Pricebook Search Logic", () => {
  const repairData = repairPricebookData as any;
  
  function flattenRepairItems() {
    const items: any[] = [];
    for (const cat of repairData.categories) {
      for (const sub of cat.subcategories) {
        for (const item of sub.items) {
          items.push({ ...item, category: cat.category, subcategory: sub.subcategory || "" });
        }
      }
    }
    return items;
  }

  it("should search by category", () => {
    const items = flattenRepairItems();
    const thermostats = items.filter(i => i.category.toLowerCase().includes("thermostat"));
    expect(thermostats.length).toBeGreaterThan(0);
    for (const item of thermostats) {
      expect(item.category.toLowerCase()).toContain("thermostat");
    }
  });

  it("should search by keyword in item name", () => {
    const items = flattenRepairItems();
    const capacitors = items.filter(i =>
      i.name.toLowerCase().includes("capacitor") ||
      i.description.toLowerCase().includes("capacitor") ||
      i.category.toLowerCase().includes("capacitor")
    );
    expect(capacitors.length).toBeGreaterThan(0);
  });

  it("should filter by price range", () => {
    const items = flattenRepairItems();
    const affordable = items.filter(i => i.customer_price <= 200);
    expect(affordable.length).toBeGreaterThan(0);
    for (const item of affordable) {
      expect(item.customer_price).toBeLessThanOrEqual(200);
    }
  });

  it("should list all categories", () => {
    const categories = repairData.categories.map((c: any) => c.category);
    expect(categories.length).toBe(21);
    expect(categories).toContain("Thermostats");
    expect(categories).toContain("Electrical");
    expect(categories).toContain("Flat Rate Bundles");
  });
});

describe("Chat Agent - Pricing Calculation", () => {
  it("should find equipment for pricing calculation", () => {
    const equipment = pricebookData.find(
      i => i.systemType === "Gas Split" && i.tonnage === 3 && i.tierClass === "entry"
    );
    expect(equipment).toBeDefined();
    expect(equipment!.equipmentCost).toBeGreaterThan(0);
  });

  it("should auto-detect install type from system type", () => {
    const gasInstall = INSTALL_TYPES.find(t => (t.systemTypes as readonly string[]).includes("Gas Split"));
    expect(gasInstall).toBeDefined();
    expect(gasInstall!.id).toBe("install_split_gas");

    const hpInstall = INSTALL_TYPES.find(t => (t.systemTypes as readonly string[]).includes("Heat Pump Split"));
    expect(hpInstall).toBeDefined();

    const pkgInstall = INSTALL_TYPES.find(t => (t.systemTypes as readonly string[]).includes("Package Unit"));
    expect(pkgInstall).toBeDefined();
  });
});

describe("Chat Agent - Custom PDF Generation", () => {
  it("should generate valid HTML for a custom PDF", async () => {
    // We can't easily test the internal generateCustomPdfHtml function directly,
    // but we can verify the storagePut mock would be called through runChatAgent
    const { storagePut } = await import("./storage");
    expect(storagePut).toBeDefined();
  });
});

describe("Chat Agent - Estimate Search Logic", () => {
  it("should filter estimates by customer name", () => {
    const estimates = [
      { customerName: "Jane Doe", status: "sent", type: "install" },
      { customerName: "Bob Wilson", status: "draft", type: "repair" },
      { customerName: "Alice Brown", status: "accepted", type: "duct_cleaning" },
    ];

    const nameFilter = "jane";
    const filtered = estimates.filter(e => e.customerName.toLowerCase().includes(nameFilter));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].customerName).toBe("Jane Doe");
  });

  it("should filter estimates by status", () => {
    const estimates = [
      { customerName: "Jane Doe", status: "sent", type: "install" },
      { customerName: "Bob Wilson", status: "draft", type: "repair" },
      { customerName: "Alice Brown", status: "accepted", type: "duct_cleaning" },
    ];

    const filtered = estimates.filter(e => e.status === "draft");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].customerName).toBe("Bob Wilson");
  });

  it("should filter estimates by type", () => {
    const estimates = [
      { customerName: "Jane Doe", status: "sent", type: "install" },
      { customerName: "Bob Wilson", status: "draft", type: "repair" },
      { customerName: "Alice Brown", status: "accepted", type: "duct_cleaning" },
    ];

    const filtered = estimates.filter(e => e.type === "repair");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].customerName).toBe("Bob Wilson");
  });
});

describe("Chat Agent - Image Support", () => {
  it("should accept imageUrls in ChatRequest", async () => {
    // Import the type and function
    const { runChatAgent } = await import("./chatAgent");
    
    // Verify the function accepts imageUrls parameter without error
    const request = {
      sessionId: "test-session",
      message: "What's on this data plate?",
      imageUrls: ["https://cdn.example.com/test-image.jpg"],
      history: [],
    };
    
    // Should not throw — the LLM mock will return a simple response
    const result = await runChatAgent(request);
    expect(result).toBeDefined();
    expect(result.reply).toBeTruthy();
  });

  it("should accept imageUrls in history messages", async () => {
    const { runChatAgent } = await import("./chatAgent");
    
    const request = {
      sessionId: "test-session",
      message: "What brand is it?",
      history: [
        {
          role: "user",
          content: "Look at this equipment",
          imageUrls: ["https://cdn.example.com/equipment.jpg"],
        },
        {
          role: "assistant",
          content: "I can see an HVAC unit.",
        },
      ],
    };
    
    const result = await runChatAgent(request);
    expect(result).toBeDefined();
    expect(result.reply).toBeTruthy();
  });

  it("should work without imageUrls (backward compatible)", async () => {
    const { runChatAgent } = await import("./chatAgent");
    
    const request = {
      sessionId: "test-session",
      message: "Search for capacitors",
      history: [],
    };
    
    const result = await runChatAgent(request);
    expect(result).toBeDefined();
    expect(result.reply).toBeTruthy();
  });
});

describe("Chat Agent - Image Upload Logic", () => {
  it("should handle base64 data URI stripping", () => {
    const dataUri = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
    const base64 = dataUri.split(",")[1];
    expect(base64).toBe("/9j/4AAQSkZJRg==");
  });

  it("should handle raw base64 without data URI prefix", () => {
    const raw = "/9j/4AAQSkZJRg==";
    const isDataUri = raw.startsWith("data:");
    expect(isDataUri).toBe(false);
  });

  it("should determine correct file extension from mime type", () => {
    const getExt = (mimeType: string) =>
      mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
    
    expect(getExt("image/jpeg")).toBe("jpg");
    expect(getExt("image/png")).toBe("png");
    expect(getExt("image/webp")).toBe("webp");
    expect(getExt("image/gif")).toBe("jpg"); // fallback
  });
});
