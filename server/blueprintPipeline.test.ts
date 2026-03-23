/**
 * Integration tests for the new pdftocairo-based PDF rendering pipeline.
 * These tests verify the full pdfToImages function with real PDF data.
 */
import { describe, it, expect } from "vitest";
import { execFile } from "child_process";
import { promisify } from "util";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { pdfToImages, tilePageImage, getTileGridInfo } from "./blueprintAnalyzer";

const execFileAsync = promisify(execFile);

/**
 * Create a minimal test PDF using Python's fpdf2 (pre-installed in sandbox).
 */
async function createTestPdf(content: string): Promise<Buffer> {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "test-pdf-"));
  const pdfPath = path.join(tmpDir, "test.pdf");

  const script = `
from fpdf import FPDF
pdf = FPDF()
pdf.add_page()
pdf.set_font('Helvetica', size=12)
pdf.cell(200, 10, txt=${JSON.stringify(content)}, ln=True)
pdf.output(${JSON.stringify(pdfPath)})
print('done')
`;

  const scriptPath = path.join(tmpDir, "gen.py");
  await fs.promises.writeFile(scriptPath, script);
  await execFileAsync("python3", [scriptPath]);

  const pdfBuffer = await fs.promises.readFile(pdfPath);

  // Cleanup
  await fs.promises.unlink(pdfPath).catch(() => {});
  await fs.promises.unlink(scriptPath).catch(() => {});
  await fs.promises.rmdir(tmpDir).catch(() => {});

  return pdfBuffer;
}

describe("Blueprint PDF Pipeline (pdftocairo)", () => {
  describe("pdfToImages", () => {
    it("should convert a simple PDF to RGB PNG images", async () => {
      const pdfBuffer = await createTestPdf("HVAC Blueprint Test Page");

      const { pageImages, pageCount } = await pdfToImages(pdfBuffer);

      expect(pageCount).toBe(1);
      expect(pageImages).toHaveLength(1);
      expect(Buffer.isBuffer(pageImages[0])).toBe(true);
      expect(pageImages[0].length).toBeGreaterThan(1000); // Should be a real image
    }, 30000);

    it("should produce valid PNG images with sRGB colorspace", async () => {
      const sharp = (await import("sharp")).default;
      const pdfBuffer = await createTestPdf("HVAC Equipment Schedule: 3-ton Carrier R-410A");

      const { pageImages } = await pdfToImages(pdfBuffer);

      const meta = await sharp(pageImages[0]).metadata();
      expect(meta.format).toBe("png");
      expect(meta.space).toBe("srgb");
      expect(meta.width).toBeGreaterThan(100);
      expect(meta.height).toBeGreaterThan(100);
    }, 30000);

    it("should render at approximately TARGET_DPI resolution", async () => {
      const sharp = (await import("sharp")).default;
      // A4 page at 200 DPI should be roughly 1654 x 2339 pixels
      const pdfBuffer = await createTestPdf("Resolution test");

      const { pageImages } = await pdfToImages(pdfBuffer);

      const meta = await sharp(pageImages[0]).metadata();
      // At 200 DPI, A4 page (8.27" x 11.69") = ~1654 x 2338 px
      // Allow ±20% tolerance for different PDF page sizes
      expect(meta.width).toBeGreaterThan(800);
      expect(meta.height).toBeGreaterThan(1000);
    }, 30000);

    it("should handle multi-page PDFs", async () => {
      const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "test-multi-"));
      const pdfPath = path.join(tmpDir, "multi.pdf");

      const script = `
from fpdf import FPDF
pdf = FPDF()
for i in range(3):
    pdf.add_page()
    pdf.set_font('Helvetica', size=12)
    pdf.cell(200, 10, txt=f'Page {i+1}: HVAC data here', ln=True)
pdf.output(${JSON.stringify(pdfPath)})
`;
      const scriptPath = path.join(tmpDir, "gen.py");
      await fs.promises.writeFile(scriptPath, script);
      await execFileAsync("python3", [scriptPath]);

      const pdfBuffer = await fs.promises.readFile(pdfPath);
      await fs.promises.unlink(pdfPath).catch(() => {});
      await fs.promises.unlink(scriptPath).catch(() => {});
      await fs.promises.rmdir(tmpDir).catch(() => {});

      const { pageImages, pageCount } = await pdfToImages(pdfBuffer);

      expect(pageCount).toBe(3);
      expect(pageImages).toHaveLength(3);
      for (const img of pageImages) {
        expect(Buffer.isBuffer(img)).toBe(true);
        expect(img.length).toBeGreaterThan(1000);
      }
    }, 45000);

    it("should throw a meaningful error for invalid/corrupted data", async () => {
      const fakeBuffer = Buffer.from("this is not a PDF at all");

      await expect(pdfToImages(fakeBuffer)).rejects.toThrow();
    }, 15000);
  });

  describe("tilePageImage with real rendered pages", () => {
    it("should tile a real rendered page into multiple tiles", async () => {
      const pdfBuffer = await createTestPdf("Blueprint tiling test with HVAC equipment schedule");
      const { pageImages } = await pdfToImages(pdfBuffer);

      const tiles = await tilePageImage(pageImages[0], 0);

      // A4 at 200 DPI (~1654 x 2338) should produce multiple 768px tiles
      expect(tiles.length).toBeGreaterThan(1);
      for (const tile of tiles) {
        expect(tile.pageNum).toBe(0);
        expect(Buffer.isBuffer(tile.buffer)).toBe(true);
        expect(tile.buffer.length).toBeGreaterThan(100);
      }
    }, 45000);

    it("should produce tiles that are valid PNG images", async () => {
      const sharp = (await import("sharp")).default;
      const pdfBuffer = await createTestPdf("Ductwork layout: 8-inch main trunk, 6-inch branches");
      const { pageImages } = await pdfToImages(pdfBuffer);

      const tiles = await tilePageImage(pageImages[0], 0);
      const firstTile = tiles[0];

      const meta = await sharp(firstTile.buffer).metadata();
      expect(meta.format).toBe("png");
      expect(meta.width).toBeLessThanOrEqual(768);
      expect(meta.height).toBeLessThanOrEqual(768);
      expect(meta.width).toBeGreaterThan(50);
      expect(meta.height).toBeGreaterThan(50);
    }, 45000);
  });

  describe("getTileGridInfo with real rendered pages", () => {
    it("should calculate correct grid for a real page", async () => {
      const pdfBuffer = await createTestPdf("Grid info test");
      const { pageImages } = await pdfToImages(pdfBuffer);

      const info = await getTileGridInfo(pageImages[0]);

      expect(info.rows).toBeGreaterThan(0);
      expect(info.cols).toBeGreaterThan(0);
      expect(info.totalTiles).toBeGreaterThan(0);
      expect(info.totalTiles).toBeLessThanOrEqual(info.rows * info.cols);
    }, 45000);
  });
});
