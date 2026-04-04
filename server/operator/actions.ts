import { nanoid } from "nanoid";

import { createHousecallOperatorClient, HousecallOperatorError, type HcpCustomerRecord, type HousecallListResponse } from "./housecallMcp";
import { loadPendingOperatorAction, savePendingOperatorAction, type OperatorPendingAction } from "./memory";

export interface OperatorActionExecutionResult {
  reply: string;
  result?: unknown;
}

function normalizePhone(value: string | undefined) {
  return value?.replace(/[^\d+]/g, "").trim();
}

function formatName(firstName?: string, lastName?: string, fallback?: string) {
  return [firstName, lastName].filter(Boolean).join(" ").trim() || fallback || "Unknown";
}

async function searchCustomers(query: string) {
  const client = createHousecallOperatorClient();
  const response = await client.get<HousecallListResponse<HcpCustomerRecord>>("/customers", {
    q: query,
    page_size: 5,
  });
  return response.customers ?? [];
}

function extractEmail(input: string) {
  return input.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
}

function extractPhone(input: string) {
  return input.match(/(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/)?.[0];
}

function extractDollarAmount(input: string) {
  const match = input.match(/\$?\s?(\d[\d,]*(?:\.\d{1,2})?)/);
  if (!match) {
    return undefined;
  }

  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? Math.round(value * 100) : undefined;
}

function extractAddressBlock(input: string) {
  const match = input.match(/\bat\s+(.+)/i);
  return match?.[1]?.trim();
}

function extractNameAfter(input: string, marker: RegExp) {
  const match = input.match(marker);
  return match?.[1]?.trim();
}

function splitName(fullName: string | undefined) {
  if (!fullName) {
    return { firstName: undefined, lastName: undefined };
  }

  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: undefined, lastName: undefined };
  }

  if (parts.length === 1) {
    return { firstName: parts[0], lastName: undefined };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

function summarizeMissingFields(missingFields: string[]) {
  if (!missingFields.length) {
    return "Ready to execute.";
  }

  return `Still need: ${missingFields.join(", ")}.`;
}

export async function draftOperatorAction(sessionId: string, message: string): Promise<OperatorPendingAction | null> {
  const normalized = message.toLowerCase();

  if (normalized.includes("create customer") || normalized.includes("add customer") || normalized.includes("new customer")) {
    const fullName = extractNameAfter(message, /(?:create|add|new)\s+customer\s+(?:for\s+)?(.+?)(?:\s+at\s+|\s+\$|\s+\d{3}|\s+[A-Z0-9._%+-]+@|$)/i);
    const { firstName, lastName } = splitName(fullName);
    const email = extractEmail(message);
    const mobileNumber = normalizePhone(extractPhone(message));
    const addressBlock = extractAddressBlock(message);
    const payload: Record<string, unknown> = {
      ...(firstName ? { first_name: firstName } : {}),
      ...(lastName ? { last_name: lastName } : {}),
      ...(email ? { email } : {}),
      ...(mobileNumber ? { mobile_number: mobileNumber } : {}),
      ...(addressBlock ? {
        addresses: [{ street: addressBlock }],
      } : {}),
    };
    const ready = Boolean(firstName || lastName || email || mobileNumber);
    const missingFields = ready ? [] : ["customer name or contact info"];

    return {
      id: nanoid(10),
      type: "create_customer",
      title: "Create customer",
      summary: `Drafting a new customer for ${formatName(firstName, lastName, "new contact")}. ${summarizeMissingFields(missingFields)}`,
      ready,
      missingFields,
      payload,
    };
  }

  if (normalized.includes("create lead") || normalized.includes("add lead") || normalized.includes("new lead")) {
    const customerQuery = extractNameAfter(message, /(?:create|add|new)\s+lead\s+(?:for\s+)?(.+?)(?:\s+at\s+|\s+from\s+|$)/i);
    const matches = customerQuery ? await searchCustomers(customerQuery) : [];
    const customer = matches[0];
    const addressBlock = extractAddressBlock(message);
    const leadSource = extractNameAfter(message, /\bfrom\s+(.+)$/i);
    const note = message.trim();
    const payload: Record<string, unknown> = {
      ...(customer?.id ? { customer_id: customer.id } : {}),
      ...(addressBlock ? { address: { street: addressBlock } } : {}),
      ...(leadSource ? { lead_source: leadSource } : {}),
      note,
    };

    const missingFields: string[] = [];
    if (!customer?.id) {
      missingFields.push("matching customer");
    }

    return {
      id: nanoid(10),
      type: "create_lead",
      title: "Create lead",
      summary: `Drafting a lead for ${customer ? formatName(customer.first_name ?? undefined, customer.last_name ?? undefined, customer.company ?? undefined) : customerQuery || "an existing customer"}. ${summarizeMissingFields(missingFields)}`,
      ready: missingFields.length === 0,
      missingFields,
      payload,
    };
  }

  if (normalized.includes("create job") || normalized.includes("book job") || normalized.includes("new job")) {
    const customerQuery = extractNameAfter(message, /(?:create|book|new)\s+job\s+(?:for\s+)?(.+?)(?:\s+at\s+|\s+tomorrow|\s+today|\s+next|\s+for\s+|$)/i);
    const matches = customerQuery ? await searchCustomers(customerQuery) : [];
    const customer = matches[0];
    const note = message.trim();
    const payload: Record<string, unknown> = {
      ...(customer?.id ? { customer_id: customer.id } : {}),
      ...(customer?.addresses?.[0]?.id ? { address_id: customer.addresses[0].id } : {}),
      notes: note,
    };
    const missingFields: string[] = [];
    if (!customer?.id) {
      missingFields.push("matching customer");
    }
    if (!customer?.addresses?.[0]?.id) {
      missingFields.push("service address");
    }

    return {
      id: nanoid(10),
      type: "create_job",
      title: "Create job",
      summary: `Drafting an unscheduled job for ${customer ? formatName(customer.first_name ?? undefined, customer.last_name ?? undefined, customer.company ?? undefined) : customerQuery || "a customer"}. ${summarizeMissingFields(missingFields)}`,
      ready: missingFields.length === 0,
      missingFields,
      payload,
    };
  }

  if (normalized.includes("create estimate") || normalized.includes("new estimate") || normalized.includes("build estimate")) {
    const customerQuery = extractNameAfter(message, /(?:create|new|build)\s+estimate\s+(?:for\s+)?(.+?)(?:\s+for\s+|\s+\$|$)/i);
    const matches = customerQuery ? await searchCustomers(customerQuery) : [];
    const customer = matches[0];
    const amount = extractDollarAmount(message);
    const scope = extractNameAfter(message, /\bestimate\s+(?:for\s+)?(?:.+?)\s+for\s+(.+?)(?:\s+\$|$)/i) || "Requested work";
    const payload: Record<string, unknown> = {
      ...(customer?.id ? { customer_id: customer.id } : {}),
      ...(customer?.addresses?.[0]?.id ? { address_id: customer.addresses[0].id } : {}),
      options: amount
        ? [{
            name: "Primary Option",
            line_items: [{
              name: scope,
              unit_price: amount,
              quantity: 1,
            }],
          }]
        : undefined,
      note: message.trim(),
    };
    const missingFields: string[] = [];
    if (!customer?.id) {
      missingFields.push("matching customer");
    }
    if (!customer?.addresses?.[0]?.id) {
      missingFields.push("service address");
    }
    if (!amount) {
      missingFields.push("estimate amount");
    }

    return {
      id: nanoid(10),
      type: "create_estimate",
      title: "Create estimate",
      summary: `Drafting an estimate for ${customer ? formatName(customer.first_name ?? undefined, customer.last_name ?? undefined, customer.company ?? undefined) : customerQuery || "a customer"}. ${summarizeMissingFields(missingFields)}`,
      ready: missingFields.length === 0,
      missingFields,
      payload,
    };
  }

  return null;
}

export async function saveDraftedOperatorAction(sessionId: string, action: OperatorPendingAction | null) {
  await savePendingOperatorAction(sessionId, action);
}

export async function executePendingOperatorAction(sessionId: string): Promise<OperatorActionExecutionResult> {
  const pending = await loadPendingOperatorAction(sessionId);
  if (!pending) {
    return { reply: "There is no pending action to confirm right now." };
  }

  if (!pending.ready) {
    return { reply: `This draft is still missing required info: ${pending.missingFields.join(", ")}.` };
  }

  const client = createHousecallOperatorClient();

  try {
    let result: unknown;
    switch (pending.type) {
      case "create_customer":
        result = await client.post("/customers", pending.payload);
        break;
      case "create_lead":
        result = await client.post("/leads", pending.payload);
        break;
      case "create_job":
        result = await client.post("/jobs", pending.payload);
        break;
      case "create_estimate":
        result = await client.post("/estimates", pending.payload);
        break;
      default:
        return { reply: `Unsupported action type: ${pending.type}` };
    }

    await savePendingOperatorAction(sessionId, null);
    return {
      reply: `${pending.title} executed successfully.`,
      result,
    };
  } catch (error) {
    const message = error instanceof HousecallOperatorError
      ? `${error.message}${error.body ? `\n\n${JSON.stringify(error.body, null, 2)}` : ""}`
      : error instanceof Error
        ? error.message
        : "Unknown execution error";

    return {
      reply: `I tried to execute ${pending.title.toLowerCase()}, but Housecall Pro rejected it.\n\n${message}`,
    };
  }
}
