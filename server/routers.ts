import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { nanoid } from "nanoid";
import { invokeLLM } from "./_core/llm";
import { invokeVisionLLM } from "./visionLLM";
import { storagePut } from "./storage";
import { createEstimate, getEstimateByShareId, getAllEstimates, updateEstimate } from "./db";
import { generateEstimatePdfHtml } from "./pdfTemplate";
import pricebookData from "../shared/pricebook.json";
import {
  calculatePricing,
  calculateMonthlyPayment,
  type PricebookItem,
  SYSTEM_TYPES,
  SURCHARGES,
} from "../shared/pricing";
import { getEquipmentDescription } from "../shared/equipmentDescriptions";

const catalog = pricebookData as PricebookItem[];

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ============ Pricebook / Equipment ============
  pricebook: router({
    getEquipment: publicProcedure
      .input(z.object({
        systemType: z.string(),
        tonnage: z.number(),
      }))
      .query(({ input }) => {
        const items = catalog.filter(
          i => i.systemType === input.systemType && i.tonnage === input.tonnage
        );
        const good = items.find(i => i.tierClass === "entry") || null;
        const better = items.find(i => i.tierClass === "mid") || null;
        const best = items.find(i => i.tierClass === "premium") || null;

        // Attach rich descriptions
        const withDesc = (item: PricebookItem | null, tier: string) => {
          if (!item) return null;
          return { ...item, description: getEquipmentDescription(item, tier) };
        };

        return {
          good: withDesc(good, "entry"),
          better: withDesc(better, "mid"),
          best: withDesc(best, "premium"),
        };
      }),

    getAvailableTonnages: publicProcedure
      .input(z.object({ systemType: z.string() }))
      .query(({ input }) => {
        const tonnages = Array.from(new Set(catalog.filter(i => i.systemType === input.systemType).map(i => i.tonnage)));
        return tonnages.sort((a, b) => a - b);
      }),

    getSystemTypes: publicProcedure.query(() => {
      return SYSTEM_TYPES;
    }),

    calculatePrice: publicProcedure
      .input(z.object({
        equipment: z.any(),
        installType: z.string(),
        selectedSurcharges: z.array(z.string()),
        additionalLaborHours: z.number().default(0),
        flexRunCount: z.number().default(1),
        additionalMiniSplitHeads: z.number().default(0),
      }))
      .mutation(({ input }) => {
        return calculatePricing(
          input.equipment as PricebookItem,
          input.installType,
          input.selectedSurcharges,
          input.additionalLaborHours,
          input.flexRunCount,
          input.additionalMiniSplitHeads,
        );
      }),
  }),

  // ============ Customer Info Photo Analysis ============
  customerPhoto: router({
    analyze: publicProcedure
      .input(z.object({
        imageBase64: z.string(),
      }))
      .mutation(async ({ input }) => {
        try {
          console.log("[customerPhoto] Starting analysis, image size:", Math.round(input.imageBase64.length / 1024), "KB");
          const result = await invokeVisionLLM({
            messages: [
              {
                role: "system",
                content: `You are an expert at reading HVAC work orders, invoices, service tickets, and customer documents. Extract customer contact information from the provided photo and return it as JSON with these exact fields: name (customer full name), address (full service address), phone (phone number), email (email address). If you cannot determine a field, use null.`,
              },
              {
                role: "user",
                content: [
                  { type: "text", text: "Please extract the customer information from this document photo." },
                  { type: "image_url", image_url: { url: input.imageBase64, detail: "auto" } },
                ],
              },
            ],
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "customer_info",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    name: { type: ["string", "null"] },
                    address: { type: ["string", "null"] },
                    phone: { type: ["string", "null"] },
                    email: { type: ["string", "null"] },
                  },
                  required: ["name", "address", "phone", "email"],
                  additionalProperties: false,
                },
              },
            },
            max_tokens: 512,
          });

          const content = result.choices[0]?.message?.content;
          if (typeof content === "string") {
            try { return JSON.parse(content); } catch (e) {
              console.error("[customerPhoto] JSON parse error:", e);
            }
          }
        } catch (err) {
          console.error("[customerPhoto] Vision analysis failed:", err instanceof Error ? err.message : err);
          throw err;
        }
        return { name: null, address: null, phone: null, email: null };
      }),
  }),

  // ============ Multi-Photo Site Analysis ============
  siteAnalysis: router({
    analyze: publicProcedure
      .input(z.object({
        images: z.array(z.string()),
      }))
      .mutation(async ({ input }) => {
        const emptyResult = {
          equipmentInfo: null as Record<string, string | null> | null,
          siteConditions: null as Record<string, string | null> | null,
          suggestedSurcharges: [] as string[],
          suggestedInstallType: null as string | null,
          suggestedSystemType: null as string | null,
          suggestedTonnage: null as number | null,
          followUpQuestions: [] as Array<{ id: string; question: string; type: string; options: string[]; context: string; impactField: string; impactValue: string | null }>,
        };

        if (input.images.length === 0) {
          return emptyResult;
        }

        const totalKB = Math.round(input.images.reduce((s, i) => s + i.length, 0) / 1024);
        console.log(`[siteAnalysis] Analyzing ${input.images.length} photos, total size: ${totalKB} KB`);

        const imageContents = input.images.map((img) => ({
          type: "image_url" as const,
          image_url: { url: img, detail: "low" as const },
        }));

        const surchargeKeys = Object.keys(SURCHARGES);
        const surchargeList = surchargeKeys.map(k => `${k}: ${SURCHARGES[k].label} ($${SURCHARGES[k].cost})`).join("\n");

        try {
          const result = await invokeVisionLLM({
            messages: [
              {
                role: "system",
                content: `You are a senior HVAC field technician and estimator for Polar Air in Phoenix, Arizona. You are analyzing a batch of job site photos taken by a tech during an HVAC service call or estimate visit. The photos may include:
- Indoor unit data plates
- Outdoor unit (condenser) data plates
- Attic or rooftop photos showing the installation area
- Ductwork photos
- Electrical panel photos
- General photos of the existing system

Your job is to analyze ALL photos together and extract as much useful information as possible.

AVAILABLE SURCHARGES/ADD-ONS (use these exact keys when suggesting):
${surchargeList}

SYSTEM TYPES AVAILABLE: Gas Split, Heat Pump Split, Package Unit, Mobile Home, Mini Split

Return a JSON object with these fields:

1. equipmentInfo: extracted data plate information
2. siteConditions: what you observe about the job site
3. suggestedSurcharges: array of surcharge keys you'd recommend based on what you see
4. suggestedInstallType: recommended install type based on what you see
5. suggestedSystemType: recommended system type
6. suggestedTonnage: estimated tonnage needed
7. followUpQuestions: array of smart, conversational questions to ask the tech

For followUpQuestions, generate 3-7 questions based on what you actually see in the photos. Each question should have:
- id: unique string identifier
- question: the conversational question text (write like you're talking to a fellow tech, not formal)
- type: "yesno", "choice", or "text"
- options: array of choice options (only for "choice" type, otherwise empty array)
- context: brief note about why you're asking (what you saw in the photo)
- impactField: what this answer affects ("surcharge", "installType", "systemType", "tonnage", "note")
- impactValue: the surcharge key or value this maps to if answered affirmatively

Examples of good follow-up questions:
- "That attic looks pretty tight — is it going to be tough getting the new system in up there?" (yesno, impacts tight_attic surcharge)
- "The ductwork looks like it's seen better days. Want to include new flex runs in the estimate?" (yesno, impacts flex_run surcharge)
- "The plenum box looks pretty deteriorated — recommend replacing it?" (yesno, impacts new_plenum_with_install surcharge)
- "What kind of system are they looking for?" (choice with options like "Standard efficiency", "High efficiency", "One of each for Good/Better/Best")
- "Is this a full new install or a change-out of existing equipment?" (choice with install type options)
- "Any specific thermostat preference?" (text, impacts note)

Be observant and specific about what you see in the photos. If you see a tight attic, mention it. If the ductwork looks bad, say so. If the condenser pad is cracked, note it.`,
              },
              {
                role: "user",
                content: [
                  { type: "text", text: `I'm on a job site doing an estimate. Here are ${input.images.length} photo(s) from the site. Please analyze everything you see and help me build this estimate.` },
                  ...imageContents,
                ],
              },
            ],
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "site_analysis",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    equipmentInfo: {
                      type: ["object", "null"],
                      properties: {
                        brand: { type: ["string", "null"] },
                        modelNumber: { type: ["string", "null"] },
                        serialNumber: { type: ["string", "null"] },
                        tonnage: { type: ["string", "null"] },
                        refrigerantType: { type: ["string", "null"] },
                        approximateAge: { type: ["string", "null"] },
                        indoorBrand: { type: ["string", "null"] },
                        indoorModel: { type: ["string", "null"] },
                        outdoorBrand: { type: ["string", "null"] },
                        outdoorModel: { type: ["string", "null"] },
                      },
                      required: ["brand", "modelNumber", "serialNumber", "tonnage", "refrigerantType", "approximateAge", "indoorBrand", "indoorModel", "outdoorBrand", "outdoorModel"],
                      additionalProperties: false,
                    },
                    siteConditions: {
                      type: ["object", "null"],
                      properties: {
                        atticCondition: { type: ["string", "null"] },
                        ductworkCondition: { type: ["string", "null"] },
                        electricalNotes: { type: ["string", "null"] },
                        condenserPadCondition: { type: ["string", "null"] },
                        generalNotes: { type: ["string", "null"] },
                        overallSystemCondition: { type: ["string", "null"] },
                      },
                      required: ["atticCondition", "ductworkCondition", "electricalNotes", "condenserPadCondition", "generalNotes", "overallSystemCondition"],
                      additionalProperties: false,
                    },
                    suggestedSurcharges: {
                      type: "array",
                      items: { type: "string" },
                    },
                    suggestedInstallType: { type: ["string", "null"] },
                    suggestedSystemType: { type: ["string", "null"] },
                    suggestedTonnage: { type: ["number", "null"] },
                    followUpQuestions: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string" },
                          question: { type: "string" },
                          type: { type: "string", enum: ["yesno", "choice", "text"] },
                          options: { type: "array", items: { type: "string" } },
                          context: { type: "string" },
                          impactField: { type: "string" },
                          impactValue: { type: ["string", "null"] },
                        },
                        required: ["id", "question", "type", "options", "context", "impactField", "impactValue"],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ["equipmentInfo", "siteConditions", "suggestedSurcharges", "suggestedInstallType", "suggestedSystemType", "suggestedTonnage", "followUpQuestions"],
                  additionalProperties: false,
                },
              },
            },
            max_tokens: 4096,
          });

          const content = result.choices[0]?.message?.content;
          console.log("[siteAnalysis] Got response, content length:", content?.length ?? 0);
          if (typeof content === "string") {
            try {
              const parsed = JSON.parse(content);
              return parsed;
            } catch (parseErr) {
              console.error("[siteAnalysis] JSON parse error:", parseErr, "Raw content:", content?.substring(0, 300));
            }
          }
          return emptyResult;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error("[siteAnalysis] Vision analysis failed:", msg);
          throw new Error(`AI analysis failed: ${msg}`);
        }
      }),
  }),

  // ============ Estimates CRUD ============
  estimates: router({
    create: publicProcedure
      .input(z.object({
        customerName: z.string().optional(),
        customerAddress: z.string().optional(),
        customerPhone: z.string().optional(),
        customerEmail: z.string().optional(),
        existingBrand: z.string().optional(),
        existingModel: z.string().optional(),
        existingSerial: z.string().optional(),
        existingTonnage: z.string().optional(),
        existingRefrigerant: z.string().optional(),
        existingAge: z.string().optional(),
        dataPlateImageUrl: z.string().optional(),
        systemType: z.string().optional(),
        tonnage: z.string().optional(),
        installType: z.string().optional(),
        addOns: z.any().optional(),
        additionalLaborHours: z.number().optional(),
        weekendInstall: z.string().optional(),
        selectedOption: z.string().optional(),
        goodOption: z.any().optional(),
        betterOption: z.any().optional(),
        bestOption: z.any().optional(),
        equipmentCost: z.number().optional(),
        taxAmount: z.number().optional(),
        laborCost: z.number().optional(),
        surcharges: z.number().optional(),
        additionalLabor: z.number().optional(),
        totalCost: z.number().optional(),
        customerPrice: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const shareId = nanoid(12);
        const estimate = await createEstimate({
          shareId,
          ...input,
          status: "draft",
        });
        return estimate;
      }),

    update: publicProcedure
      .input(z.object({
        id: z.number(),
        data: z.any(),
      }))
      .mutation(async ({ input }) => {
        return updateEstimate(input.id, input.data);
      }),

    getByShareId: publicProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input }) => {
        return getEstimateByShareId(input.shareId);
      }),

    list: publicProcedure.query(async () => {
      return getAllEstimates();
    }),

    generatePdf: publicProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input }) => {
        const estimate = await getEstimateByShareId(input.shareId);
        if (!estimate) throw new Error("Estimate not found");

        const html = generateEstimatePdfHtml(estimate as any);
        const fileKey = `estimates/${estimate.shareId}-${Date.now()}.html`;
        const { url } = await storagePut(fileKey, html, "text/html");

        await updateEstimate(estimate.id, { pdfUrl: url, status: "sent" });

        return { url };
      }),
  }),
});

export type AppRouter = typeof appRouter;
