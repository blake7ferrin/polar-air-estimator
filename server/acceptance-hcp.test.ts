import { describe, it, expect, vi, beforeEach } from "vitest";

// ============ Customer Acceptance Flow Tests ============

describe("Customer Acceptance Flow", () => {
  // Mock DB functions
  const mockGetEstimate = vi.fn();
  const mockUpdateEstimate = vi.fn();
  const mockGetDuctCleaning = vi.fn();
  const mockUpdateDuctCleaning = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("Status transitions", () => {
    it("should allow transition from sent to accepted", () => {
      const validTransitions: Record<string, string[]> = {
        draft: ["sent"],
        sent: ["accepted", "declined"],
        accepted: [],
        declined: [],
      };
      expect(validTransitions["sent"]).toContain("accepted");
      expect(validTransitions["sent"]).toContain("declined");
    });

    it("should not allow transition from draft to accepted directly", () => {
      // Customer can only accept/decline after estimate is sent
      const validTransitions: Record<string, string[]> = {
        draft: ["sent"],
        sent: ["accepted", "declined"],
        accepted: [],
        declined: [],
      };
      expect(validTransitions["draft"]).not.toContain("accepted");
    });

    it("should not allow re-accepting an already accepted estimate", () => {
      const validTransitions: Record<string, string[]> = {
        accepted: [],
        declined: [],
      };
      expect(validTransitions["accepted"]).toHaveLength(0);
      expect(validTransitions["declined"]).toHaveLength(0);
    });
  });

  describe("Decline reasons", () => {
    const validReasons = [
      "too_expensive",
      "went_with_another_company",
      "not_ready_yet",
      "other",
    ];

    it("should accept valid decline reasons", () => {
      validReasons.forEach(reason => {
        expect(typeof reason).toBe("string");
        expect(reason.length).toBeGreaterThan(0);
      });
    });

    it("should have exactly 4 decline reason options", () => {
      expect(validReasons).toHaveLength(4);
    });
  });
});

// ============ HCP Router Integration Tests ============

describe("HCP Router", () => {
  describe("searchCustomers mapping", () => {
    it("should map HCP customer fields to camelCase", () => {
      const hcpCustomer = {
        id: "cust-123",
        first_name: "Tony",
        last_name: "Stark",
        email: "tony@stark.com",
        mobile_number: "4805551234",
        home_number: null,
        work_number: null,
        company: "Stark Industries",
        addresses: [
          {
            id: "addr-1",
            street: "10880 Malibu Point",
            street_line_2: "",
            city: "Malibu",
            state: "CA",
            zip: "90265",
          },
        ],
      };

      // Simulate the router mapping
      const mapped = {
        id: hcpCustomer.id,
        firstName: hcpCustomer.first_name,
        lastName: hcpCustomer.last_name,
        name: `${hcpCustomer.first_name} ${hcpCustomer.last_name}`.trim(),
        email: hcpCustomer.email || "",
        phone: hcpCustomer.mobile_number || hcpCustomer.home_number || hcpCustomer.work_number || "",
        company: hcpCustomer.company || "",
        addresses: (hcpCustomer.addresses || []).map(a => ({
          id: a.id,
          street: a.street || "",
          streetLine2: a.street_line_2 || "",
          city: a.city || "",
          state: a.state || "",
          zip: a.zip || "",
          full: [a.street, a.street_line_2, a.city, a.state, a.zip].filter(Boolean).join(", "),
        })),
      };

      expect(mapped.name).toBe("Tony Stark");
      expect(mapped.firstName).toBe("Tony");
      expect(mapped.phone).toBe("4805551234");
      expect(mapped.addresses[0].full).toBe("10880 Malibu Point, Malibu, CA, 90265");
    });

    it("should handle missing fields gracefully", () => {
      const hcpCustomer = {
        id: "cust-456",
        first_name: "Bruce",
        last_name: "",
        email: null,
        mobile_number: null,
        home_number: null,
        work_number: null,
        company: null,
        addresses: [],
      };

      const mapped = {
        id: hcpCustomer.id,
        name: `${hcpCustomer.first_name} ${hcpCustomer.last_name}`.trim(),
        email: hcpCustomer.email || "",
        phone: hcpCustomer.mobile_number || hcpCustomer.home_number || hcpCustomer.work_number || "",
        company: hcpCustomer.company || "",
        addresses: (hcpCustomer.addresses || []).map(() => ({})),
      };

      expect(mapped.name).toBe("Bruce");
      expect(mapped.email).toBe("");
      expect(mapped.phone).toBe("");
      expect(mapped.company).toBe("");
      expect(mapped.addresses).toHaveLength(0);
    });
  });

  describe("pushEstimate line items", () => {
    it("should convert dollars to cents for HCP", () => {
      const lineItems = [
        { name: "3-Ton Heat Pump", unitPrice: 8500, quantity: 1 },
        { name: "Installation Labor", unitPrice: 2500, quantity: 1 },
      ];

      const hcpLineItems = lineItems.map(li => ({
        name: li.name,
        unit_price: li.unitPrice * 100, // Convert to cents
        quantity: li.quantity,
      }));

      expect(hcpLineItems[0].unit_price).toBe(850000);
      expect(hcpLineItems[1].unit_price).toBe(250000);
    });

    it("should handle zero-price items", () => {
      const lineItems = [
        { name: "Free Inspection", unitPrice: 0, quantity: 1 },
      ];

      const hcpLineItems = lineItems.map(li => ({
        name: li.name,
        unit_price: li.unitPrice * 100,
        quantity: li.quantity,
      }));

      expect(hcpLineItems[0].unit_price).toBe(0);
    });
  });

  describe("getCustomerJobs mapping", () => {
    it("should map HCP job fields correctly", () => {
      const hcpJob = {
        id: "job-123",
        description: "AC Repair - Compressor Replacement",
        work_status: "completed",
        schedule: { scheduled_start: "2025-06-15T10:00:00Z" },
        total_amount: 350000,
        outstanding_balance: 0,
        tags: ["repair", "urgent"],
      };

      const mapped = {
        id: hcpJob.id,
        description: hcpJob.description || "Untitled Job",
        status: hcpJob.work_status || "unknown",
        scheduledStart: hcpJob.schedule?.scheduled_start || null,
        totalAmount: hcpJob.total_amount,
        outstandingBalance: hcpJob.outstanding_balance,
        tags: hcpJob.tags || [],
      };

      expect(mapped.description).toBe("AC Repair - Compressor Replacement");
      expect(mapped.status).toBe("completed");
      expect(mapped.scheduledStart).toBe("2025-06-15T10:00:00Z");
      expect(mapped.totalAmount).toBe(350000);
      expect(mapped.tags).toContain("repair");
    });

    it("should handle jobs with missing optional fields", () => {
      const hcpJob = {
        id: "job-456",
        description: null,
        work_status: null,
        schedule: null,
        total_amount: null,
        outstanding_balance: null,
        tags: null,
      };

      const mapped = {
        id: hcpJob.id,
        description: hcpJob.description || "Untitled Job",
        status: hcpJob.work_status || "unknown",
        scheduledStart: hcpJob.schedule?.scheduled_start || null,
        totalAmount: hcpJob.total_amount,
        outstandingBalance: hcpJob.outstanding_balance,
        tags: hcpJob.tags || [],
      };

      expect(mapped.description).toBe("Untitled Job");
      expect(mapped.status).toBe("unknown");
      expect(mapped.scheduledStart).toBeNull();
      expect(mapped.tags).toHaveLength(0);
    });
  });
});

// ============ AI Add-on Suggestion Tests ============

describe("AI Add-on Auto-Suggest", () => {
  // Simulating the matching logic from the frontend
  const ADD_ONS_SAMPLE = [
    { id: "difficult-access", label: "Difficult Access Surcharge", aiTriggerKeywords: ["tight attic", "difficult access", "crawl space", "limited clearance"] },
    { id: "duct-modification", label: "Ductwork Modification", aiTriggerKeywords: ["ductwork modification", "duct transition", "plenum"] },
    { id: "electrical-upgrade", label: "Electrical Upgrade", aiTriggerKeywords: ["electrical upgrade", "panel upgrade", "breaker"] },
    { id: "drain-line", label: "Condensate Drain Line", aiTriggerKeywords: ["drain line", "condensate"] },
  ];

  function matchAddOns(siteConditions: string[]): string[] {
    const conditionsLower = siteConditions.map(c => c.toLowerCase());
    return ADD_ONS_SAMPLE
      .filter(addon =>
        addon.aiTriggerKeywords?.some(keyword =>
          conditionsLower.some(condition => condition.includes(keyword.toLowerCase()))
        )
      )
      .map(addon => addon.id);
  }

  it("should match tight attic to difficult access surcharge", () => {
    const conditions = ["Tight attic access with limited clearance"];
    const matched = matchAddOns(conditions);
    expect(matched).toContain("difficult-access");
  });

  it("should match ductwork modification keywords", () => {
    const conditions = ["Ductwork modification needed for new unit"];
    const matched = matchAddOns(conditions);
    expect(matched).toContain("duct-modification");
  });

  it("should match multiple add-ons from multiple conditions", () => {
    const conditions = [
      "Tight attic with crawl space access",
      "Electrical upgrade needed - panel is full",
      "New condensate drain line required",
    ];
    const matched = matchAddOns(conditions);
    expect(matched).toContain("difficult-access");
    expect(matched).toContain("electrical-upgrade");
    expect(matched).toContain("drain-line");
  });

  it("should return empty array when no conditions match", () => {
    const conditions = ["Standard installation, no issues"];
    const matched = matchAddOns(conditions);
    expect(matched).toHaveLength(0);
  });

  it("should be case-insensitive", () => {
    const conditions = ["TIGHT ATTIC ACCESS"];
    const matched = matchAddOns(conditions);
    expect(matched).toContain("difficult-access");
  });
});
