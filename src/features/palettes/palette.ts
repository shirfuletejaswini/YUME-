/**
 * Color list helpers for design palettes and recent colors. Pure functions,
 * so they can be unit-tested and shared between the editor and storage.
 */

/** Most colors a design palette can hold. */
export const PALETTE_MAX_COLORS = 48;
/** How many recently used colors are remembered. */
export const RECENT_COLORS_MAX = 12;

const HEX_PATTERN = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;

/** "#ABC", "abc" or "#aabbcc" → "#aabbcc"; null when the input isn't a hex color. */
export function normalizeHex(input: string): string | null {
  const match = HEX_PATTERN.exec(input.trim());
  if (!match) return null;
  let hex = match[1].toLowerCase();
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
  return `#${hex}`;
}

/** Adds a color to the end of a palette, ignoring duplicates and invalid input. */
export function addPaletteColor(palette: readonly string[], color: string): string[] {
  const hex = normalizeHex(color);
  if (!hex || palette.includes(hex) || palette.length >= PALETTE_MAX_COLORS) {
    return [...palette];
  }
  return [...palette, hex];
}

/** Adds several colors (e.g. a preset), keeping order and skipping duplicates. */
export function addPaletteColors(
  palette: readonly string[],
  colors: readonly string[],
): string[] {
  return colors.reduce<string[]>(
    (result, color) => addPaletteColor(result, color),
    [...palette],
  );
}

export function removePaletteColor(palette: readonly string[], color: string): string[] {
  const hex = normalizeHex(color);
  return palette.filter((item) => item !== hex);
}

/** Moves a color to the front of the recent list. */
export function pushRecentColor(
  recent: readonly string[],
  color: string,
  max = RECENT_COLORS_MAX,
): string[] {
  const hex = normalizeHex(color);
  if (!hex) return [...recent];
  return [hex, ...recent.filter((item) => item !== hex)].slice(0, max);
}

/** Validates a stored color list (data may be old or edited by hand). */
export function sanitizeColorList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    const hex = typeof item === "string" ? normalizeHex(item) : null;
    if (hex && !result.includes(hex)) result.push(hex);
    if (result.length >= max) break;
  }
  return result;
}
