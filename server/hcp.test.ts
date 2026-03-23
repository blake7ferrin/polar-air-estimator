import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the ENV module
vi.mock("./_core/env", () => ({
  ENV: {
    hcpApiKey: "70de441dbc494a09b2e712a3a465164b",
  },
}));

// Mock fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

import { testConnection, searchCustomers, createCustomer, getCustomerJobs, createEstimateInHCP } from "./housecallpro";

describe("Housecall Pro Integration", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it("testConnection returns connected when API responds", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ customers: [{ id: "1" }], total_items: 197 }),
    });

    const result = await testConnection();
    expect(result.connected).toBe(true);
    expect(result.customerCount).toBe(197);

    // Verify auth header
    const [url, opts] = mockFetch.mock.calls[0];
    expect(opts.headers.Authorization).toBe("Token 70de441dbc494a09b2e712a3a465164b");
    expect(url).toContain("/customers");
  });

  it("testConnection returns error on failure", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => "Unauthorized",
    });

    const result = await testConnection();
    expect(result.connected).toBe(false);
    expect(result.error).toContain("401");
  });

  it("searchCustomers sends query param", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ customers: [{ id: "c1", first_name: "Tony", last_name: "Stark" }] }),
    });

    const results = await searchCustomers("Stark");
    expect(results).toHaveLength(1);
    expect(results[0].first_name).toBe("Tony");

    const [url] = mockFetch.mock.calls[0];
    expect(url).toContain("q=Stark");
  });

  it("createCustomer sends POST with body", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: "new-1", first_name: "Bruce", last_name: "Wayne" }),
    });

    const result = await createCustomer({
      first_name: "Bruce",
      last_name: "Wayne",
      email: "bruce@wayne.com",
      mobile_number: "5551234567",
    });

    expect(result.id).toBe("new-1");
    const [, opts] = mockFetch.mock.calls[0];
    expect(opts.method).toBe("POST");
    const body = JSON.parse(opts.body);
    expect(body.first_name).toBe("Bruce");
  });

  it("getCustomerJobs fetches jobs by customer_id", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        jobs: [
          { id: "j1", customer_id: "c1", description: "AC Repair", work_status: "completed" },
          { id: "j2", customer_id: "c1", description: "Tune-up", work_status: "scheduled" },
        ],
      }),
    });

    const jobs = await getCustomerJobs("c1");
    expect(jobs).toHaveLength(2);
    expect(jobs[0].description).toBe("AC Repair");

    const [url] = mockFetch.mock.calls[0];
    expect(url).toContain("customer_id=c1");
  });

  it("createEstimateInHCP sends estimate with options array to HCP", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "est-1",
        estimate_number: "EST-001",
        work_status: "needs scheduling",
        options: [
          { id: "opt-1", name: "Good — Repair Option", total_amount: 48000, status: "needs scheduling", option_number: "1", approval_status: null },
          { id: "opt-2", name: "Better — Repair Option", total_amount: 72500, status: "needs scheduling", option_number: "2", approval_status: null },
        ],
      }),
    });

    const result = await createEstimateInHCP({
      customer_id: "c1",
      options: [
        {
          name: "Good — Repair Option",
          line_items: [
            { name: "Capacitor Replacement", unit_price: 29500, quantity: 1 },
            { name: "Service Call", unit_price: 18500, quantity: 1 },
          ],
        },
        {
          name: "Better — Repair Option",
          line_items: [
            { name: "Capacitor Replacement", unit_price: 29500, quantity: 1 },
            { name: "Contactor Replacement", unit_price: 24500, quantity: 1 },
            { name: "Service Call", unit_price: 18500, quantity: 1 },
          ],
        },
      ],
    });

    expect(result.id).toBe("est-1");
    expect(result.options).toHaveLength(2);
    const [, opts] = mockFetch.mock.calls[0];
    expect(opts.method).toBe("POST");
    const body = JSON.parse(opts.body);
    // Must use options array format (not top-level line_items)
    expect(body.options).toHaveLength(2);
    expect(body.options[0].name).toBe("Good \u2014 Repair Option");
    expect(body.options[0].line_items).toHaveLength(2);
    expect(body.options[1].line_items).toHaveLength(3);
    // Must NOT have top-level line_items
    expect(body.line_items).toBeUndefined();
  });
});
