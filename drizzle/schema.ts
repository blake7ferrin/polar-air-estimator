import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, json, decimal, boolean } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const estimates = mysqlTable("estimates", {
  id: int("id").autoincrement().primaryKey(),
  shareId: varchar("shareId", { length: 32 }).notNull().unique(),
  userId: int("userId"),

  // Customer info
  customerName: varchar("customerName", { length: 255 }),
  customerAddress: text("customerAddress"),
  customerPhone: varchar("customerPhone", { length: 32 }),
  customerEmail: varchar("customerEmail", { length: 320 }),

  // Existing system info (from data plate)
  existingBrand: varchar("existingBrand", { length: 128 }),
  existingModel: varchar("existingModel", { length: 128 }),
  existingSerial: varchar("existingSerial", { length: 128 }),
  existingTonnage: varchar("existingTonnage", { length: 32 }),
  existingRefrigerant: varchar("existingRefrigerant", { length: 32 }),
  existingAge: varchar("existingAge", { length: 64 }),
  dataPlateImageUrl: text("dataPlateImageUrl"),

  // Selected equipment (Good/Better/Best JSON)
  selectedOption: varchar("selectedOption", { length: 16 }), // 'good', 'better', 'best'
  goodOption: json("goodOption"),
  betterOption: json("betterOption"),
  bestOption: json("bestOption"),

  // Installation details
  systemType: varchar("systemType", { length: 64 }),
  tonnage: varchar("tonnage", { length: 16 }),
  installType: varchar("installType", { length: 64 }),
  addOns: json("addOns"),
  additionalLaborHours: int("additionalLaborHours").default(0),
  weekendInstall: varchar("weekendInstall", { length: 16 }),

  // Pricing breakdown (stored for the selected option)
  equipmentCost: int("equipmentCost").default(0),
  taxAmount: int("taxAmount").default(0),
  laborCost: int("laborCost").default(0),
  surcharges: int("surcharges").default(0),
  additionalLabor: int("additionalLabor").default(0),
  totalCost: int("totalCost").default(0),
  customerPrice: int("customerPrice").default(0),

  // Status
  status: varchar("status", { length: 32 }).default("draft"),
  pdfUrl: text("pdfUrl"),
  // declineReason: varchar("declineReason", { length: 255 }), // pending DB migration

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Estimate = typeof estimates.$inferSelect;
export type InsertEstimate = typeof estimates.$inferInsert;

// ============ Inspection Reports ============
export const inspectionReports = mysqlTable("inspectionReports", {
  id: int("id").autoincrement().primaryKey(),
  shareId: varchar("shareId", { length: 32 }).notNull().unique(),

  // Customer info
  customerName: varchar("customerName", { length: 255 }),
  customerAddress: text("customerAddress"),
  customerPhone: varchar("customerPhone", { length: 32 }),
  customerEmail: varchar("customerEmail", { length: 320 }),
  propertyType: varchar("propertyType", { length: 64 }),

  // System info
  systemBrand: varchar("systemBrand", { length: 128 }),
  systemModel: varchar("systemModel", { length: 128 }),
  systemSerial: varchar("systemSerial", { length: 128 }),
  systemAge: varchar("systemAge", { length: 64 }),
  systemTonnage: varchar("systemTonnage", { length: 32 }),
  refrigerantType: varchar("refrigerantType", { length: 32 }),
  systemType: varchar("systemType", { length: 64 }),
  systemLocation: varchar("systemLocation", { length: 128 }),

  // Condition ratings (1-5 scale stored as JSON)
  conditionRatings: json("conditionRatings"),
  // { compressor, condenserCoil, evaporatorCoil, blowerMotor, electrical, ductwork, thermostat, refrigerantLines, drainLine, airFilter }

  // Overall assessment
  overallRating: varchar("overallRating", { length: 32 }),
  overallNotes: text("overallNotes"),

  // AI analysis
  aiAnalysis: text("aiAnalysis"),
  aiRecommendations: text("aiRecommendations"),

  // Photos (stored as JSON array of S3 URLs)
  photoUrls: json("photoUrls"),

  // Status
  status: varchar("status", { length: 32 }).default("draft"),
  pdfUrl: text("pdfUrl"),

  // Link to estimate if generated
  linkedEstimateId: int("linkedEstimateId"),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type InspectionReport = typeof inspectionReports.$inferSelect;
export type InsertInspectionReport = typeof inspectionReports.$inferInsert;

// ============ Duct Cleaning Estimates ============
export const ductCleaningEstimates = mysqlTable("ductCleaningEstimates", {
  id: int("id").autoincrement().primaryKey(),
  shareId: varchar("shareId", { length: 32 }).notNull().unique(),

  // Customer info
  customerName: varchar("customerName", { length: 255 }),
  customerAddress: text("customerAddress"),
  customerPhone: varchar("customerPhone", { length: 32 }),
  customerEmail: varchar("customerEmail", { length: 320 }),

  // Property details
  squareFootage: int("squareFootage").default(0),
  numSystems: int("numSystems").default(1),
  numStories: int("numStories").default(1),
  numBedrooms: int("numBedrooms").default(3),
  postMoldRemediation: boolean("postMoldRemediation").default(false),
  pets: boolean("pets").default(false),
  recentRenovation: boolean("recentRenovation").default(false),
  smokerHousehold: boolean("smokerHousehold").default(false),
  neverBeenCleaned: boolean("neverBeenCleaned").default(false),

  // Inspection status
  onsiteInspection: boolean("onsiteInspection").default(false),
  hasPhotos: boolean("hasPhotos").default(false),

  // Pricing (Good/Better/Best stored as JSON)
  goodTier: json("goodTier"),
  betterTier: json("betterTier"),
  bestTier: json("bestTier"),
  selectedTier: varchar("selectedTier", { length: 16 }),
  customerPrice: int("customerPrice").default(0),

  // Referral source
  referralSource: varchar("referralSource", { length: 255 }),

  // Status
  status: varchar("status", { length: 32 }).default("draft"),
  pdfUrl: text("pdfUrl"),
  // declineReason: varchar("declineReason", { length: 255 }), // pending DB migration

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DuctCleaningEstimate = typeof ductCleaningEstimates.$inferSelect;
export type InsertDuctCleaningEstimate = typeof ductCleaningEstimates.$inferInsert;

// ============ Generated Documents (PDF tracking) ============
export const documents = mysqlTable("documents", {
  id: int("id").autoincrement().primaryKey(),

  // Which estimate this document belongs to
  estimateId: varchar("estimateId", { length: 32 }).notNull(), // shareId of the estimate
  estimateType: mysqlEnum("estimateType", ["install", "repair", "duct_cleaning", "inspection", "replacement", "hail_damage", "new_construction"]).notNull(),

  // Customer name for display (denormalized for quick listing)
  customerName: varchar("customerName", { length: 255 }),

  // The PDF URL (S3/CDN)
  pdfUrl: text("pdfUrl").notNull(),

  // Human-readable label (e.g. "Good Option", "Better Option", "Full Report")
  label: varchar("label", { length: 128 }),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Document = typeof documents.$inferSelect;
export type InsertDocument = typeof documents.$inferInsert;

// ============ Document Drafts (Document Generator) ============
export const docDrafts = mysqlTable("doc_drafts", {
  id: int("id").autoincrement().primaryKey(),
  shareId: varchar("shareId", { length: 32 }).notNull().unique(),
  userId: int("userId"),

  // Document type
  docType: mysqlEnum("docType", ["replacement", "duct_cleaning", "hail_damage", "new_construction"]).notNull(),

  // Customer info (common to all types)
  customerName: varchar("customerName", { length: 255 }),
  customerAddress: text("customerAddress"),
  customerPhone: varchar("customerPhone", { length: 32 }),
  customerEmail: varchar("customerEmail", { length: 320 }),

  // Document-specific data stored as JSON
  formData: json("formData"),

  // Status & output
  status: varchar("status", { length: 32 }).default("draft"),
  pdfUrl: text("pdfUrl"),
  label: varchar("label", { length: 255 }),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DocDraft = typeof docDrafts.$inferSelect;
export type InsertDocDraft = typeof docDrafts.$inferInsert;

// ============ Chat Messages (AI Assistant) ============
export const chatMessages = mysqlTable("chat_messages", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("sessionId", { length: 32 }).notNull(),
  role: varchar("role", { length: 16 }).notNull(), // 'user', 'assistant', 'system', 'tool'
  content: text("content").notNull(),
  toolCalls: json("toolCalls"),
  toolResults: json("toolResults"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = typeof chatMessages.$inferInsert;

// ============ Blueprint Analyses ============
export const blueprintAnalyses = mysqlTable("blueprint_analyses", {
  id: int("id").autoincrement().primaryKey(),
  shareId: varchar("shareId", { length: 32 }).notNull().unique(),
  userId: int("userId"),
  filename: varchar("filename", { length: 512 }).notNull(),
  pdfUrl: text("pdfUrl").notNull(),
  status: varchar("status", { length: 32 }).default("uploading"),
  totalPages: int("totalPages").default(0),
  totalTiles: int("totalTiles").default(0),
  processedTiles: int("processedTiles").default(0),
  report: json("report"),
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type BlueprintAnalysis = typeof blueprintAnalyses.$inferSelect;
export type InsertBlueprintAnalysis = typeof blueprintAnalyses.$inferInsert;

// ============ Blueprint Tiles ============
export const blueprintTiles = mysqlTable("blueprint_tiles", {
  id: int("id").autoincrement().primaryKey(),
  analysisId: int("analysisId").notNull(),
  pageNum: int("pageNum").notNull(),
  tileRow: int("tileRow").notNull(),
  tileCol: int("tileCol").notNull(),
  imageUrl: text("imageUrl").notNull(),
  analysisText: text("analysisText"),
  status: varchar("status", { length: 32 }).default("pending"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type BlueprintTile = typeof blueprintTiles.$inferSelect;
export type InsertBlueprintTile = typeof blueprintTiles.$inferInsert;
