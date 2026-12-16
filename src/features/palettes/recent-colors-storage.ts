import { RECENT_COLORS_MAX, sanitizeColorList } from "./palette";

const STORAGE_KEY = "yume:recent-colors";

/** Recently used colors, remembered per browser across designs. */
export function loadRecentColors(): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    return sanitizeColorList(
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"),
      RECENT_COLORS_MAX,
    );
  } catch {
    return [];
  }
}

export function saveRecentColors(colors: readonly string[]): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
  } catch {
    // Storage full or disabled: recent colors are a convenience, not data.
  }
}
