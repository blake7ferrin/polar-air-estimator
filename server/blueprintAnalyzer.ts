/**
 * Blueprint/Plan Analyzer
 * 
 * Handles: PDF upload → page rendering → auto-tiling → AI vision analysis → report assembly
 * 
 * The key insight: AI vision models can't read dense blueprint PDFs at full-page resolution.
 * By slicing each page into a grid of high-res tiles, each tile becomes readable.
 */

import sharp from "sharp";
import { invokeLLM, type Message } from "./_core/llm";
import { storagePut } from "./storage";
import { nanoid } from "nanoid";
import { execFile } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import {
  createBlueprintAnalysis,
  updateBlueprintAnalysis,
  createBlueprintTiles,
  getBlueprintTilesByAnalysisId,
  updateBlueprintTile,
} from "./db";

const execFileAsync = promisify(execFile);

// Use absolute paths so the server process finds these regardless of its PATH
const PDFTOCAIRO_BIN = "/usr/bin/pdftocairo";
const PDFTOPPM_BIN = "/usr/bin/pdftoppm";
const PDFINFO_BIN = "/usr/bin/pdfinfo";

// ============ Types ============

export type TileInfo = {
  pageNum: number;
  row: number;
  col: number;
  buffer: Buffer;
};

export type TileAnalysis = {
  tileId: number;
  pageNum: number;
  row: number;
  col: number;
  analysis: string;
};

export type BlueprintReport = {
  summary: string;
  equipment: Array<{
    type: string;
    brand?: string;
    model?: string;
    tonnage?: string;
    seer?: string;
    refrigerant?: string;
    location?: string;
    notes?: string;
  }>;
  ductwork: {
    summary: string;
    details: string[];
  };
  electrical: {
    summary: string;
    details: string[];
  };
  registers: {
    supply: string;
    return: string;
    details: string[];
  };
  thermostats: string[];
  buildingInfo: {
    squareFootage?: string;
    stories?: string;
    roomCount?: string;
    details: string[];
  };
  flaggedItems: string[];
  rawTileCount: number;
  pagesAnalyzed: number;
};

// ============ Constants ============

const TILE_SIZE = 768; // px per tile — good balance of detail vs token cost
const TARGET_DPI = 200; // render PDF pages at this DPI
const MAX_CONCURRENT_TILES = 4; // parallel vision API calls

const TILE_SYSTEM_PROMPT = `You are an expert HVAC mechanical engineer analyzing a section (tile) of a blueprint/mechanical plan. This is a cropped section of a larger page, so you may see partial information.

Carefully examine this image section and extract ANY of the following HVAC-related information you can find:

1. **Equipment Schedules**: Model numbers, tonnage, SEER/EER ratings, refrigerant type (R-410A, R-22, R-32, etc.), BTU capacity, CFM ratings
2. **Duct Layouts**: Duct sizes (diameter or dimensions), duct material (flex, sheet metal, fiberglass), duct runs, transitions, plenums
3. **System Locations**: Where equipment is located (rooftop, closet, attic, garage, mechanical room, crawl space)
4. **Electrical Requirements**: Voltage, amperage, breaker size, disconnect info, wire gauge
5. **Thermostat Locations**: Where thermostats are placed, type (programmable, smart, etc.)
6. **Registers**: Supply and return register counts, sizes, locations, types (ceiling, floor, wall)
7. **Notes & Callouts**: Any written specifications, notes, or callouts related to HVAC
8. **Building Info**: Square footage, room names/layouts, number of stories, ceiling heights

If this tile section contains NO HVAC-related information (e.g., it's a blank area, title block, or unrelated architectural detail), respond with: "NO_HVAC_DATA"

Be specific and include exact values when visible. If text is partially visible or unclear, note that.
Format your response as structured text with clear sections.`;

const ASSEMBLY_SYSTEM_PROMPT = `You are an expert HVAC mechanical engineer. You've been given individual analyses from tiled sections of a blueprint/plan set. Your job is to assemble these into a comprehensive, structured HVAC summary report.

Combine and deduplicate information across tiles. Resolve any conflicts by noting them. Organize the findings into a clear report.

Return a JSON object with this exact structure:
{
  "summary": "Brief 2-3 sentence overview of what was found in the plans",
  "equipment": [
    {
      "type": "e.g., Split System, Package Unit, Heat Pump, Furnace, Air Handler",
      "brand": "if found",
      "model": "if found",
      "tonnage": "if found",
      "seer": "if found",
      "refrigerant": "if found",
      "location": "if found",
      "notes": "any additional details"
    }
  ],
  "ductwork": {
    "summary": "Overall duct layout description",
    "details": ["specific findings as array of strings"]
  },
  "electrical": {
    "summary": "Overall electrical requirements",
    "details": ["specific findings"]
  },
  "registers": {
    "supply": "count and sizes if found",
    "return": "count and sizes if found",
    "details": ["specific register details"]
  },
  "thermostats": ["location and type details"],
  "buildingInfo": {
    "squareFootage": "if found",
    "stories": "if found",
    "roomCount": "if found",
    "details": ["other building details"]
  },
  "flaggedItems": ["anything unclear, conflicting, or needing verification"]
}

If very little HVAC data was found, still return the structure but note that in the summary and flaggedItems.`;

// ============ PDF to Images ============

/**
 * Get the page count of a PDF using pdfinfo (fast, no rendering needed).
 */
async function getPdfPageCount(pdfPath: string): Promise<number> {
  try {
    const { stdout } = await execFileAsync(PDFINFO_BIN, [pdfPath]);
    const match = stdout.match(/Pages:\s+(\d+)/);
    return match ? parseInt(match[1], 10) : 1;
  } catch {
    return 1;
  }
}

/**
 * Normalize an image buffer to RGB PNG using sharp.
 * Handles CMYK, grayscale, JPEG2000, and other unusual formats.
 */
async function normalizeToRgbPng(inputPath: string): Promise<Buffer> {
  try {
    return await sharp(inputPath)
      .toColorspace("srgb")
      .png({ compressionLevel: 6 })
      .toBuffer();
  } catch (err: any) {
    // If sharp can't read it directly, try reading raw and converting
    console.warn(`[BlueprintAnalyzer] sharp normalize failed for ${inputPath}: ${err.message}`);
    // Fallback: try with ensureAlpha removed
    return await sharp(inputPath)
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .toColorspace("srgb")
      .png({ compressionLevel: 6 })
      .toBuffer();
  }
}

/**
 * Convert a PDF buffer to an array of page images using pdftocairo (poppler).
 * pdftocairo handles CMYK, JPEG2000, embedded images, and all construction PDF types.
 * Falls back to pdftoppm if pdftocairo fails.
 */
export async function pdfToImages(pdfBuffer: Buffer): Promise<{ pageImages: Buffer[]; pageCount: number }> {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "blueprint-"));
  const pdfPath = path.join(tmpDir, "input.pdf");
  const outputPrefix = path.join(tmpDir, "page");

  try {
    // Write PDF to temp file
    await fs.promises.writeFile(pdfPath, pdfBuffer);

    // Get page count first
    const pageCount = await getPdfPageCount(pdfPath);

    // Try pdftocairo first (better color space handling, Cairo rendering)
    let renderSuccess = false;
    try {
      await execFileAsync(PDFTOCAIRO_BIN, [
        "-png",
        "-r", String(TARGET_DPI),
        "-antialias", "best",
        pdfPath,
        outputPrefix,
      ], { maxBuffer: 512 * 1024 * 1024 }); // 512MB buffer for large blueprints
      renderSuccess = true;
    } catch (cairoErr: any) {
      console.warn(`[BlueprintAnalyzer] pdftocairo failed: ${cairoErr.message}, trying pdftoppm...`);
    }

    // Fallback to pdftoppm if pdftocairo failed
    if (!renderSuccess) {
      try {
        await execFileAsync(PDFTOPPM_BIN, [
          "-png",
          "-r", String(TARGET_DPI),
          pdfPath,
          outputPrefix,
        ], { maxBuffer: 512 * 1024 * 1024 });
        renderSuccess = true;
      } catch (ppmErr: any) {
        throw new Error(`Both pdftocairo and pdftoppm failed to render PDF: ${ppmErr.message}`);
      }
    }

    // Collect output PNG files (pdftocairo names them page-01.png, page-02.png, etc.)
    const allFiles = await fs.promises.readdir(tmpDir);
    const pngFiles = allFiles
      .filter(f => f.startsWith("page") && f.endsWith(".png"))
      .sort(); // alphabetical sort gives correct page order

    if (pngFiles.length === 0) {
      throw new Error("No PNG files generated from PDF — the PDF may be encrypted or corrupted");
    }

    // Normalize each page image to RGB PNG (handles CMYK, grayscale, etc.)
    const pageImages: Buffer[] = [];
    for (const pngFile of pngFiles) {
      const pngPath = path.join(tmpDir, pngFile);
      try {
        const normalized = await normalizeToRgbPng(pngPath);
        pageImages.push(normalized);
      } catch (normErr: any) {
        console.warn(`[BlueprintAnalyzer] Failed to normalize page ${pngFile}: ${normErr.message} — skipping page`);
        // Continue with remaining pages rather than failing the whole job
      }
    }

    if (pageImages.length === 0) {
      throw new Error("All pages failed to normalize — check PDF format");
    }

    return { pageImages, pageCount: pageImages.length };
  } finally {
    // Always clean up temp files
    try {
      const files = await fs.promises.readdir(tmpDir);
      await Promise.all(files.map(f => fs.promises.unlink(path.join(tmpDir, f)).catch(() => {})));
      await fs.promises.rmdir(tmpDir);
    } catch {
      // Ignore cleanup errors
    }
  }
}

// ============ Auto-Tiling ============

/**
 * Slice a page image into a grid of tiles.
 * Each tile is TILE_SIZE x TILE_SIZE pixels (or smaller at edges).
 */
export async function tilePageImage(
  pageImage: Buffer,
  pageNum: number
): Promise<TileInfo[]> {
  const metadata = await sharp(pageImage).metadata();
  const width = metadata.width || 0;
  const height = metadata.height || 0;

  if (width === 0 || height === 0) {
    throw new Error(`Invalid page image dimensions: ${width}x${height}`);
  }

  const cols = Math.ceil(width / TILE_SIZE);
  const rows = Math.ceil(height / TILE_SIZE);
  const tiles: TileInfo[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const left = col * TILE_SIZE;
      const top = row * TILE_SIZE;
      const tileWidth = Math.min(TILE_SIZE, width - left);
      const tileHeight = Math.min(TILE_SIZE, height - top);

      if (tileWidth < 50 || tileHeight < 50) continue; // skip tiny edge slivers

      const tileBuffer = await sharp(pageImage)
        .extract({ left, top, width: tileWidth, height: tileHeight })
        .png()
        .toBuffer();

      tiles.push({
        pageNum,
        row,
        col,
        buffer: tileBuffer,
      });
    }
  }

  return tiles;
}

/**
 * Calculate the tile grid dimensions for a page image without actually tiling.
 */
export async function getTileGridInfo(pageImage: Buffer): Promise<{ rows: number; cols: number; totalTiles: number }> {
  const metadata = await sharp(pageImage).metadata();
  const width = metadata.width || 0;
  const height = metadata.height || 0;
  const cols = Math.ceil(width / TILE_SIZE);
  const rows = Math.ceil(height / TILE_SIZE);
  // Account for tiny edge slivers that get skipped
  let totalTiles = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tileWidth = Math.min(TILE_SIZE, width - c * TILE_SIZE);
      const tileHeight = Math.min(TILE_SIZE, height - r * TILE_SIZE);
      if (tileWidth >= 50 && tileHeight >= 50) totalTiles++;
    }
  }
  return { rows, cols, totalTiles };
}

// ============ AI Vision Analysis ============

/**
 * Analyze a single tile using GPT-4o vision.
 */
export async function analyzeTile(tileImageUrl: string): Promise<string> {
  const messages: Message[] = [
    {
      role: "system",
      content: TILE_SYSTEM_PROMPT,
    },
    {
      role: "user",
      content: [
        {
          type: "text",
          text: "Analyze this section of an HVAC blueprint/mechanical plan. Extract all HVAC-related information you can find.",
        },
        {
          type: "image_url",
          image_url: {
            url: tileImageUrl,
            detail: "high",
          },
        },
      ],
    },
  ];

  const result = await invokeLLM({ messages, maxTokens: 2000 });
  const content = result.choices[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map(c => (c.type === "text" ? c.text : "")).join("\n");
  }
  return "NO_HVAC_DATA";
}

/**
 * Process tiles in parallel batches.
 */
export async function analyzeTilesParallel(
  tiles: Array<{ id: number; imageUrl: string; pageNum: number; row: number; col: number }>,
  onTileComplete: (tileId: number, analysis: string) => Promise<void>
): Promise<TileAnalysis[]> {
  const results: TileAnalysis[] = [];

  // Process in batches of MAX_CONCURRENT_TILES
  for (let i = 0; i < tiles.length; i += MAX_CONCURRENT_TILES) {
    const batch = tiles.slice(i, i + MAX_CONCURRENT_TILES);
    const batchResults = await Promise.allSettled(
      batch.map(async (tile) => {
        try {
          const analysis = await analyzeTile(tile.imageUrl);
          await onTileComplete(tile.id, analysis);
          return {
            tileId: tile.id,
            pageNum: tile.pageNum,
            row: tile.row,
            col: tile.col,
            analysis,
          };
        } catch (error: any) {
          const errMsg = `Error analyzing tile: ${error.message}`;
          await onTileComplete(tile.id, errMsg);
          return {
            tileId: tile.id,
            pageNum: tile.pageNum,
            row: tile.row,
            col: tile.col,
            analysis: errMsg,
          };
        }
      })
    );

    for (const result of batchResults) {
      if (result.status === "fulfilled") {
        results.push(result.value);
      }
    }
  }

  return results;
}

// ============ Report Assembly ============

/**
 * Combine all tile analyses into a structured HVAC report.
 */
export async function assembleReport(
  tileAnalyses: TileAnalysis[],
  filename: string,
  pageCount: number
): Promise<BlueprintReport> {
  // Filter out tiles with no HVAC data
  const relevantTiles = tileAnalyses.filter(
    (t) => !t.analysis.includes("NO_HVAC_DATA") && !t.analysis.startsWith("Error")
  );

  if (relevantTiles.length === 0) {
    return {
      summary: `Analyzed ${tileAnalyses.length} tile sections across ${pageCount} pages of "${filename}". No HVAC-specific information was found. This may not be a mechanical/HVAC plan, or the plans may require higher resolution scanning.`,
      equipment: [],
      ductwork: { summary: "No ductwork information found", details: [] },
      electrical: { summary: "No electrical information found", details: [] },
      registers: { supply: "Not found", return: "Not found", details: [] },
      thermostats: [],
      buildingInfo: { details: [] },
      flaggedItems: ["No HVAC data found in any tile — verify this is a mechanical plan set"],
      rawTileCount: tileAnalyses.length,
      pagesAnalyzed: pageCount,
    };
  }

  // Build the combined analysis text organized by page
  const byPage = new Map<number, TileAnalysis[]>();
  for (const tile of relevantTiles) {
    if (!byPage.has(tile.pageNum)) byPage.set(tile.pageNum, []);
    byPage.get(tile.pageNum)!.push(tile);
  }

  let combinedText = `Blueprint: "${filename}" — ${pageCount} pages, ${tileAnalyses.length} tiles analyzed, ${relevantTiles.length} contained HVAC data.\n\n`;

  for (const [pageNum, tiles] of Array.from(byPage.entries()).sort((a, b) => a[0] - b[0])) {
    combinedText += `=== PAGE ${pageNum + 1} ===\n`;
    for (const tile of tiles.sort((a, b) => a.row * 100 + a.col - (b.row * 100 + b.col))) {
      combinedText += `--- Tile (row ${tile.row}, col ${tile.col}) ---\n${tile.analysis}\n\n`;
    }
  }

  // Truncate if too long (keep under ~30k chars for the LLM)
  if (combinedText.length > 30000) {
    combinedText = combinedText.slice(0, 30000) + "\n\n[...truncated due to length]";
  }

  const messages: Message[] = [
    { role: "system", content: ASSEMBLY_SYSTEM_PROMPT },
    {
      role: "user",
      content: `Here are the individual tile analyses from the blueprint "${filename}". Please assemble them into a comprehensive HVAC summary report.\n\n${combinedText}`,
    },
  ];

  const result = await invokeLLM({
    messages,
    maxTokens: 4000,
    response_format: { type: "json_object" },
  });

  const content = result.choices[0]?.message?.content;
  const contentStr = typeof content === "string" ? content : Array.isArray(content) ? content.map(c => c.type === "text" ? c.text : "").join("") : "{}";

  try {
    const parsed = JSON.parse(contentStr);
    return {
      ...parsed,
      rawTileCount: tileAnalyses.length,
      pagesAnalyzed: pageCount,
    };
  } catch {
    return {
      summary: contentStr,
      equipment: [],
      ductwork: { summary: "Parse error", details: [] },
      electrical: { summary: "Parse error", details: [] },
      registers: { supply: "Unknown", return: "Unknown", details: [] },
      thermostats: [],
      buildingInfo: { details: [] },
      flaggedItems: ["Failed to parse structured report — raw analysis available in tile details"],
      rawTileCount: tileAnalyses.length,
      pagesAnalyzed: pageCount,
    };
  }
}

// ============ Main Pipeline ============

/**
 * Full pipeline: PDF → images → tiles → upload → analyze → assemble report.
 * This runs asynchronously and updates the DB as it progresses.
 */
export async function runBlueprintAnalysis(analysisId: number, pdfBuffer: Buffer, filename: string): Promise<void> {
  try {
    // Step 1: Convert PDF to page images
    await updateBlueprintAnalysis(analysisId, { status: "converting" });
    const { pageImages, pageCount } = await pdfToImages(pdfBuffer);
    await updateBlueprintAnalysis(analysisId, { totalPages: pageCount });

    // Step 2: Tile all pages and upload tiles to S3
    await updateBlueprintAnalysis(analysisId, { status: "tiling" });
    const allTileRecords: Array<{
      analysisId: number;
      pageNum: number;
      tileRow: number;
      tileCol: number;
      imageUrl: string;
    }> = [];

    for (let pageIdx = 0; pageIdx < pageImages.length; pageIdx++) {
      const pageTiles = await tilePageImage(pageImages[pageIdx], pageIdx);

      for (const tile of pageTiles) {
        const tileKey = `blueprints/${analysisId}/p${tile.pageNum}_r${tile.row}_c${tile.col}_${nanoid(6)}.png`;
        const { url } = await storagePut(tileKey, tile.buffer, "image/png");
        allTileRecords.push({
          analysisId,
          pageNum: tile.pageNum,
          tileRow: tile.row,
          tileCol: tile.col,
          imageUrl: url,
        });
      }
    }

    // Batch insert all tiles
    await createBlueprintTiles(allTileRecords);
    await updateBlueprintAnalysis(analysisId, {
      totalTiles: allTileRecords.length,
      processedTiles: 0,
    });

    // Step 3: Analyze tiles with AI vision
    await updateBlueprintAnalysis(analysisId, { status: "analyzing" });
    const dbTiles = await getBlueprintTilesByAnalysisId(analysisId);
    const tilesToAnalyze = dbTiles.map((t) => ({
      id: t.id,
      imageUrl: t.imageUrl,
      pageNum: t.pageNum,
      row: t.tileRow,
      col: t.tileCol,
    }));

    let processedCount = 0;
    const tileAnalyses = await analyzeTilesParallel(tilesToAnalyze, async (tileId, analysis) => {
      await updateBlueprintTile(tileId, {
        analysisText: analysis,
        status: analysis.includes("NO_HVAC_DATA") ? "no_data" : "complete",
      });
      processedCount++;
      // Update progress every tile
      await updateBlueprintAnalysis(analysisId, { processedTiles: processedCount });
    });

    // Step 4: Assemble final report
    await updateBlueprintAnalysis(analysisId, { status: "assembling" });
    const report = await assembleReport(tileAnalyses, filename, pageCount);

    // Step 5: Save report and mark complete
    await updateBlueprintAnalysis(analysisId, {
      status: "complete",
      report: report as any,
    });
  } catch (error: any) {
    console.error("[BlueprintAnalyzer] Pipeline error:", error);
    await updateBlueprintAnalysis(analysisId, {
      status: "error",
      errorMessage: error.message || "Unknown error during analysis",
    });
  }
}
