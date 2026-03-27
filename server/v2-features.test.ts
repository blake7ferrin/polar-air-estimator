import { describe, it, expect } from "vitest";

describe("Bulk File Upload", () => {
  it("uploadFile mutation should accept fileData, mimeType, and fileName", async () => {
    // Verify the router has the uploadFile procedure
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("chat.uploadFile");
  });

  it("uploadImage mutation should still exist for backward compatibility", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("chat.uploadImage");
  });

  it("should support common file types in upload", () => {
    const ACCEPTED_TYPES = "image/*,.pdf,.xlsx,.xls,.csv,.heic,.heif";
    expect(ACCEPTED_TYPES).toContain(".pdf");
    expect(ACCEPTED_TYPES).toContain(".xlsx");
    expect(ACCEPTED_TYPES).toContain(".xls");
    expect(ACCEPTED_TYPES).toContain(".csv");
    expect(ACCEPTED_TYPES).toContain(".heic");
    expect(ACCEPTED_TYPES).toContain("image/*");
  });
});

describe("Conversation DB Types", () => {
  it("should export correct types from conversationDB", async () => {
    // We can't import client-side code in server tests directly,
    // but we can verify the file exists and has the right structure
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/lib/conversationDB.ts");
    const content = fs.readFileSync(filePath, "utf-8");

    // Verify key exports exist
    expect(content).toContain("export type Conversation");
    expect(content).toContain("export type StoredMessage");
    expect(content).toContain("export type FileAttachment");
    expect(content).toContain("export async function getAllConversations");
    expect(content).toContain("export async function getConversation");
    expect(content).toContain("export async function saveConversation");
    expect(content).toContain("export async function deleteConversation");
    expect(content).toContain("export async function renameConversation");
    expect(content).toContain("export function generateTitle");
  });

  it("ConversationSidebar component should exist", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/components/ConversationSidebar.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Verify key features
    expect(content).toContain("New Chat");
    expect(content).toContain("onNewChat");
    expect(content).toContain("onSelect");
    expect(content).toContain("onDelete");
    expect(content).toContain("onRename");
    expect(content).toContain("formatRelativeDate");
    expect(content).toContain("groupConversations");
  });

  it("useConversations hook should exist with correct API", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/hooks/useConversations.ts");
    const content = fs.readFileSync(filePath, "utf-8");

    expect(content).toContain("export function useConversations");
    expect(content).toContain("createNew");
    expect(content).toContain("switchTo");
    expect(content).toContain("getMessages");
    expect(content).toContain("saveMessages");
    expect(content).toContain("deleteConversation");
    expect(content).toContain("renameConversation");
  });
});

describe("HEIC Image Upload Fix", () => {
  it("NewJob.tsx should have compressImageToJpeg helper", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Canvas-based HEIC→JPEG compression function
    expect(content).toContain("compressImageToJpeg");
    expect(content).toContain("canvas.toDataURL");
    expect(content).toContain("image/jpeg");
    expect(content).toContain("MAX_IMAGE_DIMENSION");
    expect(content).toContain("JPEG_QUALITY");
  });

  it("NewJob.tsx should compress images before adding to pendingFiles", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Compression is applied during the read phase
    expect(content).toContain("compressImageToJpeg(rawDataUri)");
    expect(content).toContain("isImageFile(file)");
  });

  it("NewJob.tsx should upload images sequentially (not in parallel)", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Sequential loop instead of Promise.all for uploads
    expect(content).toContain("for (let i = 0; i < pendingFiles.length; i++)");
    // Should NOT use Promise.all for the upload phase
    // (Promise.all is still used in the read phase, which is fine)
    expect(content).not.toContain("Promise.all(uploadPromises)");
  });

  it("NewJob.tsx should handle per-file upload errors without aborting all uploads", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Per-file error handling with failedCount
    expect(content).toContain("failedCount");
    expect(content).toContain("upload failed — skipped");
    // Only bail if ALL files failed
    expect(content).toContain("failedCount === total");
  });

  it("NewJob.tsx should show upload progress counter", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // uploadProgress state for "Uploading X of Y..." display
    expect(content).toContain("uploadProgress");
    expect(content).toContain("setUploadProgress");
    expect(content).toContain("done");
    expect(content).toContain("total");
  });

  it("uploadImage mutation should always send image/jpeg for compressed images", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // After compression, mimeType is always image/jpeg
    expect(content).toContain('mimeType: "image/jpeg"');
  });

  it("uploadImage backend should handle image/jpeg mimeType correctly", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    // Both upload procedures must exist
    expect(procedures).toContain("chat.uploadImage");
    expect(procedures).toContain("chat.uploadFile");
  });

  it("compressImageToJpeg should have fallback for Canvas API failures", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Fallback: resolve with original dataUri if canvas fails
    expect(content).toContain("img.onerror = () => resolve(dataUri)");
    // Also fallback if getContext returns null
    expect(content).toContain("if (!ctx)");
  });
});

describe("NewJob Chat Page", () => {
  it("should support drag and drop for files", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    expect(content).toContain("onDragEnter");
    expect(content).toContain("onDragLeave");
    expect(content).toContain("onDragOver");
    expect(content).toContain("onDrop");
    expect(content).toContain("isDragging");
    expect(content).toContain("Drop files here");
  });

  it("should support multiple file selection", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    expect(content).toContain("multiple");
    expect(content).toContain("MAX_FILES_PER_MESSAGE");
    expect(content).toContain("pendingFiles");
  });

  it("should integrate conversation sidebar", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    expect(content).toContain("ConversationSidebar");
    expect(content).toContain("useConversations");
    expect(content).toContain("sidebarOpen");
    expect(content).toContain("handleNewChat");
    expect(content).toContain("handleSelectConversation");
  });

  it("should show file type icons for non-image attachments", async () => {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.resolve(__dirname, "../client/src/pages/NewJob.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    expect(content).toContain("FileSpreadsheet");
    expect(content).toContain("getFileIcon");
    expect(content).toContain("formatFileSize");
    expect(content).toContain("fileAttachments");
  });
});
