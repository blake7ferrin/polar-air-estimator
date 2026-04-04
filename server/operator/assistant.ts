import {
  createHousecallOperatorClient,
  HousecallOperatorError,
  type HcpCustomerRecord,
  type HcpEmployeeRecord,
  type HcpEstimateRecord,
  type HcpInvoiceRecord,
  type HcpJobRecord,
  type HcpLeadRecord,
  type HousecallListResponse,
} from "./housecallMcp";
import { loadOperatorMemory, saveOperatorMessage, type OperatorMemorySnapshot, type OperatorPendingAction } from "./memory";
import { draftOperatorAction, saveDraftedOperatorAction } from "./actions";

export interface OperatorCard {
  title: string;
  eyebrow?: string;
  value?: string;
  lines: string[];
  tone?: "neutral" | "good" | "warn";
}

export interface OperatorAssistantResult {
  reply: string;
  intent: string;
  cards: OperatorCard[];
  suggestions: string[];
  pendingAction?: OperatorPendingAction | null;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function formatMoney(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "$0";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value / 100);
}

function formatName(input?: {
  first_name?: string | null;
  last_name?: string | null;
  company?: string | null;
} | null) {
  const person = [input?.first_name, input?.last_name].filter(Boolean).join(" ").trim();
  return person || input?.company || "Unknown";
}

function formatCustomerAddress(customer: HcpCustomerRecord) {
  const address = customer.addresses?.[0];
  if (!address) {
    return "No address on file";
  }

  return [address.street, address.street_line_2, address.city, address.state, address.zip]
    .filter(Boolean)
    .join(", ");
}

function parseDate(value?: string | null) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isBetween(date: Date | null, start: Date, end: Date) {
  if (!date) {
    return false;
  }

  return date >= start && date < end;
}

function includesAny(text: string, candidates: string[]) {
  return candidates.some((candidate) => text.includes(candidate));
}

function inferIntent(message: string, memory: OperatorMemorySnapshot) {
  const normalized = message.toLowerCase().trim();

  if (includesAny(normalized, ["create customer", "add customer", "new customer", "create lead", "add lead", "new lead", "create job", "book job", "new job", "create estimate", "build estimate", "new estimate"])) {
    return "draft_action";
  }

  if (includesAny(normalized, ["overdue invoice", "past due", "overdue invoices", "invoice overdue"])) {
    return "overdue_invoices";
  }

  if (includesAny(normalized, ["unscheduled job", "needs scheduling", "open jobs"])) {
    return "unscheduled_jobs";
  }

  if (includesAny(normalized, ["estimate", "estimates this week", "sent this week"])) {
    return "estimates_this_week";
  }

  if (includesAny(normalized, ["open lead", "lead attention", "leads"])) {
    return "open_leads";
  }

  if (includesAny(normalized, ["booking window", "tomorrow", "schedule tomorrow"])) {
    return memory.lastIntent === "customer_lookup" ? "customer_lookup" : "tomorrow_schedule";
  }

  if (includesAny(normalized, ["find customer", "search customer", "look up customer", "customer "])) {
    return "customer_lookup";
  }

  if (includesAny(normalized, ["what's going on", "whats going on", "today", "today summary", "summary"])) {
    return "today_summary";
  }

  return memory.lastIntent === "customer_lookup" && normalized.length > 1
    ? "customer_lookup"
    : "today_summary";
}

function extractSearchQuery(message: string, memory: OperatorMemorySnapshot) {
  const normalized = message
    .replace(/find customer|search customer|look up customer|customer/gi, "")
    .replace(/what about/gi, "")
    .trim();

  return normalized || memory.lastQuery || message.trim();
}

async function listCustomers(query: string) {
  const client = createHousecallOperatorClient();
  const response = await client.get<HousecallListResponse<HcpCustomerRecord>>("/customers", {
    q: query,
    page_size: 8,
  });
  return response.customers ?? [];
}

async function listJobs() {
  const client = createHousecallOperatorClient();
  const response = await client.get<HousecallListResponse<HcpJobRecord>>("/jobs", {
    page_size: 100,
  });
  return response.jobs ?? [];
}

async function listInvoices() {
  const client = createHousecallOperatorClient();
  const response = await client.get<HousecallListResponse<HcpInvoiceRecord>>("/invoices", {
    page_size: 100,
  });
  return response.invoices ?? [];
}

async function listEstimates() {
  const client = createHousecallOperatorClient();
  const response = await client.get<HousecallListResponse<HcpEstimateRecord>>("/estimates", {
    page_size: 100,
  });
  return response.estimates ?? [];
}

async function listLeads() {
  const client = createHousecallOperatorClient();
  const response = await client.get<HousecallListResponse<HcpLeadRecord>>("/leads", {
    page_size: 100,
  });
  return response.leads ?? [];
}

async function listEmployees() {
  const client = createHousecallOperatorClient();
  const response = await client.get<HousecallListResponse<HcpEmployeeRecord>>("/employees", {
    page_size: 100,
  });
  return response.employees ?? [];
}

function summarizeToday(jobs: HcpJobRecord[], invoices: HcpInvoiceRecord[], employees: HcpEmployeeRecord[]) {
  const now = new Date();
  const start = startOfDay(now);
  const end = addDays(start, 1);

  const todayJobs = jobs.filter((job) => isBetween(parseDate(job.schedule?.scheduled_start), start, end));
  const unscheduledJobs = jobs.filter(
    (job) => !job.schedule?.scheduled_start || includesAny((job.work_status ?? "").toLowerCase(), ["unscheduled", "needs scheduling"]),
  );
  const overdueInvoices = invoices.filter((invoice) => {
    const dueAt = parseDate(invoice.due_at);
    const dueAmount = invoice.due_amount ?? 0;
    return Boolean(dueAt && dueAt < start && dueAmount > 0);
  });

  const cards: OperatorCard[] = [
    {
      title: "Today on the board",
      eyebrow: "Jobs",
      value: String(todayJobs.length),
      lines: todayJobs.slice(0, 4).map((job) => {
        const time = parseDate(job.schedule?.scheduled_start)?.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) ?? "Unscheduled";
        return `${time} • ${formatName(job.customer)} • ${job.description || "No description"}`;
      }),
    },
    {
      title: "Needs scheduling",
      eyebrow: "Open jobs",
      value: String(unscheduledJobs.length),
      lines: unscheduledJobs.slice(0, 4).map((job) => `${formatName(job.customer)} • ${job.description || "No description"}`),
      tone: unscheduledJobs.length > 0 ? "warn" : "good",
    },
    {
      title: "Overdue invoices",
      eyebrow: "Receivables",
      value: String(overdueInvoices.length),
      lines: overdueInvoices.slice(0, 4).map((invoice) => `${formatName(invoice.customer)} • ${formatMoney(invoice.due_amount)}`),
      tone: overdueInvoices.length > 0 ? "warn" : "good",
    },
    {
      title: "Active field roster",
      eyebrow: "Employees",
      value: String(employees.length),
      lines: employees.slice(0, 4).map((employee) => `${[employee.first_name, employee.last_name].filter(Boolean).join(" ")} • ${employee.role || "Team member"}`),
    },
  ];

  const reply = `Today looks like ${todayJobs.length} scheduled jobs, ${unscheduledJobs.length} jobs still needing scheduling, and ${overdueInvoices.length} overdue invoices. I pulled the quick board so you can ask a follow-up like "show me the unscheduled jobs" or "find customer John Smith."`;

  return { reply, cards };
}

function summarizeUnscheduledJobs(jobs: HcpJobRecord[]) {
  const unscheduledJobs = jobs.filter(
    (job) => !job.schedule?.scheduled_start || includesAny((job.work_status ?? "").toLowerCase(), ["unscheduled", "needs scheduling"]),
  );

  return {
    reply: unscheduledJobs.length
      ? `I found ${unscheduledJobs.length} jobs that still need scheduling. The first few are on the board below.`
      : "Everything I pulled already has a schedule attached. No unscheduled jobs showed up in the current batch.",
    cards: unscheduledJobs.slice(0, 8).map((job) => ({
      title: formatName(job.customer),
      eyebrow: job.work_status || "unscheduled",
      lines: [
        job.description || "No description",
        [job.address?.street, job.address?.city, job.address?.state].filter(Boolean).join(", ") || "No service address",
      ],
      tone: "warn" as const,
    })),
  };
}

function summarizeOverdueInvoices(invoices: HcpInvoiceRecord[]) {
  const today = startOfDay(new Date());
  const overdue = invoices
    .filter((invoice) => {
      const dueAt = parseDate(invoice.due_at);
      return Boolean(dueAt && dueAt < today && (invoice.due_amount ?? 0) > 0);
    })
    .sort((a, b) => (parseDate(a.due_at)?.getTime() ?? 0) - (parseDate(b.due_at)?.getTime() ?? 0));

  return {
    reply: overdue.length
      ? `There are ${overdue.length} overdue invoices in the current batch. I sorted them oldest due first.`
      : "I didn’t find any overdue invoices in the current batch.",
    cards: overdue.slice(0, 8).map((invoice) => ({
      title: formatName(invoice.customer),
      eyebrow: invoice.invoice_number || invoice.status || "invoice",
      value: formatMoney(invoice.due_amount),
      lines: [
        invoice.due_at ? `Due ${new Date(invoice.due_at).toLocaleDateString()}` : "No due date",
        `Status: ${invoice.status || "unknown"}`,
      ],
      tone: "warn" as const,
    })),
  };
}

function summarizeCustomerLookup(customers: HcpCustomerRecord[], query: string) {
  return {
    reply: customers.length
      ? `I found ${customers.length} customer matches for "${query}".`
      : `I didn’t find any Housecall Pro customers matching "${query}".`,
    cards: customers.map((customer) => ({
      title: formatName(customer),
      eyebrow: customer.company || "customer",
      lines: [
        customer.mobile_number || customer.home_number || customer.work_number || "No phone on file",
        customer.email || "No email on file",
        formatCustomerAddress(customer),
      ],
    })),
  };
}

function summarizeEstimatesThisWeek(estimates: HcpEstimateRecord[]) {
  const now = new Date();
  const start = addDays(startOfDay(now), -((now.getDay() + 6) % 7));
  const end = addDays(start, 7);
  const weekly = estimates.filter((estimate) => isBetween(parseDate(estimate.created_at), start, end));

  return {
    reply: weekly.length
      ? `I found ${weekly.length} estimates created this week.`
      : "I didn’t find any estimates created this week in the current batch.",
    cards: weekly.slice(0, 8).map((estimate) => ({
      title: formatName(estimate.customer),
      eyebrow: estimate.estimate_number || "estimate",
      value: estimate.options?.[0]?.total_amount ? formatMoney(estimate.options[0].total_amount) : undefined,
      lines: [
        `Status: ${estimate.work_status || "unknown"}`,
        estimate.created_at ? `Created ${new Date(estimate.created_at).toLocaleDateString()}` : "No created date",
      ],
    })),
  };
}

function summarizeTomorrowSchedule(jobs: HcpJobRecord[]) {
  const start = addDays(startOfDay(new Date()), 1);
  const end = addDays(start, 1);
  const tomorrowJobs = jobs.filter((job) => isBetween(parseDate(job.schedule?.scheduled_start), start, end));

  const grouped = new Map<string, number>();
  for (const job of tomorrowJobs) {
    const names = job.assigned_employees?.map((employee) => [employee.first_name, employee.last_name].filter(Boolean).join(" ").trim()).filter(Boolean);
    if (!names || names.length === 0) {
      grouped.set("Unassigned", (grouped.get("Unassigned") ?? 0) + 1);
      continue;
    }

    for (const name of names) {
      grouped.set(name, (grouped.get(name) ?? 0) + 1);
    }
  }

  const loadLines = Array.from(grouped.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => `${name} • ${count} job${count === 1 ? "" : "s"}`);

  return {
    reply: tomorrowJobs.length
      ? `Tomorrow currently has ${tomorrowJobs.length} scheduled jobs. I grouped the visible load below so you can spot who looks busiest.`
      : "I didn’t find any scheduled jobs for tomorrow in the current batch.",
    cards: [
      {
        title: "Tomorrow's schedule",
        eyebrow: "Load overview",
        value: String(tomorrowJobs.length),
        lines: loadLines.length ? loadLines : ["No assigned employees on tomorrow's jobs yet"],
      },
      ...tomorrowJobs.slice(0, 6).map((job) => ({
        title: formatName(job.customer),
        eyebrow: parseDate(job.schedule?.scheduled_start)?.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) || "Scheduled",
        lines: [
          job.description || "No description",
          job.assigned_employees?.map((employee) => [employee.first_name, employee.last_name].filter(Boolean).join(" ")).join(", ") || "Unassigned",
        ],
      })),
    ],
  };
}

function summarizeOpenLeads(leads: HcpLeadRecord[]) {
  const open = leads.filter((lead) => !includesAny((lead.status ?? "").toLowerCase(), ["converted", "lost", "deleted"]));

  return {
    reply: open.length
      ? `I found ${open.length} active leads in the current batch.`
      : "I didn't find any active leads in the current batch.",
    cards: open.slice(0, 8).map((lead) => ({
      title: formatName({
        first_name: lead.customer?.first_name,
        last_name: lead.customer?.last_name,
      }),
      eyebrow: lead.pipeline_status || lead.status || "lead",
      lines: [
        lead.customer?.mobile_number || lead.customer?.email || "No contact info",
        lead.lead_source || "No lead source",
      ],
    })),
  };
}

function fallbackSuggestions(intent: string) {
  if (intent === "draft_action") {
    return ["Confirm this draft", "Create lead for John Smith", "Create estimate for John Smith for AC replacement $9500"];
  }

  if (intent === "customer_lookup") {
    return ["Show me their recent jobs", "What about tomorrow?", "Create a lead for them"];
  }

  return ["Show me unscheduled jobs", "Which invoices are overdue?", "Find customer John Smith"];
}

export async function runOperatorAssistant(input: {
  sessionId: string;
  message: string;
}): Promise<OperatorAssistantResult> {
  const memory = await loadOperatorMemory(input.sessionId);
  const intent = inferIntent(input.message, memory);
  const query = extractSearchQuery(input.message, memory);

  await saveOperatorMessage({
    sessionId: input.sessionId,
    role: "user",
    content: input.message,
  }).catch(() => {});

  try {
    let result: { reply: string; cards: OperatorCard[] };
    let pendingAction: OperatorPendingAction | null | undefined;

    switch (intent) {
      case "draft_action": {
        const drafted = await draftOperatorAction(input.sessionId, input.message);
        if (!drafted) {
          result = {
            reply: "I can draft create-customer, create-lead, create-job, and create-estimate actions. Try something like 'create lead for John Smith' or 'create estimate for John Smith for AC replacement $9500'.",
            cards: [],
          };
          pendingAction = null;
          break;
        }

        pendingAction = drafted;
        await saveDraftedOperatorAction(input.sessionId, drafted).catch(() => {});
        result = {
          reply: drafted.summary,
          cards: [
            {
              title: drafted.title,
              eyebrow: drafted.ready ? "Ready for confirmation" : "Draft needs details",
              lines: [
                `Action type: ${drafted.type}`,
                ...(drafted.missingFields.length ? [`Missing: ${drafted.missingFields.join(", ")}`] : ["Everything required for the first execution pass is present."]),
                `Payload: ${JSON.stringify(drafted.payload)}`,
              ],
              tone: drafted.ready ? "good" : "warn",
            },
          ],
        };
        break;
      }
      case "customer_lookup":
        result = summarizeCustomerLookup(await listCustomers(query), query);
        break;
      case "unscheduled_jobs":
        result = summarizeUnscheduledJobs(await listJobs());
        break;
      case "overdue_invoices":
        result = summarizeOverdueInvoices(await listInvoices());
        break;
      case "estimates_this_week":
        result = summarizeEstimatesThisWeek(await listEstimates());
        break;
      case "tomorrow_schedule":
        result = summarizeTomorrowSchedule(await listJobs());
        break;
      case "open_leads":
        result = summarizeOpenLeads(await listLeads());
        break;
      case "today_summary":
      default:
        result = summarizeToday(await listJobs(), await listInvoices(), await listEmployees());
        break;
    }

    await saveOperatorMessage({
      sessionId: input.sessionId,
      role: "assistant",
      content: result.reply,
      toolResults: { intent, query, pendingAction: pendingAction ?? undefined },
    }).catch(() => {});

    return {
      intent,
      reply: result.reply,
      cards: result.cards,
      suggestions: fallbackSuggestions(intent),
      pendingAction,
    };
  } catch (error) {
    const message = error instanceof HousecallOperatorError
      ? `${error.message}${error.body ? `\n\n${JSON.stringify(error.body, null, 2)}` : ""}`
      : error instanceof Error
        ? error.message
        : "Unknown operator error";

    const reply = `I hit a Housecall Pro error while working on that request.\n\n${message}`;
    await saveOperatorMessage({
      sessionId: input.sessionId,
      role: "assistant",
      content: reply,
      toolResults: { intent, query, error: true },
    }).catch(() => {});

    return {
      intent,
      reply,
      cards: [],
      suggestions: ["Show me today's summary", "Find customer John Smith", "Show me overdue invoices"],
      pendingAction: null,
    };
  }
}
