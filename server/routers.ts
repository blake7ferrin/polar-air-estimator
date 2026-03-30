import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { nanoid } from "nanoid";
import { invokeLLM } from "./_core/llm";
import { invokeVisionLLM, type VisionMessage } from "./visionLLM";
import { storagePut } from "./storage";
import { createEstimate, getEstimateByShareId, getEstimateById, getAllEstimates, getEstimatesByUserId, updateEstimate, deleteEstimate, createInspectionReport, getInspectionReportByShareId, getAllInspectionReports, updateInspectionReport, deleteInspectionReport, createDuctCleaningEstimate, getDuctCleaningEstimateByShareId, getAllDuctCleaningEstimates, updateDuctCleaningEstimate, deleteDuctCleaningEstimate, createDocument, getDocumentsByEstimateId, getAllDocuments, deleteDocument } from "./db";
import { generateEstimatePdfHtml } from "./pdfTemplate";
import { generateInspectionPdfHtml } from "./inspectionPdfTemplate";
import pricebookData from "../shared/pricebook.json";
import repairPricebookData from "../shared/repair_pricebook.json";
import {
  calculatePricing,
  calculateMonthlyPayment,
  calculateDuctCleaningPricing,
  type PricebookItem,
  type DuctCleaningPropertyDetails,
  SYSTEM_TYPES,
  INSTALL_TYPES,
  ADD_ONS,
  COMPANY_INFO,
} from "../shared/pricing";
import { getEquipmentDescription } from "../shared/equipmentDescriptions";
import * as hcp from "./housecallpro";
import { runChatAgent } from "./chatAgent";
import { createChatMessage, getChatMessagesBySession, deleteChatSession } from "./db";
import { createDocDraft, getDocDraftByShareId, getAllDocDrafts, updateDocDraft, deleteDocDraft } from "./db";
import { generateReplacementPdfHtml, generateDuctCleaningEstimatePdfHtml, generateHailDamagePdfHtml, generateNewConstructionPdfHtml } from "./docPdfTemplates";
import { runBlueprintAnalysis } from "./blueprintAnalyzer";
import { createBlueprintAnalysis, getBlueprintAnalysisByShareId, getAllBlueprintAnalyses, getBlueprintAnalysisById, getBlueprintAnalysesByUserId, deleteBlueprintAnalysis, getBlueprintTilesByAnalysisId, updateBlueprintAnalysis, getDocDraftsByUserId } from "./db";

const catalog = pricebookData as PricebookItem[];

function assertOwnedRecord(recordUserId: number | null | undefined, ctxUser: { id: number; role: "user" | "admin" }) {
  if (ctxUser.role === "admin") return;
  if (recordUserId !== ctxUser.id) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have access to this record",
    });
  }
}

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
    getEquipment: protectedProcedure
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

    getAvailableTonnages: protectedProcedure
      .input(z.object({ systemType: z.string() }))
      .query(({ input }) => {
        const tonnages = Array.from(new Set(catalog.filter(i => i.systemType === input.systemType).map(i => i.tonnage)));
        return tonnages.sort((a, b) => a - b);
      }),

    getSystemTypes: protectedProcedure.query(() => {
      return SYSTEM_TYPES;
    }),

    calculatePrice: protectedProcedure
      .input(z.object({
        equipment: z.any(),
        installType: z.string(),
        selectedAddOns: z.array(z.object({ id: z.string(), qty: z.number().optional() })).default([]),
      }))
      .mutation(({ input }) => {
        return calculatePricing(
          input.equipment as PricebookItem,
          input.installType,
          input.selectedAddOns,
        );
      }),
  }),

  // ============ Customer Info Photo Analysis ============
  customerPhoto: router({
    analyze: protectedProcedure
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
                content: `You are an expert at extracting customer contact information from any type of document or screenshot. This includes but is not limited to: HVAC work orders, invoices, service tickets, text message screenshots, email screenshots, Housecall Pro screenshots, CRM screenshots, customer profiles, business cards, handwritten notes, or any image containing customer details. Extract the customer contact information and return it as JSON with these exact fields: name (customer full name), address (full service address including city and state), phone (phone number), email (email address). Look carefully at all text in the image — customer info may appear in headers, sidebars, message threads, or any part of the document. If you cannot determine a field, use null.`,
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
    analyze: protectedProcedure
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

        const addOnList = ADD_ONS.map(a => `${a.id}: ${a.name} ($${a.customerPrice})`).join("\n");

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

AVAILABLE ADD-ONS (use these exact ids when suggesting):
${addOnList}

SYSTEM TYPES AVAILABLE: Gas Split, Heat Pump Split, Package Unit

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
    create: protectedProcedure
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
      .mutation(async ({ input, ctx }) => {
        const shareId = nanoid(12);
        const estimate = await createEstimate({
          shareId,
          userId: ctx.user.id,
          ...input,
          status: "draft",
        });
        return estimate;
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        data: z.any(),
      }))
      .mutation(async ({ input, ctx }) => {
        const estimate = await getEstimateById(input.id);
        if (!estimate) throw new Error("Estimate not found");
        assertOwnedRecord(estimate.userId, ctx.user);
        return updateEstimate(input.id, input.data);
      }),

    getByShareId: publicProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input }) => {
        return getEstimateByShareId(input.shareId);
      }),

    list: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role === "admin") {
        return getAllEstimates();
      }
      return getEstimatesByUserId(ctx.user.id);
    }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const estimate = await getEstimateById(input.id);
        if (!estimate) throw new Error("Estimate not found");
        assertOwnedRecord(estimate.userId, ctx.user);
        await deleteEstimate(input.id);
        return { success: true };
      }),

    updateStatus: protectedProcedure
      .input(z.object({ id: z.number(), status: z.enum(["draft", "sent", "accepted", "declined"]) }))
      .mutation(async ({ input, ctx }) => {
        const estimate = await getEstimateById(input.id);
        if (!estimate) throw new Error("Estimate not found");
        assertOwnedRecord(estimate.userId, ctx.user);
        return updateEstimate(input.id, { status: input.status });
      }),

    customerUpdateStatus: publicProcedure
      .input(z.object({
        shareId: z.string(),
        status: z.enum(["accepted", "declined"]),
        declineReason: z.string().optional(), // accepted but not yet stored (pending DB migration)
      }))
      .mutation(async ({ input }) => {
        const estimate = await getEstimateByShareId(input.shareId);
        if (!estimate) throw new Error("Estimate not found");
        const updateData: Record<string, unknown> = { status: input.status };
        // declineReason column pending DB migration — skip for now
        // if (input.declineReason) updateData.declineReason = input.declineReason;
        await updateEstimate(estimate.id, updateData);
        return { success: true, status: input.status };
      }),

    generatePdf: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const estimate = await getEstimateByShareId(input.shareId);
        if (!estimate) throw new Error("Estimate not found");
        assertOwnedRecord(estimate.userId, ctx.user);

        const html = generateEstimatePdfHtml(estimate as any);
        const fileKey = `estimates/${estimate.shareId}-${Date.now()}.html`;
        const { url } = await storagePut(fileKey, html, "text/html");

        await updateEstimate(estimate.id, { pdfUrl: url, status: "sent" });
        await createDocument({
          estimateId: estimate.shareId,
          estimateType: "install",
          customerName: estimate.customerName || undefined,
          pdfUrl: url,
          label: `Install Estimate — ${estimate.selectedOption ? estimate.selectedOption.charAt(0).toUpperCase() + estimate.selectedOption.slice(1) : "Full"} Option`,
        });

        return { url };
      }),

    clone: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const original = await getEstimateByShareId(input.shareId);
        if (!original) throw new Error("Estimate not found");
        assertOwnedRecord(original.userId, ctx.user);
        const newShareId = nanoid(12);
        const cloned = await createEstimate({
          shareId: newShareId,
          userId: ctx.user.id,
          customerName: original.customerName,
          customerAddress: original.customerAddress,
          customerPhone: original.customerPhone,
          customerEmail: original.customerEmail,
          existingBrand: original.existingBrand,
          existingModel: original.existingModel,
          existingSerial: original.existingSerial,
          existingTonnage: original.existingTonnage,
          existingRefrigerant: original.existingRefrigerant,
          existingAge: original.existingAge,
          dataPlateImageUrl: original.dataPlateImageUrl,
          systemType: original.systemType,
          tonnage: original.tonnage,
          installType: original.installType,
          addOns: original.addOns,
          additionalLaborHours: original.additionalLaborHours,
          weekendInstall: original.weekendInstall,
          selectedOption: original.selectedOption,
          goodOption: original.goodOption,
          betterOption: original.betterOption,
          bestOption: original.bestOption,
          equipmentCost: original.equipmentCost,
          taxAmount: original.taxAmount,
          laborCost: original.laborCost,
          surcharges: original.surcharges,
          additionalLabor: original.additionalLabor,
          totalCost: original.totalCost,
          customerPrice: original.customerPrice,
          status: "draft",
        });
        return cloned;
      }),

    // AI Chat Editor — processes natural language requests to modify estimate data
    aiEdit: protectedProcedure
      .input(z.object({
        estimateData: z.any(),
        message: z.string(),
        chatHistory: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })).optional(),
      }))
      .mutation(async ({ input }) => {
        const addOnList2 = ADD_ONS.map(a => `${a.id}: ${a.name} ($${a.customerPrice})`).join("\n");

        const systemTypesList = SYSTEM_TYPES.map(s => s.value).join(", ");

        // Build available equipment context from pricebook
        const availableTonnages = Array.from(new Set(catalog.map(i => i.tonnage))).sort((a, b) => a - b);

        const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
          {
            role: "system",
            content: `You are an AI assistant for Polar Air HVAC estimate editing. A tech is reviewing an estimate and wants to make changes via natural language.

CURRENT ESTIMATE DATA:
${JSON.stringify(input.estimateData, null, 2)}

AVAILABLE SYSTEM TYPES: ${systemTypesList}
AVAILABLE TONNAGES: ${availableTonnages.join(", ")}
AVAILABLE ADD-ONS:
${addOnList2}

INSTALL TYPES (use these exact IDs): ${INSTALL_TYPES.map(t => `${t.id}: ${t.label}`).join(', ')}

Your job is to interpret the tech's request and return a JSON object with:
1. "changes": an object containing only the fields that need to change. Use these field names:
   - customerName, customerAddress, customerPhone, customerEmail (customer info)
   - systemType, tonnage (equipment selection — if changed, set "reloadEquipment": true)
   - installType (install type)
   - addSurcharges: array of add-on IDs to ADD
   - removeSurcharges: array of add-on IDs to REMOVE
   - selectedOption: "good", "better", or "best"
2. "reloadEquipment": boolean — true if systemType or tonnage changed (need to re-fetch from pricebook)
3. "message": a friendly confirmation message describing what you changed, written conversationally like you're talking to a fellow tech
4. "needsMoreInfo": boolean — true if the request is ambiguous and you need clarification

IMPORTANT RULES:
- If the tech says "looks good", "done", "finalize", "save it", etc., return { "changes": {}, "reloadEquipment": false, "message": "Looks good! Ready to save.", "finalize": true }
- If you can't understand the request, set needsMoreInfo: true and ask a clarifying question in message
- Always be conversational and helpful
- For tonnage changes, use numbers like 2, 2.5, 3, 3.5, 4, 5
- When adding/removing add-ons, use the exact IDs from the list above`,
          },
        ];

        // Add chat history
        if (input.chatHistory) {
          for (const msg of input.chatHistory) {
            messages.push({ role: msg.role, content: msg.content });
          }
        }

        messages.push({ role: "user", content: input.message });

        try {
          const result = await invokeVisionLLM({
            messages,
            max_tokens: 1024,
          });

          const content = result.choices[0]?.message?.content;
          if (typeof content === "string") {
            const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
            try {
              return JSON.parse(cleaned);
            } catch {
              return { changes: {}, reloadEquipment: false, message: content, needsMoreInfo: false };
            }
          }
          return { changes: {}, reloadEquipment: false, message: "I didn't quite catch that. Could you rephrase?", needsMoreInfo: true };
        } catch (err: any) {
          console.error("[AI Edit] Failed:", err?.message || err);
          return { changes: {}, reloadEquipment: false, message: "Sorry, I had trouble processing that. Try again?", needsMoreInfo: true };
        }
      }),
  }),

  // ============ Inspection Reports ============
  inspection: router({
    analyzePhotos: protectedProcedure
      .input(z.object({ photos: z.array(z.string()), systemInfo: z.any().optional() }))
      .mutation(async ({ input }) => {
        try {
          const imageContent = input.photos.map((photo: string) => ({
            type: "image_url" as const,
            image_url: { url: photo.startsWith("data:") ? photo : `data:image/jpeg;base64,${photo}`, detail: "low" as const },
          }));

          const response = await invokeVisionLLM({ messages: [
            {
              role: "system",
              content: `You are a senior HVAC inspector for Polar Air (Arizona, ROC# 359982). You are writing a professional inspection report that will be presented to the homeowner. Analyze the provided photos thoroughly and extract every detail you can see.

Return a JSON object with these fields:
{
  "systemInfo": {
    "brand": "string or null",
    "model": "string or null",
    "serial": "string or null",
    "age": "string estimate or null",
    "tonnage": "string or null",
    "refrigerantType": "string or null",
    "systemType": "string (e.g. Gas Split, Heat Pump Split, Package Unit)",
    "location": "string (e.g. Rooftop, Side Yard, Attic, Closet)"
  },
  "measuredPerformance": {
    "suctionPressure": "string or null (e.g. '118 PSI')",
    "liquidPressure": "string or null (e.g. '285 PSI')",
    "evaporatorSatTemp": "string or null",
    "condensingTemp": "string or null",
    "compressorAmps": "string or null",
    "blowerMotorAmps": "string or null",
    "returnAirTemp": "string or null",
    "supplyAirTemp": "string or null",
    "temperatureSplit": "string or null",
    "notes": "string or null - any other measured values visible in photos"
  },
  "conditionRatings": {
    "compressor": 1-5,
    "condenserCoil": 1-5,
    "evaporatorCoil": 1-5,
    "blowerMotor": 1-5,
    "electrical": 1-5,
    "ductwork": 1-5,
    "thermostat": 1-5,
    "refrigerantLines": 1-5,
    "drainLine": 1-5,
    "airFilter": 1-5
  },
  "overallRating": "good" | "fair" | "poor",
  "physicalObservations": ["Detailed bullet points of EVERYTHING observed - coil condition, blower compartment cleanliness, ductwork condition, electrical penetrations, cabinet condition, evidence of neglect, corrosion, biological growth, debris, etc. Be specific and thorough. 8-15 items."],
  "primaryIssues": [
    {
      "title": "Issue title (e.g. Severe Airflow Restriction)",
      "evidence": ["Supporting evidence bullet 1", "Supporting evidence bullet 2"]
    }
  ],
  "performanceAnalysis": "A detailed 2-3 paragraph professional analysis of what the measurements and observations mean. Compare to normal operating ranges. Identify efficiency losses, safety concerns, and remaining useful life estimates. Reference specific data points.",
  "recommendations": {
    "immediate": ["High priority items that need attention now - safety or functionality concerns"],
    "secondary": ["Important but not urgent items"],
    "replacement": {
      "recommended": true/false,
      "reasons": ["Specific reasons why replacement is recommended, if applicable"],
      "summary": "One paragraph explaining the replacement recommendation or why the system can continue with repairs"
    }
  },
  "overallAssessment": "A professional 2-3 paragraph summary of the system's overall condition, what was found, and the recommended path forward. This is the executive summary the homeowner reads first.",
  "observations": ["Legacy field - brief observation strings"],
  "concerns": ["Legacy field - brief concern strings"],
  "analysis": "Legacy field - single paragraph analysis"
}

Rate 5=Excellent, 4=Good, 3=Fair, 2=Poor, 1=Critical. Only rate components you can reasonably assess from the photos. If you cannot see a component, still provide a reasonable estimate based on system age and overall condition. Be extremely thorough and professional. This report represents Polar Air's expertise.`,
            },
            {
              role: "user",
              content: [
                { type: "text" as const, text: `Please analyze these ${input.photos.length} HVAC system photos and provide a complete inspection assessment.${input.systemInfo ? ` Known system info: ${JSON.stringify(input.systemInfo)}` : ""}` },
                ...imageContent,
              ],
            },
          ] });

          const rawContent = response.choices?.[0]?.message?.content || "";
          const cleaned = rawContent.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
          return JSON.parse(cleaned);
        } catch (err: any) {
          console.error("[Inspection] AI analysis failed:", err?.message || err);
          throw new Error(`AI analysis failed: ${err?.message || "Unknown error"}`);
        }
      }),

    generateAnalysis: protectedProcedure
      .input(z.object({
        systemInfo: z.any(),
        conditionRatings: z.any(),
        overallRating: z.string(),
        overallNotes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        try {
          const response = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `You are a senior HVAC inspector writing a comprehensive professional inspection report for Polar Air (Arizona, ROC# 359982). Based on the system information, condition ratings, and any notes provided, write an extremely detailed and professional report.

You MUST return a JSON object with ALL of these fields:
{
  "analysis": "A detailed 3-4 paragraph professional analysis covering: (1) System overview and age-related concerns, (2) Performance analysis comparing to normal operating ranges, (3) Efficiency assessment and energy cost implications, (4) Safety evaluation. Reference specific component ratings and measurements.",
  "recommendations": "A detailed multi-paragraph recommendations section organized by priority: (1) IMMEDIATE/HIGH PRIORITY items with specific action items, (2) SECONDARY items for near-term attention, (3) STRONG RECOMMENDATION section - if system is old or in poor condition, make a clear case for replacement with specific reasons. Include estimated costs where possible.",
  "physicalObservations": ["8-15 detailed bullet points of physical condition observations - coil condition, blower compartment, ductwork, electrical, cabinet condition, evidence of neglect, corrosion, biological growth, etc."],
  "primaryIssues": [{"title": "Issue title", "evidence": ["Supporting evidence 1", "Supporting evidence 2"]}],
  "performanceAnalysis": "2-3 paragraphs analyzing measured performance data if available, comparing to normal ranges, identifying efficiency losses",
  "overallAssessment": "2-3 paragraph executive summary of the system's overall condition and recommended path forward. This is what the homeowner reads first.",
  "replacementRecommended": true/false,
  "replacementReasons": ["Specific reasons if replacement is recommended"],
  "replacementSummary": "One paragraph about replacement recommendation or why repairs are sufficient"
}

Be extremely thorough and professional. This report represents Polar Air's expertise and will be presented to the homeowner. Write in a confident, authoritative tone.`,
              },
              {
                role: "user",
                content: JSON.stringify(input),
              },
            ],
          });

          const rawContent = String(response.choices?.[0]?.message?.content || "");
          const cleaned = rawContent.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
          return JSON.parse(cleaned);
        } catch (err: any) {
          console.error("[Inspection] Analysis generation failed:", err?.message || err);
          throw new Error(`Analysis generation failed: ${err?.message || "Unknown error"}`);
        }
      }),

    create: protectedProcedure
      .input(z.object({
        customerName: z.string().optional(),
        customerAddress: z.string().optional(),
        customerPhone: z.string().optional(),
        customerEmail: z.string().optional(),
        propertyType: z.string().optional(),
        systemBrand: z.string().optional(),
        systemModel: z.string().optional(),
        systemSerial: z.string().optional(),
        systemAge: z.string().optional(),
        systemTonnage: z.string().optional(),
        refrigerantType: z.string().optional(),
        systemType: z.string().optional(),
        systemLocation: z.string().optional(),
        conditionRatings: z.any().optional(),
        overallRating: z.string().optional(),
        overallNotes: z.string().optional(),
        aiAnalysis: z.string().optional(),
        aiRecommendations: z.string().optional(),
        photoUrls: z.any().optional(),
      }))
      .mutation(async ({ input }) => {
        const shareId = nanoid(12);
        const report = await createInspectionReport({
          shareId,
          customerName: input.customerName || null,
          customerAddress: input.customerAddress || null,
          customerPhone: input.customerPhone || null,
          customerEmail: input.customerEmail || null,
          propertyType: input.propertyType || null,
          systemBrand: input.systemBrand || null,
          systemModel: input.systemModel || null,
          systemSerial: input.systemSerial || null,
          systemAge: input.systemAge || null,
          systemTonnage: input.systemTonnage || null,
          refrigerantType: input.refrigerantType || null,
          systemType: input.systemType || null,
          systemLocation: input.systemLocation || null,
          conditionRatings: input.conditionRatings || null,
          overallRating: input.overallRating || null,
          overallNotes: input.overallNotes || null,
          aiAnalysis: input.aiAnalysis || null,
          aiRecommendations: input.aiRecommendations || null,
          photoUrls: input.photoUrls || null,
          status: "complete",
        });
        return report;
      }),

    getByShareId: publicProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input }) => {
        return getInspectionReportByShareId(input.shareId);
      }),

    list: protectedProcedure.query(async () => {
      return getAllInspectionReports();
    }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteInspectionReport(input.id);
        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        shareId: z.string(),
        data: z.object({
          customerName: z.string().optional(),
          customerAddress: z.string().optional(),
          customerPhone: z.string().optional(),
          customerEmail: z.string().optional(),
          systemType: z.string().optional(),
          systemAge: z.string().optional(),
          systemBrand: z.string().optional(),
          systemModel: z.string().optional(),
          systemSerial: z.string().optional(),
          systemTonnage: z.string().optional(),
          conditionRatings: z.any().optional(),
          overallRating: z.string().optional(),
          overallNotes: z.string().optional(),
          analysis: z.string().optional(),
          recommendations: z.string().optional(),
        }),
      }))
      .mutation(async ({ input }) => {
        const report = await getInspectionReportByShareId(input.shareId);
        if (!report) throw new Error("Report not found");
        return updateInspectionReport(report.id, input.data);
      }),

    generatePdf: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input }) => {
        const report = await getInspectionReportByShareId(input.shareId);
        if (!report) throw new Error("Report not found");

        const html = generateInspectionPdfHtml(report as any);
        const fileKey = `inspections/${report.shareId}-${Date.now()}.html`;
        const { url } = await storagePut(fileKey, html, "text/html");

        await updateInspectionReport(report.id, { pdfUrl: url });
        await createDocument({
          estimateId: report.shareId,
          estimateType: "inspection",
          customerName: report.customerName || undefined,
          pdfUrl: url,
          label: "Inspection Report",
        });

        return { url };
      }),
  }),

  // ============ Repair Estimates ============
  repair: router({
    getItems: protectedProcedure.query(() => {
      const repairPricebook = repairPricebookData as { categories: Array<{ category: string; subcategories: Array<{ subcategory: string; items: Array<{ name: string; description?: string; customer_price: number; unit?: string }> }> }> };
      const items: Array<{ name: string; description: string; customer_price: number; unit: string; category: string; subcategory: string }> = [];
      for (const cat of repairPricebook.categories) {
        for (const sub of cat.subcategories) {
          for (const item of sub.items) {
            items.push({
              name: item.name,
              description: item.description || "",
              customer_price: item.customer_price,
              unit: item.unit || "Each",
              category: cat.category,
              subcategory: sub.subcategory || "",
            });
          }
        }
      }
      return items;
    }),

    // AI-powered repair analysis: photos + tech notes → Good/Better/Best tiers
    analyzeRepair: protectedProcedure
      .input(z.object({
        images: z.array(z.string()).optional(),
        techNotes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        // Build compact catalog for the AI (exclude $0 replacement items and non-repair categories)
        type RepairPricebookData = { categories: Array<{ category: string; subcategories: Array<{ subcategory: string; items: Array<{ name: string; description?: string; customer_price: number; unit?: string }> }> }> };
        const pb = repairPricebookData as RepairPricebookData;
        const skipCategories = new Set(["Replacement / Installation", "Maintenance Plans", "Estimates", "Polar Packages", "Commercial Service", "Electrical Bundles"]);
        const catalogLines: string[] = [];
        for (const cat of pb.categories) {
          if (skipCategories.has(cat.category)) continue;
          for (const sub of cat.subcategories) {
            for (const item of sub.items) {
              if (item.customer_price > 0) {
                catalogLines.push(`${item.name}|$${item.customer_price}|${cat.category}`);
              }
            }
          }
        }
        const catalogText = catalogLines.join("\n");

        const systemPrompt = `You are a senior HVAC field technician for Polar Air (Arizona, ROC# 359982) building a professional repair estimate for a customer. You have been given photos of the unit and/or tech notes from the diagnosing technician. Your job is to build three repair tiers (Good, Better, Best) using ONLY items from the pricebook catalog below.

## TIER DEFINITIONS (follow these strictly):

**GOOD — Band-Aid Fix:**
Address ONLY the immediate symptom that was identified. This is the minimum work needed to get the system running today. Do NOT add inspections, cleaning, or unrelated items. Typically 1-3 items. Example: if a capacitor failed, Good = just the capacitor replacement.

**BETTER — Proper Root Cause Repair (RECOMMENDED):**
Fix the actual root cause properly. Include the primary repair plus any directly related components that caused or were caused by the failure (e.g., if a capacitor failed and stressed the motor, include both). Include a diagnostic fee if appropriate. Typically 2-4 items. This should be the option you'd recommend to a homeowner who wants it done right.

**BEST — Full Repair + Targeted Preventive Maintenance:**
Everything in Better, plus preventive maintenance items that are SPECIFICALLY relevant to the identified problem and the equipment's age/condition. Only add items that make logical sense given what you observed — do NOT pad with random items. For older units (8+ years), consider adding refrigerant check, coil cleaning, or drain maintenance if relevant. Typically 3-6 items.

## CRITICAL RULES:
- ONLY use item names that EXACTLY match names in the catalog (copy them verbatim)
- The unitPrice for each item MUST match the catalog price exactly
- Do NOT invent items not in the catalog
- Do NOT add "Air Balance" or unrelated services unless the tech notes specifically mention airflow issues
- Do NOT add the same item to multiple tiers unless qty changes
- Good tier items should be a SUBSET of Better; Better items should be a SUBSET of Best (build up, don't swap out)
- If you cannot identify the specific problem from the photos/notes, say so in the diagnosis and build tiers around the most likely cause based on symptoms described

## DIAGNOSIS FORMAT:
The diagnosis field should be a DETAILED professional paragraph (5-8 sentences) that includes:
1. What specific problem was identified and how it was diagnosed
2. Equipment information (brand, model, age, refrigerant type) if visible in photos
3. Root cause analysis - what caused the failure
4. Impact on system performance and efficiency
5. Risk assessment if left unrepaired (safety, further damage, energy waste)
6. Any measured values observed (if visible in photos: pressures, temps, amp draws)

The equipmentInfo.issues field should be a detailed paragraph describing all visible issues, not just a brief note.

## CATALOG (ItemName|Price|Category):
${catalogText}`;

        const userContent: Array<{ type: string; text?: string; image_url?: { url: string; detail: string } }> = [];
        if (input.images && input.images.length > 0) {
          userContent.push({ type: "text", text: `Here are ${input.images.length} photo(s) of the unit and/or problem area. Look carefully at the data plate, visible components, and any obvious damage or wear:` });
          for (const img of input.images.slice(0, 8)) {
            userContent.push({ type: "image_url", image_url: { url: img, detail: "high" } });
          }
        }
        if (input.techNotes) {
          userContent.push({ type: "text", text: `Technician's diagnostic notes:\n${input.techNotes}` });
        }
        if (!input.images?.length && !input.techNotes) {
          userContent.push({ type: "text", text: "No photos or notes provided. Build a generic estimate for a common residential AC issue (capacitor failure on a mid-age unit)." });
        }
        userContent.push({ type: "text", text: "Based on the photos and/or tech notes above, generate the Good/Better/Best repair estimate tiers. Use ONLY items from the catalog, match prices exactly, and follow the tier definitions strictly." });

        const result = await invokeVisionLLM({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent as VisionMessage["content"] },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "repair_estimate",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  diagnosis: { type: "string", description: "Brief 2-3 sentence diagnosis summary" },
                  equipmentInfo: {
                    type: "object",
                    properties: {
                      brand: { type: ["string", "null"] },
                      model: { type: ["string", "null"] },
                      serial: { type: ["string", "null"] },
                      age: { type: ["string", "null"] },
                      issues: { type: ["string", "null"] },
                    },
                    required: ["brand", "model", "serial", "age", "issues"],
                    additionalProperties: false,
                  },
                  good: {
                    type: "object",
                    properties: {
                      label: { type: "string" },
                      description: { type: "string" },
                      items: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            name: { type: "string" },
                            qty: { type: "number" },
                            unitPrice: { type: "number" },
                            category: { type: "string" },
                          },
                          required: ["name", "qty", "unitPrice", "category"],
                          additionalProperties: false,
                        },
                      },
                    },
                    required: ["label", "description", "items"],
                    additionalProperties: false,
                  },
                  better: {
                    type: "object",
                    properties: {
                      label: { type: "string" },
                      description: { type: "string" },
                      items: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            name: { type: "string" },
                            qty: { type: "number" },
                            unitPrice: { type: "number" },
                            category: { type: "string" },
                          },
                          required: ["name", "qty", "unitPrice", "category"],
                          additionalProperties: false,
                        },
                      },
                    },
                    required: ["label", "description", "items"],
                    additionalProperties: false,
                  },
                  best: {
                    type: "object",
                    properties: {
                      label: { type: "string" },
                      description: { type: "string" },
                      items: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: {
                            name: { type: "string" },
                            qty: { type: "number" },
                            unitPrice: { type: "number" },
                            category: { type: "string" },
                          },
                          required: ["name", "qty", "unitPrice", "category"],
                          additionalProperties: false,
                        },
                      },
                    },
                    required: ["label", "description", "items"],
                    additionalProperties: false,
                  },
                },
                required: ["diagnosis", "equipmentInfo", "good", "better", "best"],
                additionalProperties: false,
              },
            },
          },
          max_tokens: 4000,
        });

        const content = result.choices[0]?.message?.content;
        if (typeof content === "string") {
          try {
            return JSON.parse(content);
          } catch {
            throw new Error("AI returned invalid JSON");
          }
        }
        throw new Error("AI analysis failed");
      }),

    createEstimate: protectedProcedure
      .input(z.object({
        customerName: z.string().optional(),
        customerAddress: z.string().optional(),
        customerPhone: z.string().optional(),
        customerEmail: z.string().optional(),
        notes: z.string().optional(),
        diagnosis: z.string().optional(),
        selectedTier: z.enum(["good", "better", "best"]).optional(),
        goodItems: z.array(z.object({
          name: z.string(),
          qty: z.number(),
          unitPrice: z.number(),
          total: z.number(),
          category: z.string(),
        })).optional(),
        betterItems: z.array(z.object({
          name: z.string(),
          qty: z.number(),
          unitPrice: z.number(),
          total: z.number(),
          category: z.string(),
        })).optional(),
        bestItems: z.array(z.object({
          name: z.string(),
          qty: z.number(),
          unitPrice: z.number(),
          total: z.number(),
          category: z.string(),
        })).optional(),
        items: z.array(z.object({
          name: z.string(),
          qty: z.number(),
          unitPrice: z.number(),
          total: z.number(),
          category: z.string(),
        })),
        totalPrice: z.number(),
      }))
      .mutation(async ({ input, ctx }) => {
        const shareId = nanoid(12);
        const goodTotal = (input.goodItems || []).reduce((s, i) => s + i.total, 0);
        const betterTotal = (input.betterItems || []).reduce((s, i) => s + i.total, 0);
        const bestTotal = (input.bestItems || []).reduce((s, i) => s + i.total, 0);
        const estimate = await createEstimate({
          shareId,
          userId: ctx.user.id,
          customerName: input.customerName || null,
          customerAddress: input.customerAddress || null,
          customerPhone: input.customerPhone || null,
          customerEmail: input.customerEmail || null,
          existingBrand: null,
          existingModel: null,
          existingSerial: null,
          existingTonnage: null,
          existingRefrigerant: null,
          existingAge: null,
          systemType: "Repair",
          tonnage: null,
          installType: "repair",
          addOns: [],
          additionalLaborHours: 0,
          weekendInstall: "none",
          selectedOption: input.selectedTier || "good",
          goodOption: input.goodItems ? { items: input.goodItems, notes: input.diagnosis || "", total: goodTotal } : { items: input.items, notes: input.notes || "" },
          betterOption: input.betterItems ? { items: input.betterItems, notes: input.diagnosis || "", total: betterTotal } : null,
          bestOption: input.bestItems ? { items: input.bestItems, notes: input.diagnosis || "", total: bestTotal } : null,
          equipmentCost: 0,
          taxAmount: 0,
          laborCost: 0,
          surcharges: 0,
          additionalLabor: 0,
          totalCost: input.totalPrice,
          customerPrice: input.totalPrice,
          status: "draft",
        });
        return estimate;
      }),

    generatePdf: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const estimate = await getEstimateByShareId(input.shareId);
        if (!estimate) throw new Error("Repair estimate not found");
        assertOwnedRecord(estimate.userId, ctx.user);
        const { generateRepairPdfHtml } = await import("./repairPdfTemplate");
        const html = generateRepairPdfHtml(estimate);
        const key = `repair-estimates/${estimate.shareId}-${Date.now()}.html`;
        const { url } = await storagePut(key, html, "text/html");
        await updateEstimate(estimate.id, { pdfUrl: url });
        await createDocument({
          estimateId: estimate.shareId,
          estimateType: "repair",
          customerName: estimate.customerName || "Unnamed",
          pdfUrl: url,
        });
        return { url };
      }),
  }),

  // ============ Duct Cleaning Estimates ============
  ductCleaning: router({
    calculate: protectedProcedure
      .input(z.object({
        squareFootage: z.number(),
        numSystems: z.number().min(1).max(3),
        numStories: z.number().min(1),
        numBedrooms: z.number().min(1),
        postMoldRemediation: z.boolean(),
        pets: z.boolean(),
        recentRenovation: z.boolean(),
        smokerHousehold: z.boolean(),
        neverBeenCleaned: z.boolean(),
        onsiteInspection: z.boolean(),
        hasPhotos: z.boolean(),
      }))
      .query(({ input }) => {
        const property: DuctCleaningPropertyDetails = {
          squareFootage: input.squareFootage,
          numSystems: input.numSystems,
          numStories: input.numStories,
          numBedrooms: input.numBedrooms,
          postMoldRemediation: input.postMoldRemediation,
          pets: input.pets,
          recentRenovation: input.recentRenovation,
          smokerHousehold: input.smokerHousehold,
          neverBeenCleaned: input.neverBeenCleaned,
        };
        return calculateDuctCleaningPricing(property, input.onsiteInspection, input.hasPhotos);
      }),

    save: protectedProcedure
      .input(z.object({
        customerName: z.string().optional(),
        customerAddress: z.string().optional(),
        customerPhone: z.string().optional(),
        customerEmail: z.string().optional(),
        squareFootage: z.number(),
        numSystems: z.number(),
        numStories: z.number(),
        numBedrooms: z.number(),
        postMoldRemediation: z.boolean(),
        pets: z.boolean(),
        recentRenovation: z.boolean(),
        smokerHousehold: z.boolean(),
        neverBeenCleaned: z.boolean(),
        onsiteInspection: z.boolean(),
        hasPhotos: z.boolean(),
        goodTier: z.any(),
        betterTier: z.any(),
        bestTier: z.any(),
        selectedTier: z.string().optional(),
        customerPrice: z.number(),
        referralSource: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const shareId = nanoid(12);
        const estimate = await createDuctCleaningEstimate({
          shareId,
          customerName: input.customerName || null,
          customerAddress: input.customerAddress || null,
          customerPhone: input.customerPhone || null,
          customerEmail: input.customerEmail || null,
          squareFootage: input.squareFootage,
          numSystems: input.numSystems,
          numStories: input.numStories,
          numBedrooms: input.numBedrooms,
          postMoldRemediation: input.postMoldRemediation,
          pets: input.pets,
          recentRenovation: input.recentRenovation,
          smokerHousehold: input.smokerHousehold,
          neverBeenCleaned: input.neverBeenCleaned,
          onsiteInspection: input.onsiteInspection,
          hasPhotos: input.hasPhotos,
          goodTier: input.goodTier,
          betterTier: input.betterTier,
          bestTier: input.bestTier,
          selectedTier: input.selectedTier || null,
          customerPrice: input.customerPrice,
          referralSource: input.referralSource || null,
          status: "draft",
        });
        return estimate;
      }),

    get: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input }) => {
        return getDuctCleaningEstimateByShareId(input.shareId);
      }),

    list: protectedProcedure.query(async () => {
      return getAllDuctCleaningEstimates();
    }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteDuctCleaningEstimate(input.id);
        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        shareId: z.string(),
        data: z.object({
          customerName: z.string().optional(),
          customerAddress: z.string().optional(),
          customerPhone: z.string().optional(),
          customerEmail: z.string().optional(),
          squareFootage: z.number().optional(),
          numSystems: z.number().optional(),
          numStories: z.number().optional(),
          numBedrooms: z.number().optional(),
          postMoldRemediation: z.boolean().optional(),
          pets: z.boolean().optional(),
          recentRenovation: z.boolean().optional(),
          smokerHousehold: z.boolean().optional(),
          neverBeenCleaned: z.boolean().optional(),
          onsiteInspection: z.boolean().optional(),
          hasPhotos: z.boolean().optional(),
          selectedTier: z.string().optional(),
          customerPrice: z.number().optional(),
          referralSource: z.string().optional(),
        }),
      }))
      .mutation(async ({ input }) => {
        const estimate = await getDuctCleaningEstimateByShareId(input.shareId);
        if (!estimate) throw new Error("Duct cleaning estimate not found");
        return updateDuctCleaningEstimate(estimate.id, input.data);
      }),

    updateStatus: protectedProcedure
      .input(z.object({ id: z.number(), status: z.string() }))
      .mutation(async ({ input }) => {
        return updateDuctCleaningEstimate(input.id, { status: input.status });
      }),

    customerUpdateStatus: publicProcedure
      .input(z.object({
        shareId: z.string(),
        status: z.enum(["accepted", "declined"]),
        declineReason: z.string().optional(), // accepted but not yet stored (pending DB migration)
      }))
      .mutation(async ({ input }) => {
        const estimate = await getDuctCleaningEstimateByShareId(input.shareId);
        if (!estimate) throw new Error("Duct cleaning estimate not found");
        const updateData: Record<string, unknown> = { status: input.status };
        // declineReason column pending DB migration — skip for now
        // if (input.declineReason) updateData.declineReason = input.declineReason;
        await updateDuctCleaningEstimate(estimate.id, updateData);
        return { success: true, status: input.status };
      }),

    clone: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input }) => {
        const original = await getDuctCleaningEstimateByShareId(input.shareId);
        if (!original) throw new Error("Duct cleaning estimate not found");
        const newShareId = nanoid(12);
        const cloned = await createDuctCleaningEstimate({
          shareId: newShareId,
          customerName: original.customerName,
          customerAddress: original.customerAddress,
          customerPhone: original.customerPhone,
          customerEmail: original.customerEmail,
          squareFootage: original.squareFootage,
          numSystems: original.numSystems,
          numStories: original.numStories,
          numBedrooms: original.numBedrooms,
          postMoldRemediation: original.postMoldRemediation,
          pets: original.pets,
          recentRenovation: original.recentRenovation,
          smokerHousehold: original.smokerHousehold,
          neverBeenCleaned: original.neverBeenCleaned,
          onsiteInspection: original.onsiteInspection,
          hasPhotos: original.hasPhotos,
          goodTier: original.goodTier,
          betterTier: original.betterTier,
          bestTier: original.bestTier,
          selectedTier: original.selectedTier,
          customerPrice: original.customerPrice,
          referralSource: original.referralSource,
          status: "draft",
        });
        return cloned;
      }),

    generatePdf: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input }) => {
        const estimate = await getDuctCleaningEstimateByShareId(input.shareId);
        if (!estimate) throw new Error("Duct cleaning estimate not found");

        const { generateDuctCleaningPdfHtml } = await import("./ductCleaningPdfTemplate");
        const html = generateDuctCleaningPdfHtml(estimate);

        const key = `duct-cleaning-estimates/${estimate.shareId}-${Date.now()}.html`;
        const { url } = await storagePut(key, html, "text/html");
        await updateDuctCleaningEstimate(estimate.id, { pdfUrl: url });
        await createDocument({
          estimateId: estimate.shareId,
          estimateType: "duct_cleaning",
          customerName: estimate.customerName || undefined,
          pdfUrl: url,
          label: `Duct Cleaning — ${estimate.selectedTier ? estimate.selectedTier.charAt(0).toUpperCase() + estimate.selectedTier.slice(1) : "All Options"}`,
        });
        return { url };
      }),
  }),

  // ============ Documents ============
  documents: router({
    // List all documents (for the central Documents page)
    list: protectedProcedure.query(async () => {
      return getAllDocuments();
    }),

    // List documents for a specific estimate
    listByEstimate: protectedProcedure
      .input(z.object({ estimateId: z.string() }))
      .query(async ({ input }) => {
        return getDocumentsByEstimateId(input.estimateId);
      }),

    // Delete a document record
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteDocument(input.id);
        return { success: true };
      }),
   }),

  // ============ Housecall Pro Integration ============
  hcp: router({
    testConnection: protectedProcedure.query(async () => {
      return hcp.testConnection();
    }),

    searchCustomers: protectedProcedure
      .input(z.object({ query: z.string().min(1) }))
      .query(async ({ input }) => {
        const customers = await hcp.searchCustomers(input.query);
        return customers.map(c => ({
          id: c.id,
          firstName: c.first_name,
          lastName: c.last_name,
          name: `${c.first_name} ${c.last_name}`.trim(),
          email: c.email || "",
          phone: c.mobile_number || c.home_number || c.work_number || "",
          company: c.company || "",
          addresses: (c.addresses || []).map(a => ({
            id: a.id,
            street: a.street || "",
            streetLine2: a.street_line_2 || "",
            city: a.city || "",
            state: a.state || "",
            zip: a.zip || "",
            full: [a.street, a.street_line_2, a.city, a.state, a.zip].filter(Boolean).join(", "),
          })),
        }));
      }),

    createCustomer: protectedProcedure
      .input(z.object({
        firstName: z.string(),
        lastName: z.string(),
        email: z.string().optional(),
        phone: z.string().optional(),
        street: z.string().optional(),
        city: z.string().optional(),
        state: z.string().optional(),
        zip: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const result = await hcp.createCustomer({
          first_name: input.firstName,
          last_name: input.lastName,
          email: input.email,
          mobile_number: input.phone,
          addresses: input.street ? [{
            type: "service",
            street: input.street,
            city: input.city,
            state: input.state,
            zip: input.zip,
            country: "US",
          }] : undefined,
        });
        return {
          id: result.id,
          name: `${result.first_name} ${result.last_name}`.trim(),
        };
      }),

    getCustomerJobs: protectedProcedure
      .input(z.object({ customerId: z.string() }))
      .query(async ({ input }) => {
        const jobs = await hcp.getCustomerJobs(input.customerId);
        return jobs.map(j => ({
          id: j.id,
          description: j.description || "Untitled Job",
          status: j.work_status || "unknown",
          scheduledStart: j.schedule?.scheduled_start || null,
          totalAmount: j.total_amount,
          outstandingBalance: j.outstanding_balance,
          tags: j.tags || [],
        }));
      }),

    pushEstimate: protectedProcedure
      .input(z.object({
        hcpCustomerId: z.string(),
        hcpAddressId: z.string().optional(),
        estimateUrl: z.string().optional(), // Share link to include as $0 line item in each option
        options: z.array(z.object({
          name: z.string(),
          lineItems: z.array(z.object({
            name: z.string(),
            description: z.string().optional(),
            unitPrice: z.number(),  // dollars — converted to cents before sending
            quantity: z.number().default(1),
          })),
        })),
      }))
      .mutation(async ({ input }) => {
        const result = await hcp.createEstimateInHCP({
          customer_id: input.hcpCustomerId,
          address_id: input.hcpAddressId,
          estimateUrl: input.estimateUrl,
          options: input.options.map(opt => ({
            name: opt.name,
            line_items: opt.lineItems.map(li => ({
              name: li.name,
              description: li.description || "",
              unit_price: Math.round(li.unitPrice * 100), // HCP uses cents
              quantity: li.quantity,
              unit_cost: 0,
            })),
          })),
        });
        return {
          id: result.id,
          estimateNumber: result.estimate_number,
          status: result.work_status,
          optionCount: result.options?.length || 0,
        };
      }),
  }),

  // ============ Dashboard Analytics ============
  analytics: router({
    dashboard: protectedProcedure.query(async () => {
      const [allEstimates, allDuctCleaning, allInspections] = await Promise.all([
        getAllEstimates().catch(() => []),
        getAllDuctCleaningEstimates().catch(() => []),
        getAllInspectionReports().catch(() => []),
      ]);

      const now = new Date();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      startOfWeek.setHours(0, 0, 0, 0);
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfYear = new Date(now.getFullYear(), 0, 1);

      // Separate install vs repair estimates
      const installs = allEstimates.filter((e: any) => e.installType !== "repair" && e.systemType !== "Repair");
      const repairs = allEstimates.filter((e: any) => e.installType === "repair" || e.systemType === "Repair");

      // Helper: sum customerPrice for items matching a filter
      const sumPrice = (items: any[], filterFn?: (i: any) => boolean) => {
        const filtered = filterFn ? items.filter(filterFn) : items;
        return filtered.reduce((sum: number, i: any) => sum + (i.customerPrice || 0), 0);
      };

      // Helper: count items matching a filter
      const countByStatus = (items: any[], status: string) => items.filter((i: any) => i.status === status).length;

      // Helper: filter by date range
      const inRange = (items: any[], start: Date) => items.filter((i: any) => new Date(i.createdAt) >= start);

      // Conversion rates (accepted / (accepted + declined + sent))
      const calcConversion = (items: any[]) => {
        const accepted = countByStatus(items, "accepted");
        const total = accepted + countByStatus(items, "declined") + countByStatus(items, "sent");
        return total > 0 ? Math.round((accepted / total) * 100) : 0;
      };

      // Revenue by type (accepted only)
      const acceptedFilter = (i: any) => i.status === "accepted";

      // Weekly trend: last 8 weeks of estimate counts and revenue
      const weeklyTrend = [];
      for (let w = 7; w >= 0; w--) {
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay() - (w * 7));
        weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 7);

        const weekEstimates = allEstimates.filter((e: any) => {
          const d = new Date(e.createdAt);
          return d >= weekStart && d < weekEnd;
        });
        const weekDuct = allDuctCleaning.filter((e: any) => {
          const d = new Date(e.createdAt);
          return d >= weekStart && d < weekEnd;
        });

        const weekLabel = `${weekStart.getMonth() + 1}/${weekStart.getDate()}`;
        weeklyTrend.push({
          week: weekLabel,
          estimates: weekEstimates.length + weekDuct.length,
          revenue: sumPrice(weekEstimates, acceptedFilter) + sumPrice(weekDuct, acceptedFilter),
          won: countByStatus(weekEstimates, "accepted") + countByStatus(weekDuct, "accepted"),
        });
      }

      return {
        // Counts by type
        counts: {
          installs: installs.length,
          repairs: repairs.length,
          ductCleaning: allDuctCleaning.length,
          inspections: allInspections.length,
          total: installs.length + repairs.length + allDuctCleaning.length + allInspections.length,
        },
        // Conversion rates
        conversion: {
          overall: calcConversion([...allEstimates, ...allDuctCleaning]),
          installs: calcConversion(installs),
          repairs: calcConversion(repairs),
          ductCleaning: calcConversion(allDuctCleaning),
        },
        // Revenue by type (accepted estimates)
        revenue: {
          installs: sumPrice(installs, acceptedFilter),
          repairs: sumPrice(repairs, acceptedFilter),
          ductCleaning: sumPrice(allDuctCleaning, acceptedFilter),
          total: sumPrice(installs, acceptedFilter) + sumPrice(repairs, acceptedFilter) + sumPrice(allDuctCleaning, acceptedFilter),
        },
        // Totals by period
        periods: {
          week: {
            estimated: sumPrice(inRange(allEstimates, startOfWeek)) + sumPrice(inRange(allDuctCleaning, startOfWeek)),
            won: sumPrice(inRange(allEstimates, startOfWeek).filter(acceptedFilter)) + sumPrice(inRange(allDuctCleaning, startOfWeek).filter(acceptedFilter)),
            count: inRange(allEstimates, startOfWeek).length + inRange(allDuctCleaning, startOfWeek).length,
          },
          month: {
            estimated: sumPrice(inRange(allEstimates, startOfMonth)) + sumPrice(inRange(allDuctCleaning, startOfMonth)),
            won: sumPrice(inRange(allEstimates, startOfMonth).filter(acceptedFilter)) + sumPrice(inRange(allDuctCleaning, startOfMonth).filter(acceptedFilter)),
            count: inRange(allEstimates, startOfMonth).length + inRange(allDuctCleaning, startOfMonth).length,
          },
          ytd: {
            estimated: sumPrice(inRange(allEstimates, startOfYear)) + sumPrice(inRange(allDuctCleaning, startOfYear)),
            won: sumPrice(inRange(allEstimates, startOfYear).filter(acceptedFilter)) + sumPrice(inRange(allDuctCleaning, startOfYear).filter(acceptedFilter)),
            count: inRange(allEstimates, startOfYear).length + inRange(allDuctCleaning, startOfYear).length,
          },
        },
        // Weekly trend (last 8 weeks)
        weeklyTrend,
      };
    }),
  }),

  // ============ AI Chat Assistant ============
  blueprint: router({
    upload: protectedProcedure
      .input(z.object({
        pdfData: z.string(), // base64 encoded PDF
        filename: z.string(),
      }))
      .mutation(async ({ input, ctx }) => {
        const shareId = nanoid(12);
        const buffer = Buffer.from(input.pdfData, "base64");
        const pdfKey = `blueprints/${shareId}/${input.filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { url: pdfUrl } = await storagePut(pdfKey, buffer, "application/pdf");

        const analysis = await createBlueprintAnalysis({
          shareId,
          userId: ctx.user.id,
          filename: input.filename,
          pdfUrl,
          status: "uploading",
        });

        // Start the analysis pipeline asynchronously
        runBlueprintAnalysis(analysis.id, buffer, input.filename).catch((err) => {
          console.error("[Blueprint] Analysis pipeline failed:", err);
        });

        return { shareId, id: analysis.id };
      }),

    status: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input, ctx }) => {
        const analysis = await getBlueprintAnalysisByShareId(input.shareId);
        if (!analysis) throw new Error("Analysis not found");
        assertOwnedRecord(analysis.userId, ctx.user);
        return {
          id: analysis.id,
          shareId: analysis.shareId,
          filename: analysis.filename,
          pdfUrl: analysis.pdfUrl,
          status: analysis.status,
          totalPages: analysis.totalPages,
          totalTiles: analysis.totalTiles,
          processedTiles: analysis.processedTiles,
          report: analysis.report,
          errorMessage: analysis.errorMessage,
          createdAt: analysis.createdAt,
        };
      }),

    tiles: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input, ctx }) => {
        const analysis = await getBlueprintAnalysisByShareId(input.shareId);
        if (!analysis) throw new Error("Analysis not found");
        assertOwnedRecord(analysis.userId, ctx.user);
        const tiles = await getBlueprintTilesByAnalysisId(analysis.id);
        return tiles.map(t => ({
          id: t.id,
          pageNum: t.pageNum,
          tileRow: t.tileRow,
          tileCol: t.tileCol,
          imageUrl: t.imageUrl,
          analysisText: t.analysisText,
          status: t.status,
        }));
      }),

    list: protectedProcedure.query(async ({ ctx }) => {
      const analyses = ctx.user.role === "admin"
        ? await getAllBlueprintAnalyses()
        : await getBlueprintAnalysesByUserId(ctx.user.id);
      return analyses.map(a => ({
        id: a.id,
        shareId: a.shareId,
        filename: a.filename,
        status: a.status,
        totalPages: a.totalPages,
        totalTiles: a.totalTiles,
        processedTiles: a.processedTiles,
        createdAt: a.createdAt,
      }));
    }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const analysis = await getBlueprintAnalysisById(input.id);
        if (!analysis) throw new Error("Blueprint analysis not found");
        assertOwnedRecord(analysis.userId, ctx.user);
        await deleteBlueprintAnalysis(input.id);
        return { success: true };
      }),

    updateReport: protectedProcedure
      .input(z.object({
        shareId: z.string(),
        report: z.any(), // Updated HVAC report JSON
      }))
      .mutation(async ({ input, ctx }) => {
        const analysis = await getBlueprintAnalysisByShareId(input.shareId);
        if (!analysis) throw new Error("Blueprint analysis not found");
        assertOwnedRecord(analysis.userId, ctx.user);
        return updateBlueprintAnalysis(analysis.id, { report: input.report });
      }),
  }),

  chat: router({
    send: protectedProcedure
      .input(z.object({
        sessionId: z.string(),
        message: z.string().min(1),
        imageUrls: z.array(z.string()).optional(),
        history: z.array(z.object({
          role: z.string(),
          content: z.string(),
          imageUrls: z.array(z.string()).optional(),
        })).default([]),
      }))
      .mutation(async ({ input }) => {
        // Save user message (include image URLs in content for history)
        const savedContent = input.imageUrls && input.imageUrls.length > 0
          ? `${input.message}\n\n[Images: ${input.imageUrls.length} attached]`
          : input.message;
        await createChatMessage({
          sessionId: input.sessionId,
          role: "user",
          content: savedContent,
        }).catch(err => console.warn("[Chat] Failed to save user message:", err.message));

        // Run the AI agent
        const result = await runChatAgent({
          sessionId: input.sessionId,
          message: input.message,
          imageUrls: input.imageUrls,
          history: input.history,
        });

        // Save assistant reply
        await createChatMessage({
          sessionId: input.sessionId,
          role: "assistant",
          content: result.reply,
          toolCalls: result.toolsUsed && result.toolsUsed.length > 0 ? result.toolsUsed : undefined,
        }).catch(err => console.warn("[Chat] Failed to save assistant message:", err.message));

        return result;
      }),

    getHistory: protectedProcedure
      .input(z.object({ sessionId: z.string() }))
      .query(async ({ input }) => {
        try {
          const messages = await getChatMessagesBySession(input.sessionId);
          return messages.map(m => ({
            role: m.role,
            content: m.content,
            createdAt: m.createdAt,
          }));
        } catch {
          return [];
        }
      }),

    uploadImage: protectedProcedure
      .input(z.object({
        imageData: z.string(), // base64 data URI or raw base64
        mimeType: z.string().default("image/jpeg"),
      }))
      .mutation(async ({ input }) => {
        // Convert base64 to buffer and upload to S3
        let base64 = input.imageData;
        if (base64.startsWith("data:")) {
          base64 = base64.split(",")[1] || base64;
        }
        const buffer = Buffer.from(base64, "base64");
        const ext = input.mimeType.includes("png") ? "png" : input.mimeType.includes("webp") ? "webp" : "jpg";
        const key = `chat-images/${nanoid(12)}-${Date.now()}.${ext}`;
        const { url } = await storagePut(key, buffer, input.mimeType);
        return { url };
      }),

    uploadFile: protectedProcedure
      .input(z.object({
        fileData: z.string(), // base64 data URI or raw base64
        mimeType: z.string(),
        fileName: z.string(),
      }))
      .mutation(async ({ input }) => {
        let base64 = input.fileData;
        if (base64.startsWith("data:")) {
          base64 = base64.split(",")[1] || base64;
        }
        const buffer = Buffer.from(base64, "base64");
        const ext = input.fileName.split(".").pop() || "bin";
        const key = `chat-files/${nanoid(12)}-${Date.now()}.${ext}`;
        const { url } = await storagePut(key, buffer, input.mimeType);
        return { url, fileName: input.fileName };
      }),

    clearHistory: protectedProcedure
      .input(z.object({ sessionId: z.string() }))
      .mutation(async ({ input }) => {
        await deleteChatSession(input.sessionId).catch(() => {});
        return { success: true };
      }),
  }),

  // ============ Document Generator ============
  docDrafts: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role === "admin") {
        return getAllDocDrafts();
      }
      return getDocDraftsByUserId(ctx.user.id);
    }),

    get: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .query(async ({ input, ctx }) => {
        const draft = await getDocDraftByShareId(input.shareId);
        if (!draft) throw new Error("Document draft not found");
        assertOwnedRecord(draft.userId, ctx.user);
        return draft;
      }),

    create: protectedProcedure
      .input(z.object({
        docType: z.enum(["replacement", "duct_cleaning", "hail_damage", "new_construction"]),
        customerName: z.string().optional(),
        customerAddress: z.string().optional(),
        customerPhone: z.string().optional(),
        customerEmail: z.string().optional(),
        formData: z.any(),
        label: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const shareId = nanoid(12);
        await createDocDraft({
          shareId,
          userId: ctx.user.id,
          docType: input.docType,
          customerName: input.customerName || null,
          customerAddress: input.customerAddress || null,
          customerPhone: input.customerPhone || null,
          customerEmail: input.customerEmail || null,
          formData: input.formData,
          label: input.label || null,
          status: "draft",
        });
        return { shareId };
      }),

    update: protectedProcedure
      .input(z.object({
        shareId: z.string(),
        customerName: z.string().optional(),
        customerAddress: z.string().optional(),
        customerPhone: z.string().optional(),
        customerEmail: z.string().optional(),
        formData: z.any().optional(),
        label: z.string().optional(),
        status: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const draft = await getDocDraftByShareId(input.shareId);
        if (!draft) throw new Error("Document draft not found");
        assertOwnedRecord(draft.userId, ctx.user);
        const { shareId, ...updates } = input;
        const cleanUpdates: Record<string, any> = {};
        for (const [k, v] of Object.entries(updates)) {
          if (v !== undefined) cleanUpdates[k] = v;
        }
        await updateDocDraft(draft.id, cleanUpdates);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const draft = await getDocDraftByShareId(input.shareId);
        if (!draft) throw new Error("Document draft not found");
        assertOwnedRecord(draft.userId, ctx.user);
        await deleteDocDraft(draft.id);
        return { success: true };
      }),

    generatePdf: protectedProcedure
      .input(z.object({ shareId: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const draft = await getDocDraftByShareId(input.shareId);
        if (!draft) throw new Error("Document draft not found");
        assertOwnedRecord(draft.userId, ctx.user);
        const fd = draft.formData as any;
        const common = {
          customerName: draft.customerName,
          customerAddress: draft.customerAddress,
          customerPhone: draft.customerPhone,
          customerEmail: draft.customerEmail,
          formData: fd,
          createdAt: draft.createdAt,
        };
        let html: string;
        let labelPrefix: string;
        switch (draft.docType) {
          case "replacement":
            html = generateReplacementPdfHtml(common);
            labelPrefix = "Replacement Estimate";
            break;
          case "duct_cleaning":
            html = generateDuctCleaningEstimatePdfHtml(common);
            labelPrefix = "Duct Cleaning Estimate";
            break;
          case "hail_damage":
            html = generateHailDamagePdfHtml(common);
            labelPrefix = "Hail Damage Inspection";
            break;
          case "new_construction":
            html = generateNewConstructionPdfHtml(common);
            labelPrefix = "New Construction Bid";
            break;
          default:
            throw new Error("Unknown document type");
        }
        const fileKey = `doc-gen/${draft.shareId}-${Date.now()}.html`;
        const { url } = await storagePut(fileKey, html, "text/html");
        await updateDocDraft(draft.id, { pdfUrl: url, status: "generated" });
        // Also create a document record for the Documents page
        await createDocument({
          estimateId: draft.shareId,
          estimateType: draft.docType,
          customerName: draft.customerName || undefined,
          pdfUrl: url,
          label: `${labelPrefix} — ${draft.customerName || "Customer"}`,
        });
        return { url };
      }),
  }),
});
export type AppRouter = typeof appRouter;
