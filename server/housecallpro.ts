import { ENV } from "./_core/env";

const HCP_BASE_URL = "https://api.housecallpro.com";

interface HCPRequestOptions {
  method?: string;
  path: string;
  params?: Record<string, string>;
  body?: unknown;
}

async function hcpFetch<T = unknown>({ method = "GET", path, params, body }: HCPRequestOptions): Promise<T> {
  const url = new URL(path, HCP_BASE_URL);
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  }

  const headers: Record<string, string> = {
    Authorization: `Token ${ENV.hcpApiKey}`,
    "Content-Type": "application/json",
  };

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HCP API error ${res.status}: ${text}`);
  }

  return res.json() as Promise<T>;
}

// ============ Types ============

export interface HCPCustomer {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  mobile_number: string;
  home_number: string;
  work_number: string;
  company: string;
  notifications_enabled: boolean;
  tags: string[];
  addresses: HCPAddress[];
  lead_source: string | null;
}

export interface HCPAddress {
  id: string;
  type: string;
  street: string;
  street_line_2: string;
  city: string;
  state: string;
  zip: string;
  country: string;
}

export interface HCPJob {
  id: string;
  customer_id: string;
  description: string;
  customer_name: string;
  address: HCPAddress | null;
  schedule: {
    scheduled_start: string | null;
    scheduled_end: string | null;
    arrival_window_start: string | null;
    arrival_window_end: string | null;
  } | null;
  invoice_number: string | null;
  total_amount: number | null;
  outstanding_balance: number | null;
  work_status: string;
  work_timestamps: Record<string, string | null>;
  tags: string[];
  lead_source: string | null;
}

export interface HCPLineItem {
  name: string;
  description?: string;
  unit_price: number;
  quantity: number;
  unit_cost?: number;
}

export interface HCPEstimateOption {
  id: string;
  name: string;
  option_number: string;
  total_amount: number;
  approval_status: string | null;
  status: string;
}

export interface HCPEstimate {
  id: string;
  estimate_number: string;
  work_status: string;
  customer: HCPCustomer;
  options: HCPEstimateOption[];
  created_at: string;
}

interface HCPListResponse<T> {
  customers?: T[];
  jobs?: T[];
  estimates?: T[];
  total_items?: number;
  total_pages?: number;
  page?: number;
}

// ============ Customer Operations ============

export async function searchCustomers(query: string): Promise<HCPCustomer[]> {
  const data = await hcpFetch<HCPListResponse<HCPCustomer>>({
    path: "/customers",
    params: { q: query, page_size: "20" },
  });
  return data.customers || [];
}

export async function getCustomer(customerId: string): Promise<HCPCustomer> {
  return hcpFetch<HCPCustomer>({ path: `/customers/${customerId}` });
}

export async function createCustomer(customer: {
  first_name: string;
  last_name: string;
  email?: string;
  mobile_number?: string;
  home_number?: string;
  company?: string;
  notifications_enabled?: boolean;
  addresses?: Array<{
    type?: string;
    street?: string;
    street_line_2?: string;
    city?: string;
    state?: string;
    zip?: string;
    country?: string;
  }>;
}): Promise<HCPCustomer> {
  return hcpFetch<HCPCustomer>({
    method: "POST",
    path: "/customers",
    body: customer,
  });
}

// ============ Job Operations ============

export async function getCustomerJobs(customerId: string): Promise<HCPJob[]> {
  const data = await hcpFetch<HCPListResponse<HCPJob>>({
    path: "/jobs",
    params: { customer_id: customerId, page_size: "50" },
  });
  return data.jobs || [];
}

// ============ Estimate Operations ============

export async function createEstimateInHCP(estimate: {
  customer_id: string;
  address_id?: string;
  estimateUrl?: string;  // If provided, appended as a $0 line item in each option
  options: Array<{
    name: string;
    line_items: Array<{
      name: string;
      description?: string;
      unit_price: number;  // in cents
      quantity: number;
      unit_cost?: number;
    }>;
  }>;
}): Promise<HCPEstimate> {
  const { estimateUrl, ...rest } = estimate;

  // Append a $0 "View Full Estimate" line item to each option when a URL is provided
  const optionsWithLink = estimateUrl
    ? rest.options.map(opt => ({
        ...opt,
        line_items: [
          ...opt.line_items,
          {
            name: "View Full Estimate",
            description: estimateUrl,
            unit_price: 0,
            quantity: 1,
            unit_cost: 0,
          },
        ],
      }))
    : rest.options;

  return hcpFetch<HCPEstimate>({
    method: "POST",
    path: "/estimates",
    body: { ...rest, options: optionsWithLink },
  });
}

// ============ Connection Test ============

export async function testConnection(): Promise<{ connected: boolean; customerCount: number; error?: string }> {
  try {
    const data = await hcpFetch<HCPListResponse<HCPCustomer>>({
      path: "/customers",
      params: { page_size: "1" },
    });
    return {
      connected: true,
      customerCount: data.total_items || 0,
    };
  } catch (err: any) {
    return {
      connected: false,
      customerCount: 0,
      error: err.message || "Unknown error",
    };
  }
}
