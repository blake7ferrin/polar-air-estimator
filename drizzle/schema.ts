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
  userId: int("userId").notNull(),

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

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Estimate = typeof estimates.$inferSelect;
export type InsertEstimate = typeof estimates.$inferInsert;
