import { z } from "zod";

const configSchema = z.object({
  HCP_API_KEY: z.string().optional(),
  HCP_BEARER_TOKEN: z.string().optional(),
  HCP_AUTH_SCHEME: z.enum(["auto", "token", "bearer", "authorization"]).default("auto"),
  HCP_BASE_URL: z.string().url().default("https://api.housecallpro.com"),
});

type AuthScheme = z.infer<typeof configSchema>["HCP_AUTH_SCHEME"];

export class HousecallOperatorError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = "HousecallOperatorError";
  }
}

function normalizeQueryValue(value: unknown): string[] {
  if (value === undefined || value === null) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => normalizeQueryValue(item));
  }

  return [String(value)];
}

export interface HousecallOperatorConfig {
  apiKey?: string;
  bearerToken?: string;
  authScheme: AuthScheme;
  baseUrl: string;
}

export function loadHousecallOperatorConfig(
  env: NodeJS.ProcessEnv = process.env,
): HousecallOperatorConfig {
  const parsed = configSchema.parse(env);
  return {
    apiKey: parsed.HCP_API_KEY,
    bearerToken: parsed.HCP_BEARER_TOKEN,
    authScheme: parsed.HCP_AUTH_SCHEME,
    baseUrl: parsed.HCP_BASE_URL.replace(/\/+$/, ""),
  };
}

export class HousecallOperatorClient {
  constructor(private readonly config: HousecallOperatorConfig) {}

  private buildHeaders(hasBody = false): Headers {
    const headers = new Headers({
      Accept: "application/json",
    });

    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }

    const credential = this.config.bearerToken ?? this.config.apiKey;
    if (!credential) {
      return headers;
    }

    const scheme = this.config.authScheme === "auto"
      ? (this.config.bearerToken ? "bearer" : "token")
      : this.config.authScheme;

    switch (scheme) {
      case "token":
        headers.set("Authorization", `Token ${credential}`);
        break;
      case "authorization":
        headers.set("Authorization", credential);
        break;
      case "bearer":
      default:
        headers.set("Authorization", `Bearer ${credential}`);
        break;
    }

    return headers;
  }

  private buildUrl(path: string, query?: Record<string, unknown>) {
    const url = new URL(path.startsWith("/") ? path : `/${path}`, this.config.baseUrl);
    for (const [key, value] of Object.entries(query ?? {})) {
      for (const normalized of normalizeQueryValue(value)) {
        url.searchParams.append(key, normalized);
      }
    }
    return url.toString();
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options?: { query?: Record<string, unknown>; body?: unknown },
  ): Promise<T> {
    const response = await fetch(this.buildUrl(path, options?.query), {
      method,
      headers: this.buildHeaders(options?.body !== undefined),
      body: options?.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const contentType = response.headers.get("content-type") ?? "";
    const body = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : await response.text().catch(() => "");

    if (!response.ok) {
      throw new HousecallOperatorError(
        `Housecall Pro request failed: ${response.status} ${response.statusText}`,
        response.status,
        body,
      );
    }

    return body as T;
  }

  get<T = unknown>(path: string, query?: Record<string, unknown>) {
    return this.request<T>("GET", path, { query });
  }

  post<T = unknown>(path: string, body?: unknown, query?: Record<string, unknown>) {
    return this.request<T>("POST", path, { body, query });
  }
}

export interface HousecallListResponse<T> {
  customers?: T[];
  jobs?: T[];
  invoices?: T[];
  estimates?: T[];
  employees?: T[];
  leads?: T[];
  [key: string]: unknown;
}

export interface HcpCustomerRecord {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  company?: string | null;
  email?: string | null;
  mobile_number?: string | null;
  home_number?: string | null;
  work_number?: string | null;
  addresses?: Array<{
    id?: string;
    street?: string | null;
    street_line_2?: string | null;
    city?: string | null;
    state?: string | null;
    zip?: string | null;
    country?: string | null;
  }>;
  tags?: string[];
}

export interface HcpJobRecord {
  id: string;
  description?: string | null;
  work_status?: string | null;
  schedule?: {
    scheduled_start?: string | null;
    scheduled_end?: string | null;
    arrival_window?: number | null;
  } | null;
  customer?: {
    id?: string;
    first_name?: string | null;
    last_name?: string | null;
    company?: string | null;
  } | null;
  address?: {
    street?: string | null;
    city?: string | null;
    state?: string | null;
    zip?: string | null;
  } | null;
  assigned_employees?: Array<{
    id?: string;
    first_name?: string | null;
    last_name?: string | null;
  }>;
  invoice_number?: string | null;
  total_amount?: number | null;
  outstanding_balance?: number | null;
}

export interface HcpInvoiceRecord {
  id: string;
  invoice_number?: string | null;
  status?: string | null;
  amount?: number | null;
  due_amount?: number | null;
  due_at?: string | null;
  customer?: {
    first_name?: string | null;
    last_name?: string | null;
    company?: string | null;
  } | null;
}

export interface HcpEstimateRecord {
  id: string;
  estimate_number?: string | null;
  work_status?: string | null;
  created_at?: string | null;
  customer?: {
    first_name?: string | null;
    last_name?: string | null;
    company?: string | null;
  } | null;
  options?: Array<{
    id?: string;
    name?: string | null;
    total_amount?: number | null;
    approval_status?: string | null;
  }>;
}

export interface HcpLeadRecord {
  id: string;
  status?: string | null;
  pipeline_status?: string | null;
  lead_source?: string | null;
  customer?: {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    mobile_number?: string | null;
  } | null;
}

export interface HcpEmployeeRecord {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  role?: string | null;
}

export function createHousecallOperatorClient() {
  return new HousecallOperatorClient(loadHousecallOperatorConfig());
}
