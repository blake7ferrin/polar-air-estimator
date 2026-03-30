import { eq, desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { createPool } from "mysql2";
import { InsertUser, users, estimates, type InsertEstimate, inspectionReports, type InsertInspectionReport, ductCleaningEstimates, type InsertDuctCleaningEstimate, documents, type InsertDocument, docDrafts, type InsertDocDraft } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      const pool = createPool({
        uri: process.env.DATABASE_URL,
        connectTimeout: 8000,   // 8s connect timeout — fail fast when DB is down
        waitForConnections: true,
        connectionLimit: 5,
        queueLimit: 10,
      });
      _db = drizzle(pool);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ============ Estimate Helpers ============

export async function createEstimate(data: InsertEstimate) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(estimates).values(data);
  const result = await db.select().from(estimates).where(eq(estimates.shareId, data.shareId!)).limit(1);
  return result[0];
}

export async function getEstimateByShareId(shareId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(estimates).where(eq(estimates.shareId, shareId)).limit(1);
  return result[0] || null;
}

export async function getEstimateById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(estimates).where(eq(estimates.id, id)).limit(1);
  return result[0] || null;
}

export async function getEstimatesByUserId(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(estimates).where(eq(estimates.userId, userId)).orderBy(desc(estimates.createdAt));
}

export async function getAllEstimates() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(estimates).orderBy(desc(estimates.createdAt));
}

export async function updateEstimate(id: number, data: Partial<InsertEstimate>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(estimates).set(data).where(eq(estimates.id, id));
  const result = await db.select().from(estimates).where(eq(estimates.id, id)).limit(1);
  return result[0];
}

// ============ Inspection Report Helpers ============

export async function createInspectionReport(data: InsertInspectionReport) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(inspectionReports).values(data);
  const result = await db.select().from(inspectionReports).where(eq(inspectionReports.shareId, data.shareId!)).limit(1);
  return result[0];
}

export async function getInspectionReportByShareId(shareId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(inspectionReports).where(eq(inspectionReports.shareId, shareId)).limit(1);
  return result[0] || null;
}

export async function getAllInspectionReports() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(inspectionReports).orderBy(desc(inspectionReports.createdAt));
}

export async function deleteEstimate(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(estimates).where(eq(estimates.id, id));
}

export async function deleteInspectionReport(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(inspectionReports).where(eq(inspectionReports.id, id));
}

export async function updateInspectionReport(id: number, data: Partial<InsertInspectionReport>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(inspectionReports).set(data).where(eq(inspectionReports.id, id));
  const result = await db.select().from(inspectionReports).where(eq(inspectionReports.id, id)).limit(1);
  return result[0];
}

// ============ Duct Cleaning Estimate Helpers ============

export async function createDuctCleaningEstimate(data: InsertDuctCleaningEstimate) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(ductCleaningEstimates).values(data);
  const result = await db.select().from(ductCleaningEstimates).where(eq(ductCleaningEstimates.shareId, data.shareId!)).limit(1);
  return result[0];
}

export async function getDuctCleaningEstimateByShareId(shareId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(ductCleaningEstimates).where(eq(ductCleaningEstimates.shareId, shareId)).limit(1);
  return result[0] || null;
}

export async function getAllDuctCleaningEstimates() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(ductCleaningEstimates).orderBy(desc(ductCleaningEstimates.createdAt));
}

export async function updateDuctCleaningEstimate(id: number, data: Partial<InsertDuctCleaningEstimate>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(ductCleaningEstimates).set(data).where(eq(ductCleaningEstimates.id, id));
  const result = await db.select().from(ductCleaningEstimates).where(eq(ductCleaningEstimates.id, id)).limit(1);
  return result[0];
}

export async function deleteDuctCleaningEstimate(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(ductCleaningEstimates).where(eq(ductCleaningEstimates.id, id));
}

// ============ Document Helpers ============

export async function createDocument(data: InsertDocument) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(documents).values(data);
  const result = await db.select().from(documents)
    .where(eq(documents.estimateId, data.estimateId))
    .orderBy(desc(documents.createdAt))
    .limit(1);
  return result[0];
}

export async function getDocumentsByEstimateId(estimateId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(documents)
    .where(eq(documents.estimateId, estimateId))
    .orderBy(desc(documents.createdAt));
}

export async function getAllDocuments() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(documents).orderBy(desc(documents.createdAt));
}

export async function deleteDocument(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(documents).where(eq(documents.id, id));
}

// ============ Chat Message Helpers ============

import { chatMessages, type InsertChatMessage } from "../drizzle/schema";

export async function createChatMessage(data: InsertChatMessage) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(chatMessages).values(data);
}

export async function getChatMessagesBySession(sessionId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(chatMessages).where(eq(chatMessages.sessionId, sessionId)).orderBy(chatMessages.createdAt);
}

export async function deleteChatSession(sessionId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(chatMessages).where(eq(chatMessages.sessionId, sessionId));
}

// ============ Blueprint Analysis Helpers ============

import { blueprintAnalyses, blueprintTiles, type InsertBlueprintAnalysis, type InsertBlueprintTile } from "../drizzle/schema";

export async function createBlueprintAnalysis(data: InsertBlueprintAnalysis) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(blueprintAnalyses).values(data);
  const result = await db.select().from(blueprintAnalyses).where(eq(blueprintAnalyses.shareId, data.shareId!)).limit(1);
  return result[0];
}

export async function getBlueprintAnalysisByShareId(shareId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(blueprintAnalyses).where(eq(blueprintAnalyses.shareId, shareId)).limit(1);
  return result[0] || null;
}

export async function getAllBlueprintAnalyses() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(blueprintAnalyses).orderBy(desc(blueprintAnalyses.createdAt));
}

export async function getBlueprintAnalysesByUserId(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(blueprintAnalyses).where(eq(blueprintAnalyses.userId, userId)).orderBy(desc(blueprintAnalyses.createdAt));
}

export async function getBlueprintAnalysisById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(blueprintAnalyses).where(eq(blueprintAnalyses.id, id)).limit(1);
  return result[0] || null;
}

export async function updateBlueprintAnalysis(id: number, data: Partial<InsertBlueprintAnalysis>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(blueprintAnalyses).set(data).where(eq(blueprintAnalyses.id, id));
  const result = await db.select().from(blueprintAnalyses).where(eq(blueprintAnalyses.id, id)).limit(1);
  return result[0];
}

export async function deleteBlueprintAnalysis(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(blueprintTiles).where(eq(blueprintTiles.analysisId, id));
  await db.delete(blueprintAnalyses).where(eq(blueprintAnalyses.id, id));
}

export async function createBlueprintTile(data: InsertBlueprintTile) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(blueprintTiles).values(data);
}

export async function createBlueprintTiles(dataArray: InsertBlueprintTile[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (dataArray.length === 0) return;
  await db.insert(blueprintTiles).values(dataArray);
}

export async function getBlueprintTilesByAnalysisId(analysisId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(blueprintTiles).where(eq(blueprintTiles.analysisId, analysisId)).orderBy(blueprintTiles.pageNum, blueprintTiles.tileRow, blueprintTiles.tileCol);
}

export async function updateBlueprintTile(id: number, data: Partial<InsertBlueprintTile>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(blueprintTiles).set(data).where(eq(blueprintTiles.id, id));
}


// ============ Document Drafts ============
export async function createDocDraft(data: InsertDocDraft) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(docDrafts).values(data);
  return data;
}
export async function getDocDraftByShareId(shareId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.select().from(docDrafts).where(eq(docDrafts.shareId, shareId));
  return rows[0] || null;
}
export async function getAllDocDrafts() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(docDrafts).orderBy(desc(docDrafts.updatedAt));
}
export async function getDocDraftsByUserId(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(docDrafts).where(eq(docDrafts.userId, userId)).orderBy(desc(docDrafts.updatedAt));
}
export async function updateDocDraft(id: number, data: Partial<InsertDocDraft>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(docDrafts).set(data).where(eq(docDrafts.id, id));
}
export async function deleteDocDraft(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(docDrafts).where(eq(docDrafts.id, id));
}
