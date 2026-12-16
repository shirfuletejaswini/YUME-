import {
  type DesignDocument,
  VIEW_NAMES,
  VIEW_ORDER,
  type ViewId,
} from "@/features/editor/lib/document";
import { getTextile, type TextileFill } from "@/features/library/textiles";

import {
  canvasToBlob,
  downloadBlob,
  type ImageUrlResolver,
  joinSideBySide,
  renderView,
} from "./render-view";
import { collectSpec, exportFileName, formatUsedOn } from "./spec";

export const EXPORT_SCALES = [1, 2, 3, 4] as const;
export type ExportScale = (typeof EXPORT_SCALES)[number];
export type ExportViewChoice = ViewId | "both";

const PAPER = "#ffffff";
/** Space between front and back in a side-by-side PNG, in artboard pixels. */
const SIDE_BY_SIDE_GAP = 80;

type ExportableDocument = Pick<DesignDocument, "artboard" | "views" | "palette">;

/** The view choices a design offers: each of its views, plus both together. */
export function exportViewChoices(document: ExportableDocument): ExportViewChoice[] {
  const ids = VIEW_ORDER.filter((id) => document.views.some((view) => view.id === id));
  return ids.length > 1 ? [...ids, "both"] : ids;
}

export function exportViewLabel(choice: ExportViewChoice): string {
  return choice === "both" ? "Front and back" : VIEW_NAMES[choice];
}

/** Pixel size of an exported PNG. */
export function exportSize(
  document: ExportableDocument,
  choice: ExportViewChoice,
  scale: number,
): { width: number; height: number } {
  const { width, height } = document.artboard;
  const views = choice === "both" ? exportViewChoices(document).length - 1 : 1;
  return {
    width: Math.round((width * views + SIDE_BY_SIDE_GAP * (views - 1)) * scale),
    height: Math.round(height * scale),
  };
}

export async function exportPng({
  document,
  title,
  choice,
  scale,
  transparent,
  getImageUrls,
}: {
  document: ExportableDocument;
  title: string;
  choice: ExportViewChoice;
  scale: ExportScale;
  transparent: boolean;
  getImageUrls: ImageUrlResolver;
}): Promise<void> {
  const background = transparent ? null : PAPER;
  const ids = choice === "both" ? VIEW_ORDER : [choice];
  const views = document.views.filter((view) => ids.includes(view.id));
  const parts = [];
  for (const view of views) {
    parts.push(
      await renderView(view.canvas, {
        artboard: document.artboard,
        scale,
        background,
        getImageUrls,
      }),
    );
  }
  const image =
    parts.length === 1
      ? parts[0]
      : joinSideBySide(parts, SIDE_BY_SIDE_GAP * scale, background);
  const suffix = `${choice === "both" ? "front-back" : choice}@${scale}x`;
  downloadBlob(await canvasToBlob(image), exportFileName(title, suffix, "png"));
}

// ---------------------------------------------------------------------------
// Spec sheet
// ---------------------------------------------------------------------------

/** A4 landscape, in millimetres. */
const PAGE = { width: 297, height: 210, margin: 14 };
const COLUMN_GAP = 10;
const SIDE_COLUMN = 86;
const INK = "#2a2420";
const MUTED = "#7a7064";
const RULE = "#e4dcd0";
/** Render flats at this scale: about 300 dpi at their printed size. */
const FLAT_SCALE = 1.5;
const USED_ON_MAX_LINES = 2;
/** 7 pt text at 1.25 line spacing, in millimetres. */
const USED_ON_LINE_HEIGHT = 3.1;

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The box around every non-transparent pixel, or null for an empty canvas. */
function contentBounds(canvas: HTMLCanvasElement): Bounds | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

function union(boxes: Bounds[]): Bounds | null {
  if (boxes.length === 0) return null;
  const minX = Math.min(...boxes.map((box) => box.x));
  const minY = Math.min(...boxes.map((box) => box.y));
  const maxX = Math.max(...boxes.map((box) => box.x + box.width));
  const maxY = Math.max(...boxes.map((box) => box.y + box.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** Crops to `box` (plus padding) on a white background, for the PDF. */
function cropOnPaper(source: HTMLCanvasElement, box: Bounds, padding: number) {
  const x = Math.max(0, box.x - padding);
  const y = Math.max(0, box.y - padding);
  const width = Math.min(source.width - x, box.width + padding * 2);
  const height = Math.min(source.height - y, box.height + padding * 2);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, x, y, width, height, 0, 0, width, height);
  return canvas;
}

function textileSwatch(fill: TextileFill, size = 96): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const textile = getTextile(fill.id);
  if (ctx && textile) textile.draw(ctx, size, { base: fill.base, ink: fill.ink });
  return canvas;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(date);
}

/**
 * A one-page technical sheet: front and back flats on the left; colors,
 * fabrics and the design palette on the right.
 */
export async function exportSpecSheet({
  document: design,
  title,
  designer,
  getImageUrls,
}: {
  document: ExportableDocument;
  title: string;
  designer: string | null;
  getImageUrls: ImageUrlResolver;
}): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const spec = collectSpec(design);

  const views = VIEW_ORDER.flatMap((id) => design.views.filter((view) => view.id === id));
  const rendered = [];
  for (const view of views) {
    rendered.push({
      name: VIEW_NAMES[view.id],
      canvas: await renderView(view.canvas, {
        artboard: design.artboard,
        scale: FLAT_SCALE,
        background: null,
        getImageUrls,
      }),
    });
  }
  // One crop for every view keeps front and back at the same scale.
  const box = union(
    rendered.flatMap(({ canvas }) => {
      const bounds = contentBounds(canvas);
      return bounds ? [bounds] : [];
    }),
  );

  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const { width: pageWidth, height: pageHeight, margin } = PAGE;

  // Header
  pdf.setTextColor(INK);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text(pdf.splitTextToSize(title, 180)[0] as string, margin, margin + 6);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(MUTED);
  const byline = [designer ? `Designer: ${designer}` : null, formatDate(new Date())]
    .filter(Boolean)
    .join("   ·   ");
  pdf.text(byline, margin, margin + 12);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text("SPEC SHEET", pageWidth - margin, margin + 6, { align: "right" });
  pdf.setDrawColor(RULE);
  pdf.setLineWidth(0.3);
  pdf.line(margin, margin + 17, pageWidth - margin, margin + 17);

  // Flats
  const top = margin + 24;
  const flatsWidth = pageWidth - margin * 2 - SIDE_COLUMN - COLUMN_GAP;
  const flatsHeight = pageHeight - top - margin - 10;
  const slotGap = 6;
  const slotWidth = (flatsWidth - slotGap * (rendered.length - 1)) / rendered.length;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  rendered.forEach(({ name, canvas }, index) => {
    const slotX = margin + index * (slotWidth + slotGap);
    pdf.setDrawColor(RULE);
    pdf.roundedRect(slotX, top, slotWidth, flatsHeight, 2, 2, "S");
    pdf.setTextColor(MUTED);
    pdf.text(name.toUpperCase(), slotX + 4, top + 6);
    if (!box) return;
    const image = cropOnPaper(canvas, box, Math.round(24 * FLAT_SCALE));
    const inner = { width: slotWidth - 12, height: flatsHeight - 16 };
    const fit = Math.min(inner.width / image.width, inner.height / image.height);
    const width = image.width * fit;
    const height = image.height * fit;
    pdf.addImage(
      image,
      "PNG",
      slotX + (slotWidth - width) / 2,
      top + 10 + (inner.height - height) / 2,
      width,
      height,
      `flat-${index}`,
      "FAST",
    );
  });
  if (!box) {
    pdf.setTextColor(MUTED);
    pdf.text("This design is empty.", margin + 4, top + 14);
  }

  // Side column
  const columnX = pageWidth - margin - SIDE_COLUMN;
  const bottom = pageHeight - margin - 10;
  let y = top + 2;
  let clipped = false;

  const heading = (text: string) => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(MUTED);
    pdf.text(text.toUpperCase(), columnX, y + 3);
    y += 7;
  };
  /** Writes where an item is used under its label; returns the lines used. */
  const usedOn = (places: string[], x: number): number => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(MUTED);
    const width = SIDE_COLUMN - (x - columnX);
    const lines = pdf.splitTextToSize(formatUsedOn(places), width) as string[];
    const shown = lines.slice(0, USED_ON_MAX_LINES);
    if (lines.length > shown.length) {
      shown[shown.length - 1] = `${shown[shown.length - 1].replace(/[\s,;:]+$/, "")}…`;
    }
    pdf.text(shown, x, y + 7.2, { lineHeightFactor: 1.25 });
    return shown.length;
  };
  const fits = (height: number) => {
    if (y + height <= bottom) return true;
    clipped = true;
    return false;
  };

  heading("Colors");
  if (spec.colors.length === 0) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(MUTED);
    pdf.text("No solid colors on garments.", columnX, y + 3);
    y += 8;
  }
  for (const color of spec.colors) {
    if (!fits(12.5)) break;
    pdf.setFillColor(color.hex);
    pdf.setDrawColor(RULE);
    pdf.rect(columnX, y, 8, 8, "FD");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(INK);
    pdf.text(color.hex.toUpperCase(), columnX + 11, y + 3.4);
    const lines = usedOn(color.usedOn, columnX + 11);
    y += Math.max(10, 6 + lines * USED_ON_LINE_HEIGHT);
  }

  if (spec.textiles.length > 0 && fits(18)) {
    y += 3;
    heading("Fabrics and prints");
    for (const textile of spec.textiles) {
      if (!fits(14.5)) break;
      pdf.addImage(
        textileSwatch(textile.fill),
        "PNG",
        columnX,
        y,
        10,
        10,
        `textile-${textile.fill.id}-${textile.fill.base}-${textile.fill.ink}`,
        "FAST",
      );
      pdf.setDrawColor(RULE);
      pdf.rect(columnX, y, 10, 10, "S");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(INK);
      pdf.text(textile.name, columnX + 13, y + 3.4);
      pdf.setFont("helvetica", "normal");
      pdf.text(
        `${textile.fill.base.toUpperCase()} / ${textile.fill.ink.toUpperCase()} · ${Math.round(textile.fill.scale * 100)}%`,
        columnX + 13 + pdf.getTextWidth(textile.name) + 2,
        y + 3.4,
      );
      const lines = usedOn(textile.usedOn, columnX + 13);
      y += Math.max(12, 6 + lines * USED_ON_LINE_HEIGHT + 2);
    }
  }

  if (spec.palette.length > 0 && fits(22)) {
    y += 3;
    heading("Design palette");
    const size = 8;
    const perRow = 8;
    spec.palette.forEach((hex, index) => {
      const x = columnX + (index % perRow) * (size + 2.6);
      const rowY = y + Math.floor(index / perRow) * (size + 2.6);
      if (rowY + size > bottom) {
        clipped = true;
        return;
      }
      pdf.setFillColor(hex);
      pdf.setDrawColor(RULE);
      pdf.rect(x, rowY, size, size, "FD");
    });
    y += Math.ceil(spec.palette.length / perRow) * (size + 2.6);
  }

  // Footer
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  pdf.setTextColor(MUTED);
  if (clipped) {
    pdf.text("Some items didn't fit on this sheet.", columnX, pageHeight - margin);
  }
  pdf.text("Made with YUME", margin, pageHeight - margin);

  downloadBlob(pdf.output("blob"), exportFileName(title, "spec-sheet", "pdf"));
}
