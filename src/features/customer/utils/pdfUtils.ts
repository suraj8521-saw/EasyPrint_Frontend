import { PDFDocument, degrees } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface EditablePageConfig {
  originalIndex: number;
  selected: boolean;
  rotation: 0 | 90 | 180 | 270;
}

const pdfProxyCache = new WeakMap<ArrayBuffer, Promise<PDFDocumentProxy>>();

export const getCachedPdfProxy = (
  pdfBytes: ArrayBuffer
): Promise<PDFDocumentProxy> => {
  let cached = pdfProxyCache.get(pdfBytes);
  if (!cached) {
    const task = pdfjsLib.getDocument({ data: pdfBytes.slice(0) });
    cached = task.promise;
    pdfProxyCache.set(pdfBytes, cached);
  }
  return cached;
};

export const parsePageRangeInput = (
  input: string,
  totalPages: number
): Set<number> | null => {
  const cleaned = input.trim();
  if (!cleaned) return null;

  const selected = new Set<number>();
  const parts = cleaned.split(",");

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    if (part.includes("-")) {
      const [startStr, endStr] = part.split("-").map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 1 ||
        end < start ||
        end > totalPages
      ) {
        return null;
      }
      for (let p = start; p <= end; p++) {
        selected.add(p - 1);
      }
    } else {
      const pageNum = Number(part);
      if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > totalPages) {
        return null;
      }
      selected.add(pageNum - 1);
    }
  }

  return selected.size > 0 ? selected : null;
};

export const getPdfPageCount = async (pdfBytes: ArrayBuffer): Promise<number> => {
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  return doc.getPageCount();
};

export const streamPdfThumbnails = async (
  pdfBytes: ArrayBuffer,
  onThumbnailReady: (pageIndex: number, dataUrl: string) => void,
  signal: { cancelled: boolean },
  maxPages = 60
): Promise<void> => {
  const pdf = await getCachedPdfProxy(pdfBytes);
  const count = Math.min(pdf.numPages, maxPages);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  for (let pageNum = 1; pageNum <= count; pageNum++) {
    if (signal.cancelled) return;

    const page = await pdf.getPage(pageNum);
    const unscaled = page.getViewport({ scale: 1 });
    const scale = Math.min(0.45, 220 / Math.max(unscaled.width, 1));
    const viewport = page.getViewport({ scale });

    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    page.cleanup();

    if (signal.cancelled) return;
    onThumbnailReady(pageNum - 1, dataUrl);

    await new Promise<void>((r) => window.setTimeout(r, 0));
  }
};

export const renderHdPdfPageToCanvas = async (
  pdfBytes: ArrayBuffer,
  zeroBasedPageIndex: number,
  rotation: 0 | 90 | 180 | 270,
  canvas: HTMLCanvasElement
): Promise<void> => {
  const pdf = await getCachedPdfProxy(pdfBytes);
  const page = await pdf.getPage(zeroBasedPageIndex + 1);

  const baseRotation = page.rotate || 0;
  const totalRotation = (baseRotation + rotation) % 360;

  const unscaled = page.getViewport({ scale: 1, rotation: totalRotation });
  const targetPixelWidth = Math.min(1920, Math.max(1500, unscaled.width * 2.4));
  const scale = targetPixelWidth / Math.max(unscaled.width, 1);

  const viewport = page.getViewport({ scale, rotation: totalRotation });

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  page.cleanup();
};

export const buildEditedPdfBlob = async (
  sourceBytes: ArrayBuffer,
  pageConfigs: EditablePageConfig[]
): Promise<{ blob: Blob; pageCount: number }> => {
  const activePages = pageConfigs.filter((p) => p.selected);
  if (activePages.length === 0) {
    throw new Error("Select at least 1 page before applying edits.");
  }

  const srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();

  const indices = activePages.map((p) => p.originalIndex);
  const copiedPages = await outDoc.copyPages(srcDoc, indices);

  copiedPages.forEach((page, idx) => {
    const extraRotation = activePages[idx].rotation;
    if (extraRotation !== 0) {
      const currentAngle = page.getRotation().angle;
      page.setRotation(degrees((currentAngle + extraRotation) % 360));
    }
    outDoc.addPage(page);
  });

  const savedBytes = await outDoc.save();
  const blob = new Blob([savedBytes.slice()], { type: "application/pdf" });
  return { blob, pageCount: outDoc.getPageCount() };
};

/* ============================================================================
 * ADVANCED PHOTO & DOCUMENT STUDIO UTILITIES
 * ========================================================================== */

export type PhotoLayoutPreset =
  | "CUSTOM_FREE"
  | "FULL_PAGE"
  | "ID_CARD_DUAL"
  | "ID_CARD_SINGLE"
  | "GRID_2_PER_PAGE"
  | "GRID_4_PER_PAGE";

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface NormalizedBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface A4PlacedImage {
  dataUrl: string;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export interface A4SheetDraft {
  id: string;
  items: A4PlacedImage[];
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image."));
    img.src = src;
  });
}

function applyScanFilterToCanvas(canvas: HTMLCanvasElement, bwFilter: boolean) {
  if (!bwFilter) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const temp = document.createElement("canvas");
  temp.width = canvas.width;
  temp.height = canvas.height;
  const tCtx = temp.getContext("2d");
  if (!tCtx) return;
  tCtx.drawImage(canvas, 0, 0);

  ctx.save();
  ctx.filter = "grayscale(100%) contrast(140%) brightness(106%)";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(temp, 0, 0);
  ctx.restore();
}

export async function rotateImageDataUrl(
  imageSrc: string,
  rotationDeg: number
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadHtmlImage(imageSrc);
  const normRot = ((rotationDeg % 360) + 360) % 360;
  const swap = normRot === 90 || normRot === 270;
  const outW = swap ? img.height : img.width;
  const outH = swap ? img.width : img.height;

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((normRot * Math.PI) / 180);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);

  return {
    dataUrl: canvas.toDataURL("image/jpeg", 0.92),
    width: outW,
    height: outH,
  };
}

export async function cropImageFreeform(
  imageSrc: string,
  box: NormalizedBox,
  bwFilter: boolean
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadHtmlImage(imageSrc);
  const sx = Math.max(0, Math.round(box.x * img.width));
  const sy = Math.max(0, Math.round(box.y * img.height));
  const sw = Math.max(1, Math.round(box.width * img.width));
  const sh = Math.max(1, Math.round(box.height * img.height));

  const scaleDown = Math.min(1, 2000 / Math.max(sw, sh, 1));
  const outW = Math.max(1, Math.round(sw * scaleDown));
  const outH = Math.max(1, Math.round(sh * scaleDown));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
  applyScanFilterToCanvas(canvas, bwFilter);

  return {
    dataUrl: canvas.toDataURL("image/jpeg", 0.9),
    width: outW,
    height: outH,
  };
}

function computeHomography(
  src: [NormalizedPoint, NormalizedPoint, NormalizedPoint, NormalizedPoint],
  dstW: number,
  dstH: number
): number[] {
  const dst: [NormalizedPoint, NormalizedPoint, NormalizedPoint, NormalizedPoint] = [
    { x: 0, y: 0 },
    { x: dstW, y: 0 },
    { x: dstW, y: dstH },
    { x: 0, y: dstH },
  ];

  const A: number[][] = [];
  const B: number[] = [];

  for (let i = 0; i < 4; i++) {
    const u = dst[i].x;
    const v = dst[i].y;
    const x = src[i].x;
    const y = src[i].y;

    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    B.push(x);

    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    B.push(y);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(A[row][col]) > Math.abs(A[pivot][col])) {
        pivot = row;
      }
    }
    [A[col], A[pivot]] = [A[pivot], A[col]];
    [B[col], B[pivot]] = [B[pivot], B[col]];

    const div = A[col][col] || 1e-12;
    for (let j = col; j < n; j++) A[col][j] /= div;
    B[col] /= div;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = A[row][col];
      for (let j = col; j < n; j++) A[row][j] -= factor * A[col][j];
      B[row] -= factor * B[col];
    }
  }

  return [...B, 1];
}

export async function perspectiveWarpImage(
  imageSrc: string,
  corners: [NormalizedPoint, NormalizedPoint, NormalizedPoint, NormalizedPoint],
  bwFilter: boolean
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadHtmlImage(imageSrc);
  const srcPts: [NormalizedPoint, NormalizedPoint, NormalizedPoint, NormalizedPoint] = [
    { x: corners[0].x * img.width, y: corners[0].y * img.height },
    { x: corners[1].x * img.width, y: corners[1].y * img.height },
    { x: corners[2].x * img.width, y: corners[2].y * img.height },
    { x: corners[3].x * img.width, y: corners[3].y * img.height },
  ];

  const topW = Math.hypot(srcPts[1].x - srcPts[0].x, srcPts[1].y - srcPts[0].y);
  const botW = Math.hypot(srcPts[2].x - srcPts[3].x, srcPts[2].y - srcPts[3].y);
  const leftH = Math.hypot(srcPts[3].x - srcPts[0].x, srcPts[3].y - srcPts[0].y);
  const rightH = Math.hypot(srcPts[2].x - srcPts[1].x, srcPts[2].y - srcPts[1].y);

  const rawW = Math.max(10, Math.round(Math.max(topW, botW)));
  const rawH = Math.max(10, Math.round(Math.max(leftH, rightH)));
  const scaleDown = Math.min(1, 1600 / Math.max(rawW, rawH));
  const outW = Math.max(1, Math.round(rawW * scaleDown));
  const outH = Math.max(1, Math.round(rawH * scaleDown));

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = img.width;
  srcCanvas.height = img.height;
  const sCtx = srcCanvas.getContext("2d");
  if (!sCtx) throw new Error("Canvas unavailable.");
  sCtx.drawImage(img, 0, 0);
  const srcData = sCtx.getImageData(0, 0, img.width, img.height);
  const sPixels = srcData.data;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = outW;
  outCanvas.height = outH;
  const oCtx = outCanvas.getContext("2d");
  if (!oCtx) throw new Error("Canvas unavailable.");
  const outData = oCtx.createImageData(outW, outH);
  const oPixels = outData.data;

  const H = computeHomography(srcPts, outW, outH);
  const maxX = img.width - 1;
  const maxY = img.height - 1;

  for (let v = 0; v < outH; v++) {
    for (let u = 0; u < outW; u++) {
      const denom = H[6] * u + H[7] * v + H[8];
      const sx = (H[0] * u + H[1] * v + H[2]) / denom;
      const sy = (H[3] * u + H[4] * v + H[5]) / denom;

      const x0 = Math.max(0, Math.min(maxX, Math.floor(sx)));
      const y0 = Math.max(0, Math.min(maxY, Math.floor(sy)));
      const x1 = Math.min(maxX, x0 + 1);
      const y1 = Math.min(maxY, y0 + 1);

      const dx = Math.max(0, Math.min(1, sx - x0));
      const dy = Math.max(0, Math.min(1, sy - y0));

      const i00 = (y0 * img.width + x0) * 4;
      const i10 = (y0 * img.width + x1) * 4;
      const i01 = (y1 * img.width + x0) * 4;
      const i11 = (y1 * img.width + x1) * 4;

      const outIdx = (v * outW + u) * 4;
      for (let c = 0; c < 3; c++) {
        const top = sPixels[i00 + c] * (1 - dx) + sPixels[i10 + c] * dx;
        const bot = sPixels[i01 + c] * (1 - dx) + sPixels[i11 + c] * dx;
        oPixels[outIdx + c] = Math.round(top * (1 - dy) + bot * dy);
      }
      oPixels[outIdx + 3] = 255;
    }
  }

  oCtx.putImageData(outData, 0, 0);
  applyScanFilterToCanvas(outCanvas, bwFilter);

  return {
    dataUrl: outCanvas.toDataURL("image/jpeg", 0.9),
    width: outW,
    height: outH,
  };
}

export const compileCustomA4PagesToPdfBlob = async (
  pages: A4SheetDraft[]
): Promise<{ blob: Blob; pageCount: number }> => {
  const nonEmptyPages = pages.filter((p) => p.items.length > 0);
  if (nonEmptyPages.length === 0) {
    throw new Error("Add at least one photo onto an A4 sheet before applying.");
  }

  const pdfDoc = await PDFDocument.create();
  const A4_WIDTH = 595.28;
  const A4_HEIGHT = 841.89;

  for (const sheet of nonEmptyPages) {
    const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);

    for (const item of sheet.items) {
      const res = await fetch(item.dataUrl);
      const bytes = await res.arrayBuffer();
      const embedded = item.dataUrl.startsWith("data:image/png")
        ? await pdfDoc.embedPng(bytes)
        : await pdfDoc.embedJpg(bytes);

      const drawW = (item.widthPct / 100) * A4_WIDTH;
      const drawH = (item.heightPct / 100) * A4_HEIGHT;
      const drawX = (item.xPct / 100) * A4_WIDTH;
      const drawY = A4_HEIGHT - (item.yPct / 100) * A4_HEIGHT - drawH;

      page.drawImage(embedded, {
        x: drawX,
        y: drawY,
        width: Math.max(10, drawW),
        height: Math.max(10, drawH),
      });
    }
  }

  const savedBytes = await pdfDoc.save();
  return {
    blob: new Blob([savedBytes.slice()], { type: "application/pdf" }),
    pageCount: pdfDoc.getPageCount(),
  };
};

export const compileImagesToA4PdfBlob = async (
  imageDataUrls: string[],
  preset: PhotoLayoutPreset = "CUSTOM_FREE"
): Promise<{ blob: Blob; pageCount: number }> => {
  if (imageDataUrls.length === 0) {
    throw new Error("Add at least one image to generate a printable PDF.");
  }

  const sheets: A4SheetDraft[] =
    preset === "ID_CARD_DUAL"
      ? Array.from({ length: Math.ceil(imageDataUrls.length / 2) }, (_, pIdx) => ({
          id: `legacy-page-${pIdx}`,
          items: imageDataUrls.slice(pIdx * 2, pIdx * 2 + 2).map((dataUrl, slot) => ({
            dataUrl,
            xPct: 28,
            yPct: 14 + slot * 25.6,
            widthPct: 44,
            heightPct: 19.6,
          })),
        }))
      : imageDataUrls.map((dataUrl, idx) => ({
          id: `legacy-page-${idx}`,
          items: [
            {
              dataUrl,
              xPct: 6,
              yPct: 6,
              widthPct: 88,
              heightPct: 88,
            },
          ],
        }));

  return compileCustomA4PagesToPdfBlob(sheets);
};