import type { DesignDocument } from "@/features/editor/lib/document";
import {
  getTextile,
  sanitizeTextileFill,
  type TextileFill,
} from "@/features/library/textiles";

/**
 * What a spec sheet lists, read from the saved design: the solid colors and
 * the fabrics or prints on garment regions, each with where it is used.
 * Pure (no canvas), so it can be tested.
 */
export interface DesignSpec {
  colors: SpecColor[];
  textiles: SpecTextile[];
  /** The design's own palette, in its order. */
  palette: string[];
}

export interface SpecColor {
  hex: string;
  usedOn: string[];
}

export interface SpecTextile {
  name: string;
  fill: TextileFill;
  usedOn: string[];
}

/** Keeps the sheet to one page. */
export const SPEC_MAX_COLORS = 16;
export const SPEC_MAX_TEXTILES = 8;

type JsonObject = Record<string, unknown>;

interface Owner {
  name: string;
  regions: Map<string, string>;
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB =
  /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)$/i;

/** "#rrggbb" for hex and rgb() colors; null for anything else or transparent. */
export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim();
  if (HEX.test(color)) {
    const digits = color.slice(1).toLowerCase();
    return digits.length === 3
      ? `#${[...digits].map((digit) => digit + digit).join("")}`
      : `#${digits}`;
  }
  const rgb = RGB.exec(color);
  if (!rgb) return null;
  if (rgb[4] !== undefined && Number(rgb[4]) === 0) return null;
  const channels = rgb.slice(1, 4).map((channel) => Math.min(255, Number(channel)));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function readOwner(object: JsonObject): Owner | null {
  const asset = object.asset as { regions?: unknown } | undefined;
  if (!asset || typeof asset !== "object") return null;
  const regions = new Map<string, string>();
  if (Array.isArray(asset.regions)) {
    asset.regions.forEach((region) => {
      const { id, label } = (region ?? {}) as { id?: unknown; label?: unknown };
      if (typeof id === "string" && typeof label === "string") regions.set(id, label);
    });
  }
  return {
    name: typeof object.name === "string" && object.name ? object.name : "Garment",
    regions,
  };
}

function addUse<T extends { usedOn: string[] }>(
  map: Map<string, T>,
  key: string,
  create: () => T,
  place: string,
) {
  let entry = map.get(key);
  if (!entry) {
    entry = create();
    map.set(key, entry);
  }
  if (!entry.usedOn.includes(place)) entry.usedOn.push(place);
}

export function collectSpec(
  document: Pick<DesignDocument, "views" | "palette">,
): DesignSpec {
  const colors = new Map<string, SpecColor>();
  const textiles = new Map<string, SpecTextile>();

  const visit = (objects: unknown, owner: Owner | null) => {
    if (!Array.isArray(objects)) return;
    objects.forEach((item) => {
      if (!item || typeof item !== "object") return;
      const object = item as JsonObject;
      const ownerHere = readOwner(object) ?? owner;
      if (owner && typeof object.region === "string") {
        const place = `${owner.name} · ${owner.regions.get(object.region) ?? object.region}`;
        const textile = sanitizeTextileFill(object.textile);
        const definition = textile && getTextile(textile.id);
        if (textile && definition) {
          addUse(
            textiles,
            `${textile.id}|${textile.base}|${textile.ink}`,
            () => ({ name: definition.name, fill: textile, usedOn: [] }),
            place,
          );
        } else {
          const hex = normalizeHex(object.fill);
          if (hex) addUse(colors, hex, () => ({ hex, usedOn: [] }), place);
        }
      }
      visit(object.objects, ownerHere);
    });
  };
  document.views.forEach((view) => visit(view.canvas.objects, null));

  return {
    colors: [...colors.values()].slice(0, SPEC_MAX_COLORS),
    textiles: [...textiles.values()].slice(0, SPEC_MAX_TEXTILES),
    palette: document.palette.slice(0, SPEC_MAX_COLORS),
  };
}

/**
 * Groups places by garment for print:
 * ["T-shirt 1 · Body", "T-shirt 1 · Sleeves", "Coat · Lining"] →
 * "T-shirt 1: Body, Sleeves; Coat: Lining".
 */
export function formatUsedOn(places: string[]): string {
  const byOwner = new Map<string, string[]>();
  places.forEach((place) => {
    const split = place.lastIndexOf(" · ");
    const owner = split < 0 ? place : place.slice(0, split);
    const part = split < 0 ? null : place.slice(split + 3);
    const parts = byOwner.get(owner) ?? [];
    if (part) parts.push(part);
    byOwner.set(owner, parts);
  });
  return [...byOwner]
    .map(([owner, parts]) => (parts.length ? `${owner}: ${parts.join(", ")}` : owner))
    .join("; ");
}

/** A safe, readable file name: "Linen shirt" → "linen-shirt-front@2x.png". */
export function exportFileName(title: string, suffix: string, extension: string): string {
  const base =
    title
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "design";
  return `${base}${suffix ? `-${suffix}` : ""}.${extension}`;
}
