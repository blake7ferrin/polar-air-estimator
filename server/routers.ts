import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { nanoid } from "nanoid";
import { invokeLLM } from "./_core/llm";
import { storagePut } from "./storage";
import { createEstimate, getEstimateByShareId, getAllEstimates, updateEstimate } from "./db";
import { generateEstimatePdfHtml } from "./pdfTemplate";
import pricebookData from "../shared/pricebook.json";
import {
  calculatePricing,
  calculateMonthlyPayment,
  type PricebookItem,
  SYSTEM_TYPES,
} from "../shared/pricing";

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
        return { good, better, best };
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
        const result = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are an expert at reading HVAC work orders, invoices, service tickets, and customer documents. Extract customer contact information from the provided photo and return it as JSON:
- name: Customer's full name
- address: Full service address (street, city, state, zip)
- phone: Phone number
- email: Email address

If you cannot determine a field, use null. Return ONLY valid JSON, no markdown.`,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Please extract the customer information from this document photo.",
                },
                {
                  type: "image_url",
                  image_url: {
                    url: input.imageBase64,
                    detail: "high",
                  },
                },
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
        });

        const content = result.choices[0]?.message?.content;
        if (typeof content === "string") {
          try {
            return JSON.parse(content);
          } catch {
            return { name: null, address: null, phone: null, email: null };
          }
        }
        return { name: null, address: null, phone: null, email: null };
      }),
  }),

  // ============ Data Plate Analysis ============
  dataPlate: router({
    analyze: publicProcedure
      .input(z.object({
        imageBase64: z.string(),
      }))
      .mutation(async ({ input }) => {
        const result = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are an HVAC expert analyzing a data plate photo from an existing HVAC system. Extract the following information and return it as JSON:
- brand: The manufacturer/brand name
- modelNumber: The model number
- serialNumber: The serial number
- tonnage: The tonnage (calculate from BTU if needed: BTU/12000 = tons)
- refrigerantType: The refrigerant type (R-22, R-410A, R-454B, etc.)
- approximateAge: Estimated age based on serial number patterns or any date codes visible

If you cannot determine a field, use null. Return ONLY valid JSON, no markdown.`,
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Please analyze this HVAC data plate photo and extract the system information.",
                },
                {
                  type: "image_url",
                  image_url: {
                    url: input.imageBase64,
                    detail: "high",
                  },
                },
              ],
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "data_plate_info",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  brand: { type: ["string", "null"] },
                  modelNumber: { type: ["string", "null"] },
                  serialNumber: { type: ["string", "null"] },
                  tonnage: { type: ["string", "null"] },
                  refrigerantType: { type: ["string", "null"] },
                  approximateAge: { type: ["string", "null"] },
                },
                required: ["brand", "modelNumber", "serialNumber", "tonnage", "refrigerantType", "approximateAge"],
                additionalProperties: false,
              },
            },
          },
        });

        const content = result.choices[0]?.message?.content;
        if (typeof content === "string") {
          try {
            return JSON.parse(content);
          } catch {
            return { brand: null, modelNumber: null, serialNumber: null, tonnage: null, refrigerantType: null, approximateAge: null };
          }
        }
        return { brand: null, modelNumber: null, serialNumber: null, tonnage: null, refrigerantType: null, approximateAge: null };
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

        // Generate HTML using the professional template
        const html = generateEstimatePdfHtml(estimate as any);

        // Store HTML as a file
        const fileKey = `estimates/${estimate.shareId}-${Date.now()}.html`;
        const { url } = await storagePut(fileKey, html, "text/html");

        await updateEstimate(estimate.id, { pdfUrl: url, status: "sent" });

        return { url };
      }),
  }),
});

export type AppRouter = typeof appRouter;
