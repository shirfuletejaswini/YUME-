import { FONT_OPTIONS, FONT_WEIGHT_OPTIONS } from "../../constants";

/**
 * Canvas text can't wait for web fonts the way CSS does: text measured with a
 * fallback font stays mis-sized. Load every editor font before rendering.
 */
export async function preloadFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const loads = FONT_OPTIONS.flatMap((font) =>
    FONT_WEIGHT_OPTIONS.map((weight) =>
      document.fonts.load(`${weight.value} 40px "${font.value}"`),
    ),
  );
  // A missing font must not block rendering; text falls back to system fonts.
  await Promise.allSettled(loads);
}
