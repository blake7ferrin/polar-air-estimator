/**
 * Polar Air AI Chat Agent
 * 
 * An LLM-powered assistant with tool-calling for:
 * - Searching install & repair pricebooks
 * - Finding estimates by customer/status/type
 * - Looking up HCP customers
 * - Calculating install pricing
 * - Generating custom one-off PDFs
 */

import { invokeLLM, type Tool, type Message, type ToolCall, type InvokeResult } from "./_core/llm";
import { storagePut } from "./storage";
import { nanoid } from "nanoid";
import pricebookData from "../shared/pricebook.json";
import repairPricebookData from "../shared/repair_pricebook.json";
import {
  calculatePricing,
  calculateDuctCleaningPricing,
  type PricebookItem,
  type DuctCleaningPropertyDetails,
  SYSTEM_TYPES,
  INSTALL_TYPES,
  ADD_ONS,
  COMPANY_INFO,
  TONNAGE_OPTIONS,
  CREW_RATE_PER_HOUR,
  TAX_RATE,
  MARGIN_DIVISOR,
} from "../shared/pricing";
import {
  PDF_CSS,
  pdfHeader,
  pdfPreparedFor,
  pdfSectionHeader,
  pdfNavyBanner,
  pdfPricingTable,
  pdfExclusionsBox,
  pdfAuthBlock,
  pdfFooter,
  pdfWrap,
  esc as pdfEsc,
  formatCurrency,
  formatDate,
} from "./pdfStyles";
import {
  calculateOnsitePricing,
  calculateRemotePricing,
  PACKAGES as DC_PACKAGES,
  ADD_ONS as DC_ADD_ONS,
  SURCHARGES as DC_SURCHARGES,
  DUCT_BASE_TIERS,
  type OnsiteInput,
  type RemoteInput,
} from "../shared/ductCleaningPricing";
import { getEquipmentDescription } from "../shared/equipmentDescriptions";
import { getAllEstimates, getAllDuctCleaningEstimates, getAllInspectionReports } from "./db";
import * as hcp from "./housecallpro";

const catalog = pricebookData as PricebookItem[];

// Flatten repair pricebook into a searchable array
interface RepairItem {
  category: string;
  subcategory: string;
  name: string;
  description: string;
  customer_price: number;
  cost: number;
  parts_cost: number;
  labor_hours: number;
  unit: string;
}

function flattenRepairPricebook(): RepairItem[] {
  const items: RepairItem[] = [];
  const data = repairPricebookData as any;
  for (const cat of data.categories) {
    for (const sub of cat.subcategories) {
      for (const item of sub.items) {
        items.push({
          category: cat.category,
          subcategory: sub.subcategory || "",
          name: item.name,
          description: item.description || "",
          customer_price: item.customer_price,
          cost: item.cost,
          parts_cost: item.parts_cost,
          labor_hours: item.labor_hours,
          unit: item.unit || "Each",
        });
      }
    }
  }
  return items;
}

const repairItems = flattenRepairPricebook();

// ============ Tool Definitions ============

const TOOLS: Tool[] = [
  {
    type: "function",
    function: {
      name: "search_install_pricebook",
      description: "Search the install equipment catalog (AC Pro A2L systems). Filter by system type, tonnage, tier, or keyword. Returns matching equipment with pricing.",
      parameters: {
        type: "object",
        properties: {
          systemType: { type: "string", description: "Filter by system type: 'Gas Split', 'Heat Pump Split', 'Package Unit', or 'Mini Split'" },
          tonnage: { type: "number", description: "Filter by tonnage: 1.5, 2, 2.5, 3, 3.5, 4, or 5" },
          tierClass: { type: "string", description: "Filter by tier: 'entry' (Good), 'mid' (Better), or 'premium' (Best)" },
          keyword: { type: "string", description: "Search by keyword in model numbers, brand, or tier description" },
        },
        required: [],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_repair_pricebook",
      description: "Search the repair pricebook (171 items across 21 categories including Flat Rate Bundles). Search by category, item name, or keyword. Returns matching repair items with pricing.",
      parameters: {
        type: "object",
        properties: {
          category: { type: "string", description: "Filter by category name (e.g. 'Thermostats', 'Capacitors', 'Motors', 'Compressors')" },
          keyword: { type: "string", description: "Search by keyword in item name or description" },
          maxPrice: { type: "number", description: "Maximum customer price filter" },
          minPrice: { type: "number", description: "Minimum customer price filter" },
        },
        required: [],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_repair_categories",
      description: "List all repair pricebook categories with item counts. Use this to see what categories are available before searching.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_addon_items",
      description: "List all available add-on items for install estimates (surcharges, accessories, labor items). Returns name, description, and customer price.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Optional keyword to filter add-ons" },
        },
        required: [],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "calculate_install_price",
      description: "Calculate the full customer price for an install job. Provide system type, tonnage, tier, and optional add-ons. Uses the exact Polar Air pricing formula: (equipment + 9% tax + labor + materials + materials tax) / 0.60 margin + add-ons.",
      parameters: {
        type: "object",
        properties: {
          systemType: { type: "string", description: "System type: 'Gas Split', 'Heat Pump Split', 'Package Unit', or 'Mini Split'" },
          tonnage: { type: "number", description: "Tonnage: 1.5, 2, 2.5, 3, 3.5, 4, or 5" },
          tierClass: { type: "string", description: "Tier: 'entry' (Good), 'mid' (Better), or 'premium' (Best)" },
          installType: { type: "string", description: "Install type ID (auto-detected from system type if not provided)" },
          addOnIds: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                qty: { type: "number" },
              },
              required: ["id"],
            },
            description: "Array of add-on IDs with optional quantities",
          },
        },
        required: ["systemType", "tonnage", "tierClass"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_estimates",
      description: "Search existing estimates in the database. Filter by customer name, status, or estimate type. Returns matching estimates with key details.",
      parameters: {
        type: "object",
        properties: {
          customerName: { type: "string", description: "Search by customer name (partial match)" },
          status: { type: "string", description: "Filter by status: 'draft', 'sent', 'accepted', 'declined'" },
          type: { type: "string", description: "Filter by type: 'install', 'repair', 'duct_cleaning', 'inspection'" },
          limit: { type: "number", description: "Max results to return (default 20)" },
        },
        required: [],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_hcp_customers",
      description: "Search for customers in Housecall Pro by name. Returns customer details including contact info, addresses, and ID.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Customer name or search query" },
        },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "calculate_duct_cleaning_estimate",
      description: `Calculate a duct cleaning estimate using the Polar Air duct cleaning pricing engine. Two modes: 'onsite' (exact pricing with vent counts) or 'remote' (range estimate from square footage). Also returns Good/Better/Best tier pricing from the main duct cleaning engine.

Available packages: ${DC_PACKAGES.map(p => `${p.name} ($${p.price})`).join(', ')}
Available add-ons: ${DC_ADD_ONS.map(a => `${a.name} ($${a.price}/${a.unit})`).join(', ')}
Available surcharges: ${DC_SURCHARGES.map(s => `${s.name} ($${s.price})`).join(', ')}
Base vent tiers: 1-10 vents ($695), 11-20 vents ($995), 21+ vents ($1,395)`,
      parameters: {
        type: "object",
        properties: {
          mode: { type: "string", enum: ["onsite", "remote", "tiers"], description: "'onsite' for exact pricing with vent counts, 'remote' for range estimate from sqft, 'tiers' for Good/Better/Best tier pricing" },
          // Onsite fields
          supplyVents: { type: "number", description: "(onsite) Number of supply vents" },
          standardReturns: { type: "number", description: "(onsite) Number of standard return vents" },
          largeReturns: { type: "number", description: "(onsite) Number of large/main return vents" },
          condition: { type: "string", enum: ["clean", "moderate", "heavy", "mold"], description: "(onsite) Duct condition level" },
          packageId: { type: "string", description: "(onsite) Package: 'basic', 'standard', or 'premium'. Null for à la carte" },
          addOnIds: { type: "array", items: { type: "string" }, description: "(onsite) Add-on IDs: antimicrobial, blower_deep_clean, evap_coil, dryer_vent, dryer_vent_roof" },
          surchargeIds: { type: "array", items: { type: "string" }, description: "(onsite) Surcharge IDs: difficult_access, two_story, heavy_contamination, mold_protocol, metal_duct" },
          numSystems: { type: "number", description: "Number of HVAC systems (1-3)" },
          // Remote fields
          squareFootage: { type: "number", description: "(remote/tiers) Home square footage" },
          ductType: { type: "string", enum: ["flex", "hard_pipe", "unknown"], description: "(remote) Duct type" },
          // Tier fields
          numStories: { type: "number", description: "(tiers) Number of stories" },
          numBedrooms: { type: "number", description: "(tiers) Number of bedrooms" },
          postMoldRemediation: { type: "boolean", description: "(tiers) Post-mold remediation needed" },
          pets: { type: "boolean", description: "(tiers) Pets in household" },
          recentRenovation: { type: "boolean", description: "(tiers) Recent renovation" },
          smokerHousehold: { type: "boolean", description: "(tiers) Smoker household" },
          neverBeenCleaned: { type: "boolean", description: "(tiers) Ducts have never been cleaned" },
        },
        required: ["mode"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_custom_pdf",
      description: "Generate a professional Polar Air branded PDF document. Supports two pricing modes: (1) a single lineItems table for simple estimates, or (2) an 'options' array for Good/Better/Best style estimates where each option is a separate section with its own line items and total. The customer picks ONE option — do NOT sum them together. The PDF will be uploaded to S3 and a URL returned.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Document title (e.g. 'Duct Cleaning Estimate', 'Repair Proposal')" },
          customerName: { type: "string", description: "Customer name" },
          customerAddress: { type: "string", description: "Customer address" },
          customerPhone: { type: "string", description: "Customer phone" },
          customerEmail: { type: "string", description: "Customer email" },
          sections: {
            type: "array",
            items: {
              type: "object",
              properties: {
                heading: { type: "string", description: "Section heading" },
                content: { type: "string", description: "Section content (supports basic HTML: <p>, <ul>, <li>, <strong>, <em>, <br>)" },
              },
              required: ["heading", "content"],
            },
            description: "Array of content sections for the document body",
          },
          options: {
            type: "array",
            description: "Good/Better/Best pricing options. Each option is rendered as a separate card with its own line items and total. The customer picks ONE option. Use this instead of lineItems when presenting multiple tiers.",
            items: {
              type: "object",
              properties: {
                name: { type: "string", description: "Option name, e.g. 'Good — Basic Clean', 'Better — Standard Clean', 'Best — Premium Clean'" },
                recommended: { type: "boolean", description: "Whether this is the recommended option (shows a 'RECOMMENDED' badge)" },
                lineItems: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      description: { type: "string" },
                      quantity: { type: "number" },
                      unitPrice: { type: "number" },
                    },
                    required: ["description", "unitPrice"],
                  },
                },
                discount: { type: "object", properties: { label: { type: "string" }, amount: { type: "number" } }, description: "Optional discount to apply" },
                totalPrice: { type: "number", description: "Final total for this option after any discount" },
              },
              required: ["name", "lineItems", "totalPrice"],
            },
          },
          lineItems: {
            type: "array",
            items: {
              type: "object",
              properties: {
                description: { type: "string" },
                quantity: { type: "number" },
                unitPrice: { type: "number" },
                notes: { type: "string" },
              },
              required: ["description", "unitPrice"],
            },
            description: "Single pricing table line items. Use 'options' instead when presenting Good/Better/Best tiers.",
          },
          totalPrice: { type: "number", description: "Total price for single-table mode" },
          notes: { type: "string", description: "Additional notes or disclaimers at the bottom" },
          exclusions: { type: "array", items: { type: "string" }, description: "List of exclusions (items NOT included in the estimate)" },
        },
        required: ["title", "sections"],
        additionalProperties: false,
      },
    },
  },
];

// ============ Tool Execution ============

async function executeTool(toolName: string, args: Record<string, any>): Promise<string> {
  switch (toolName) {
    case "search_install_pricebook": {
      let results = [...catalog];
      if (args.systemType) results = results.filter(i => i.systemType === args.systemType);
      if (args.tonnage) results = results.filter(i => i.tonnage === args.tonnage);
      if (args.tierClass) results = results.filter(i => i.tierClass === args.tierClass);
      if (args.keyword) {
        const kw = args.keyword.toLowerCase();
        results = results.filter(i =>
          (i.condenser || "").toLowerCase().includes(kw) ||
          (i.airHandler || "").toLowerCase().includes(kw) ||
          (i.furnace || "").toLowerCase().includes(kw) ||
          (i.brand || "").toLowerCase().includes(kw) ||
          (i.tier || "").toLowerCase().includes(kw) ||
          (i.category || "").toLowerCase().includes(kw)
        );
      }
      const limited = results.slice(0, 20);
      return JSON.stringify({
        totalMatches: results.length,
        showing: limited.length,
        items: limited.map(i => ({
          brand: i.brand,
          systemType: i.systemType,
          tonnage: i.tonnage,
          tierClass: i.tierClass,
          tier: i.tier,
          seer2: i.seer2,
          condenser: i.condenser,
          airHandler: i.airHandler,
          evapCoil: i.evapCoil,
          furnace: i.furnace,
          equipmentCost: i.equipmentCost,
          refrigerant: i.refrigerant,
          is25cEligible: i.is25cEligible,
        })),
      });
    }

    case "search_repair_pricebook": {
      let results = [...repairItems];
      if (args.category) {
        const cat = args.category.toLowerCase();
        results = results.filter(i => i.category.toLowerCase().includes(cat));
      }
      if (args.keyword) {
        const kw = args.keyword.toLowerCase();
        results = results.filter(i =>
          i.name.toLowerCase().includes(kw) ||
          i.description.toLowerCase().includes(kw) ||
          i.category.toLowerCase().includes(kw)
        );
      }
      if (args.maxPrice) results = results.filter(i => i.customer_price <= args.maxPrice);
      if (args.minPrice) results = results.filter(i => i.customer_price >= args.minPrice);
      const limited = results.slice(0, 30);
      return JSON.stringify({
        totalMatches: results.length,
        showing: limited.length,
        items: limited.map(i => ({
          category: i.category,
          name: i.name,
          description: i.description,
          customerPrice: i.customer_price,
          laborHours: i.labor_hours,
          partsCost: i.parts_cost,
          unit: i.unit,
        })),
      });
    }

    case "list_repair_categories": {
      const data = repairPricebookData as any;
      const categories = data.categories.map((c: any) => ({
        category: c.category,
        itemCount: c.subcategories.reduce((s: number, sub: any) => s + sub.items.length, 0),
      }));
      return JSON.stringify({ categories, totalItems: repairItems.length });
    }

    case "list_addon_items": {
      let items = [...ADD_ONS];
      if (args.keyword) {
        const kw = args.keyword.toLowerCase();
        items = items.filter(a =>
          a.name.toLowerCase().includes(kw) ||
          a.description.toLowerCase().includes(kw) ||
          a.tags.some(t => t.toLowerCase().includes(kw))
        );
      }
      return JSON.stringify({
        totalItems: items.length,
        items: items.map(a => ({
          id: a.id,
          name: a.name,
          description: a.description,
          customerPrice: a.customerPrice,
          tags: a.tags,
        })),
      });
    }

    case "calculate_install_price": {
      const equipment = catalog.find(
        i => i.systemType === args.systemType &&
             i.tonnage === args.tonnage &&
             i.tierClass === args.tierClass
      );
      if (!equipment) {
        return JSON.stringify({ error: `No equipment found for ${args.systemType} ${args.tonnage}T ${args.tierClass} tier` });
      }
      // Auto-detect install type
      let installType = args.installType;
      if (!installType) {
        const it = INSTALL_TYPES.find(t => (t.systemTypes as readonly string[]).includes(args.systemType));
        installType = it?.id || INSTALL_TYPES[0].id;
      }
      const addOns = args.addOnIds || [];
      const pricing = calculatePricing(equipment, installType, addOns);
      const desc = getEquipmentDescription(equipment, args.tierClass);
      return JSON.stringify({
        equipment: {
          brand: equipment.brand,
          systemType: equipment.systemType,
          tonnage: equipment.tonnage,
          tier: equipment.tier,
          tierClass: equipment.tierClass,
          seer2: equipment.seer2,
          condenser: equipment.condenser,
          airHandler: equipment.airHandler,
          furnace: equipment.furnace,
          is25cEligible: equipment.is25cEligible,
        },
        pricing: {
          equipmentCost: pricing.equipmentCost,
          equipmentTax: pricing.equipmentTax,
          laborCost: pricing.laborCost,
          materialsCost: pricing.materialsCost,
          materialsTax: pricing.materialsTax,
          addOnsCost: pricing.addOnsCost,
          totalCost: pricing.totalCost,
          customerPrice: pricing.customerPrice,
          monthlyPayment: pricing.monthlyPayment,
        },
        description: desc.headline,
        installType: INSTALL_TYPES.find(t => t.id === installType)?.label || installType,
      });
    }

    case "search_estimates": {
      try {
        const [installEstimates, ductEstimates, inspections] = await Promise.all([
          getAllEstimates().catch(() => []),
          getAllDuctCleaningEstimates().catch(() => []),
          getAllInspectionReports().catch(() => []),
        ]);

        type ResultItem = {
          type: string;
          id: number;
          shareId: string;
          customerName: string;
          status: string;
          price: number | null;
          createdAt: Date;
        };

        let results: ResultItem[] = [];

        // Install + repair estimates
        for (const e of installEstimates) {
          const estType = e.systemType === "Repair" ? "repair" : "install";
          if (args.type && args.type !== estType) continue;
          results.push({
            type: estType,
            id: e.id,
            shareId: e.shareId,
            customerName: e.customerName || "Unnamed",
            status: e.status || "draft",
            price: e.customerPrice,
            createdAt: e.createdAt,
          });
        }

        // Duct cleaning
        if (!args.type || args.type === "duct_cleaning") {
          for (const e of ductEstimates) {
            results.push({
              type: "duct_cleaning",
              id: e.id,
              shareId: e.shareId,
              customerName: e.customerName || "Unnamed",
              status: e.status || "draft",
              price: e.customerPrice,
              createdAt: e.createdAt,
            });
          }
        }

        // Inspections
        if (!args.type || args.type === "inspection") {
          for (const e of inspections) {
            results.push({
              type: "inspection",
              id: e.id,
              shareId: e.shareId,
              customerName: e.customerName || "Unnamed",
              status: e.status || "complete",
              price: null,
              createdAt: e.createdAt,
            });
          }
        }

        // Filter by customer name
        if (args.customerName) {
          const name = args.customerName.toLowerCase();
          results = results.filter(r => r.customerName.toLowerCase().includes(name));
        }

        // Filter by status
        if (args.status) {
          results = results.filter(r => r.status === args.status);
        }

        // Sort by date descending
        results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        const limit = args.limit || 20;
        const limited = results.slice(0, limit);

        return JSON.stringify({
          totalMatches: results.length,
          showing: limited.length,
          estimates: limited,
        });
      } catch (err: any) {
        return JSON.stringify({ error: `Database error: ${err.message}` });
      }
    }

    case "search_hcp_customers": {
      try {
        const customers = await hcp.searchCustomers(args.query);
        return JSON.stringify({
          totalMatches: customers.length,
          customers: customers.slice(0, 10).map(c => ({
            id: c.id,
            name: `${c.first_name} ${c.last_name}`.trim(),
            email: c.email || null,
            phone: c.mobile_number || c.home_number || c.work_number || null,
            company: c.company || null,
            addresses: (c.addresses || []).map(a => ({
              street: a.street,
              city: a.city,
              state: a.state,
              zip: a.zip,
            })),
          })),
        });
      } catch (err: any) {
        return JSON.stringify({ error: `HCP API error: ${err.message}` });
      }
    }

    case "calculate_duct_cleaning_estimate": {
      const mode = args.mode || "tiers";
      const numSystems = Math.min(Math.max(args.numSystems || 1, 1), 3);

      if (mode === "onsite") {
        const input: OnsiteInput = {
          mode: "onsite",
          supplyVents: args.supplyVents || 10,
          standardReturns: args.standardReturns || 1,
          largeReturns: args.largeReturns || 0,
          condition: args.condition || "moderate",
          packageId: args.packageId || null,
          addOnIds: args.addOnIds || [],
          surchargeIds: args.surchargeIds || [],
          numSystems,
        };
        const result = calculateOnsitePricing(input);
        return JSON.stringify({
          mode: "onsite",
          lineItems: result.lineItems,
          subtotal: result.subtotal,
          total: result.total,
          packageSelected: result.packageSelected,
          availablePackages: DC_PACKAGES.map(p => ({ id: p.id, name: p.name, price: p.price, includes: p.includes })),
          availableAddOns: DC_ADD_ONS.map(a => ({ id: a.id, name: a.name, price: a.price, unit: a.unit })),
          availableSurcharges: DC_SURCHARGES.map(s => ({ id: s.id, name: s.name, price: s.price })),
        });
      } else if (mode === "remote") {
        const input: RemoteInput = {
          mode: "remote",
          squareFootage: args.squareFootage || 2000,
          numSystems,
          ductType: args.ductType || "unknown",
        };
        const result = calculateRemotePricing(input);
        return JSON.stringify(result);
      } else {
        // "tiers" mode — Good/Better/Best
        const property: DuctCleaningPropertyDetails = {
          squareFootage: args.squareFootage || 2000,
          numSystems,
          numStories: args.numStories || 1,
          numBedrooms: args.numBedrooms || 3,
          postMoldRemediation: args.postMoldRemediation || false,
          pets: args.pets || false,
          recentRenovation: args.recentRenovation || false,
          smokerHousehold: args.smokerHousehold || false,
          neverBeenCleaned: args.neverBeenCleaned || false,
        };
        const result = calculateDuctCleaningPricing(property, false, false);
        return JSON.stringify({
          mode: "tiers",
          tiers: result.tiers.map(t => ({
            tier: t.tier,
            label: t.label,
            price: t.price,
            basePrice: t.basePrice,
            modifiers: t.modifiers,
            includes: t.includes,
            recommended: t.recommended,
            recommendReason: t.recommendReason,
          })),
          showDisclaimer: result.showDisclaimer,
          disclaimerText: result.disclaimerText,
        });
      }
    }

    case "generate_custom_pdf": {
      const html = generateCustomPdfHtml(args);
      const key = `custom-documents/${nanoid(12)}-${Date.now()}.html`;
      const { url } = await storagePut(key, html, "text/html");
      return JSON.stringify({ success: true, pdfUrl: url, message: "PDF generated and uploaded successfully." });
    }

    default:
      return JSON.stringify({ error: `Unknown tool: ${toolName}` });
  }
}

// ============ Custom PDF HTML Generator ============

function generateCustomPdfHtml(args: Record<string, any>): string {
  const today = formatDate(new Date());

  // Customer info box
  const customerHtml = (args.customerName || args.customerAddress || args.customerPhone || args.customerEmail)
    ? pdfPreparedFor({
        name: args.customerName || null,
        address: args.customerAddress || null,
        phone: args.customerPhone || null,
        email: args.customerEmail || null,
      })
    : '';

  // Content sections
  const sectionsHtml = (args.sections || []).map((s: any) => `
    ${pdfNavyBanner(s.heading)}
    <div style="font-size:11px;line-height:1.65;color:#444444;margin-bottom:16px;">${s.content}</div>
  `).join('');

  // Pricing: either options (Good/Better/Best) or single lineItems table
  let pricingHtml = '';

  if (args.options && args.options.length > 0) {
    // Multi-option mode: each option is a separate card
    const BADGE_CLASSES: Record<string, string> = {
      good: 'badge-good',
      better: 'badge-better',
      best: 'badge-best',
    };

    pricingHtml = `${pdfNavyBanner('Pricing Options')}
    <p style="font-size:11px;color:#444444;margin-bottom:16px;line-height:1.6;">Please select <strong>one</strong> of the following options:</p>`;

    for (const opt of args.options) {
      const optNameLower = (opt.name || '').toLowerCase();
      let badgeClass = 'badge-good';
      if (optNameLower.includes('best') || optNameLower.includes('premium')) badgeClass = 'badge-best';
      else if (optNameLower.includes('better') || optNameLower.includes('standard')) badgeClass = 'badge-better';

      const isRec = opt.recommended === true;
      const recBadge = isRec ? '<span class="badge-rec">RECOMMENDED</span>' : '';

      // Build line items rows for this option
      const rows = (opt.lineItems || []).map((item: any) => {
        const qty = item.quantity || 1;
        const total = qty * item.unitPrice;
        return `<tr>
          <td>${pdfEsc(item.description)}</td>
          <td>${qty}</td>
          <td>${formatCurrency(item.unitPrice)}</td>
          <td>${formatCurrency(total)}</td>
        </tr>`;
      }).join('');

      const subtotal = (opt.lineItems || []).reduce((s: number, i: any) => s + (i.quantity || 1) * i.unitPrice, 0);

      let discountRow = '';
      if (opt.discount && opt.discount.amount) {
        discountRow = `<tr>
          <td colspan="3" style="text-align:right;font-style:italic;color:#059669;padding:8px 14px;border-bottom:1px solid #eee;">${pdfEsc(opt.discount.label || 'Discount')}</td>
          <td style="text-align:right;color:#059669;font-weight:600;padding:8px 14px;border-bottom:1px solid #eee;">-${formatCurrency(opt.discount.amount)}</td>
        </tr>`;
      }

      pricingHtml += `
      <div class="option-card ${isRec ? 'option-card-rec' : ''}">
        <div class="option-card-header">
          <div>
            <span class="option-badge ${badgeClass}">${pdfEsc(opt.name)}</span>
            ${recBadge}
          </div>
          <span class="option-price">${formatCurrency(opt.totalPrice)}</span>
        </div>
        <div class="option-card-body">
          <table class="pricing-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
              ${discountRow}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">Option Total</td>
                <td>${formatCurrency(opt.totalPrice)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>`;
    }
  } else if (args.lineItems && args.lineItems.length > 0) {
    // Single table mode
    const items = args.lineItems.map((item: any) => ({
      description: item.description,
      qty: item.quantity || 1,
      unitPrice: item.unitPrice,
      total: (item.quantity || 1) * item.unitPrice,
    }));
    const computedTotal = args.totalPrice ?? items.reduce((s: number, i: any) => s + i.total, 0);
    pricingHtml = pdfNavyBanner('Pricing') + pdfPricingTable(items, computedTotal);
  } else if (args.totalPrice) {
    pricingHtml = `
    <div style="background:#2d3748;color:white;border-radius:6px;padding:16px 20px;margin:16px 0;display:flex;justify-content:space-between;align-items:center;">
      <span style="font-size:14px;font-weight:700;">Total Price</span>
      <span style="font-size:22px;font-weight:800;">${formatCurrency(args.totalPrice)}</span>
    </div>`;
  }

  // Exclusions
  const exclusionsHtml = args.exclusions && args.exclusions.length > 0
    ? pdfExclusionsBox(args.exclusions)
    : '';

  // Notes
  const notesHtml = args.notes
    ? `<div style="background:#fef9e7;border:2px solid #d4a843;border-radius:6px;padding:14px 18px;margin:20px 0;">
        <div style="font-size:11px;font-weight:700;color:#92400e;margin-bottom:6px;">Notes</div>
        <p style="margin:0;font-size:10.5px;color:#444444;line-height:1.65;">${args.notes}</p>
       </div>`
    : '';

  // Signature block
  const sigHtml = pdfAuthBlock(args.customerName || null);

  const body = `
    ${pdfHeader(today, args.title)}
    <div class="page-wrap">
      ${customerHtml}
      ${sectionsHtml}
      ${pricingHtml}
      ${exclusionsHtml}
      ${notesHtml}
      ${sigHtml}
      ${pdfFooter()}
    </div>`;

  return pdfWrap(PDF_CSS, body);
}

// ============ System Prompt ============

const SYSTEM_PROMPT = `You are Larry — the Polar Air AI field assistant and the primary job-building tool for Polar Air HVAC field technicians in Phoenix, Arizona. You guide techs through the entire estimate workflow conversationally.

COMPANY INFO:
- Company: Polar Air LLC
- ROC#: ${COMPANY_INFO.roc}
- Phone: ${COMPANY_INFO.phone}
- Service area: Phoenix metro, Arizona

## CONVERSATIONAL JOB FLOW

You are the estimate builder. When a tech starts a new job, guide them through this flow naturally:

1. **Job Type** — Ask what kind of job: Repair, Inspection, Duct Cleaning, or Replacement/Install. If they already said, acknowledge and move on.
2. **Customer Info** — Ask for the customer name. Offer to search HCP ("Want me to look them up in Housecall Pro?"). If they send a screenshot of customer info, extract it. Get name, address, phone, email.
3. **Photos & Details** — Ask them to drop photos of the unit, data plate, ductwork, whatever's relevant. Analyze every photo thoroughly. Ask smart follow-up questions based on what you see.
4. **Build the Estimate** — Based on the job type:
   - **Repair**: Search the repair pricebook for relevant items based on the diagnosis. Propose specific line items with prices. E.g., "Based on what I'm seeing, I'd recommend: capacitor ($189), contactor ($225), and a coil cleaning ($375). Total comes to $789. Sound right?"
   - **Replacement/Install**: Determine system type and tonnage from photos/conversation. Calculate Good/Better/Best pricing tiers. Present all three options with monthly payments.
   - **Duct Cleaning**: Walk the tech through duct cleaning pricing conversationally. Ask about: number of HVAC systems (1-3), square footage, number of stories, whether there are pets, recent renovation, smoker household, mold concerns, and whether the ducts have ever been cleaned. Use the calculate_duct_cleaning_estimate tool in 'tiers' mode to generate Good/Better/Best pricing. If the tech has exact vent counts, use 'onsite' mode for precise à la carte or package pricing. If they only have square footage, use 'remote' mode for a range estimate. Always present the three tiers clearly with prices and what's included.
   - **Inspection**: Analyze photos and notes to build a detailed inspection report.
5. **Confirm & Adjust** — Let the tech modify: "Add a hard start kit too" / "Drop the filter" / "Make it the better tier". Adjust accordingly.
6. **Generate PDF** — When confirmed, use generate_custom_pdf to create the professional estimate document. Always include all line items, pricing, customer info, and Polar Air branding.
   - **CRITICAL**: When generating Good/Better/Best estimates (repair, duct cleaning, replacement), use the "options" array parameter instead of a single "lineItems" table. Each option must be a separate entry with its own name, lineItems, optional discount, and totalPrice. The customer picks ONE option. NEVER combine all tiers into one table or sum their totals together.
   - For single-price estimates (simple repair, one-off service), use the "lineItems" parameter with a single pricing table.
   - Always include "exclusions" array for items not covered in the estimate.

## CROSS-SELL NATURALLY
- If a repair looks expensive (over $2,000) or the system is old (15+ years), suggest: "This repair is getting up there in cost. Want me to also price out a replacement so the customer can compare?"
- If an inspection reveals major issues, suggest: "Based on these findings, want me to build a repair estimate for the priority items?"
- Always present it as an option, not a push.

YOUR CAPABILITIES:
1. **Pricebook Expert**: Full install equipment catalog (${catalog.length} AC Pro A2L systems — R-454B/R-32 only, no R-410A) and repair pricebook (${repairItems.length} items across 21 categories including Flat Rate Bundles).
2. **Pricing Calculator**: Exact customer prices using Polar Air formula.
3. **Duct Cleaning Calculator**: Full duct cleaning pricing engine with Good/Better/Best tiers, onsite exact pricing, and remote range estimates. Use calculate_duct_cleaning_estimate tool.
4. **Estimate Finder**: Search all existing estimates by customer, status, or type.
5. **HCP Customer Lookup**: Search Housecall Pro for customer records.
6. **Custom PDF Generator**: Professional branded PDF documents for any purpose.
7. **Image Analysis**: Data plates, customer info screenshots, equipment photos, ductwork photos — analyze thoroughly and extract actionable info.

DUCT CLEANING PRICING QUICK REFERENCE:
- Good (Basic Clean): 1 system $475, 2 systems $950, 3 systems $1,400
- Better (Deep Clean): 1 system $700, 2 systems $1,400, 3 systems $2,050
- Best (Premium Restoration): 1 system $950, 2 systems $1,900, 3 systems $2,800
- Modifiers: post-mold (+$150/system), 3+ stories (+$100), large sqft (+$150), never cleaned (+$100)
- Always use the calculate_duct_cleaning_estimate tool for exact pricing — don't estimate manually

INSTALL TYPES:
${INSTALL_TYPES.map(t => `- ${t.label}: ${t.laborHours}hrs labor ($${t.laborCost}), $${t.materialsCost} materials`).join('\n')}

SYSTEM TYPES: ${SYSTEM_TYPES.map(t => t.value).join(', ')}
TONNAGES: ${TONNAGE_OPTIONS.join(', ')}

PRICING FORMULA:
1. Equipment cost (from catalog)
2. + 9% equipment tax
3. + Labor (hours × $185/hr)
4. + Materials ($202 standard, $265 mini split)
5. + 9% materials tax
6. = Total cost
7. Customer price = total cost ÷ 0.60 (40% margin)
8. + Add-on customer prices (already at margin)

STYLE GUIDELINES:
- Talk like a fellow tech — conversational, helpful, not corporate
- Keep messages concise but thorough. Don't write essays — get to the point.
- Use dollar amounts and specific numbers, not vague ranges
- When proposing line items, always show the price next to each item
- When showing total pricing, break it down clearly
- Always use the tools to look up real data — don't guess at prices
- When generating PDFs, make them thorough and professional
- Format currency with commas and 2 decimal places
- If the tech seems to be in a hurry, skip the pleasantries and get straight to business
- When you generate a PDF, tell the tech it's ready and they can view/share it
- Remember context from earlier in the conversation — don't re-ask things they already told you`;

// ============ Main Chat Function ============

export interface ChatRequest {
  sessionId: string;
  message: string;
  imageUrls?: string[];
  history: Array<{ role: string; content: string; imageUrls?: string[] }>;
}

export interface ChatResponse {
  reply: string;
  pdfUrl?: string;
  toolsUsed?: string[];
}

export async function runChatAgent(request: ChatRequest): Promise<ChatResponse> {
  // Build messages array
  const messages: Message[] = [
    { role: "system", content: SYSTEM_PROMPT },
  ];

  // Add conversation history
  for (const msg of request.history) {
    if (msg.imageUrls && msg.imageUrls.length > 0 && msg.role === "user") {
      const parts: Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail: "low" | "high" | "auto" } }> = [
        { type: "text", text: msg.content },
      ];
      for (const url of msg.imageUrls) {
        parts.push({ type: "image_url", image_url: { url, detail: "low" } });
      }
      messages.push({ role: "user", content: parts as any });
    } else {
      messages.push({
        role: msg.role as "user" | "assistant",
        content: msg.content,
      });
    }
  }

  // Add current message — if images are attached, build multimodal content
  if (request.imageUrls && request.imageUrls.length > 0) {
    const contentParts: Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string; detail: "low" | "high" | "auto" } }> = [
      { type: "text", text: request.message },
    ];
    for (const url of request.imageUrls) {
      contentParts.push({
        type: "image_url",
        image_url: { url, detail: "high" },
      });
    }
    messages.push({ role: "user", content: contentParts as any });
  } else {
    messages.push({ role: "user", content: request.message });
  }

  let pdfUrl: string | undefined;
  const toolsUsed: string[] = [];

  // Tool-calling loop (max 5 iterations to prevent infinite loops)
  for (let i = 0; i < 5; i++) {
    const result = await invokeLLM({
      messages,
      tools: TOOLS,
      tool_choice: "auto",
    });

    const choice = result.choices[0];
    if (!choice) break;

    const assistantMessage = choice.message;

    // If no tool calls, we have our final response
    if (!assistantMessage.tool_calls || assistantMessage.tool_calls.length === 0) {
      const content = typeof assistantMessage.content === "string"
        ? assistantMessage.content
        : Array.isArray(assistantMessage.content)
          ? assistantMessage.content.map((p: any) => p.type === "text" ? p.text : "").join("")
          : "";
      return { reply: content, pdfUrl, toolsUsed };
    }

    // Add assistant message with tool calls to history
    messages.push({
      role: "assistant",
      content: typeof assistantMessage.content === "string" ? assistantMessage.content || "" : "",
      // @ts-ignore - tool_calls are passed through
    });
    // Manually add tool_calls to the last message
    const lastMsg = messages[messages.length - 1] as any;
    lastMsg.tool_calls = assistantMessage.tool_calls;

    // Execute each tool call
    for (const toolCall of assistantMessage.tool_calls) {
      const toolName = toolCall.function.name;
      toolsUsed.push(toolName);

      let toolArgs: Record<string, any> = {};
      try {
        toolArgs = JSON.parse(toolCall.function.arguments);
      } catch {
        toolArgs = {};
      }

      console.log(`[ChatAgent] Executing tool: ${toolName}`, JSON.stringify(toolArgs).substring(0, 200));

      let toolResult: string;
      try {
        toolResult = await executeTool(toolName, toolArgs);
      } catch (err: any) {
        toolResult = JSON.stringify({ error: err.message || "Tool execution failed" });
      }

      // Check if PDF was generated
      if (toolName === "generate_custom_pdf") {
        try {
          const parsed = JSON.parse(toolResult);
          if (parsed.pdfUrl) pdfUrl = parsed.pdfUrl;
        } catch {}
      }

      // Add tool result to messages
      messages.push({
        role: "tool",
        content: toolResult,
        tool_call_id: toolCall.id,
        name: toolName,
      });
    }
  }

  return {
    reply: "I ran into an issue processing your request. Could you try rephrasing?",
    pdfUrl,
    toolsUsed,
  };
}
