/** Curated starting palettes for fashion design. */
export interface PalettePreset {
  id: string;
  name: string;
  colors: readonly string[];
}

export const PALETTE_PRESETS: readonly PalettePreset[] = [
  {
    id: "atelier-neutrals",
    name: "Atelier neutrals",
    colors: ["#f5f0e8", "#e8dccf", "#cdb9a3", "#a68a6d", "#6e5a47", "#3b3129", "#1c1a17"],
  },
  {
    id: "denim",
    name: "Denim",
    colors: ["#dfe6ee", "#a9bcd0", "#6f8fb3", "#46658c", "#2c4466", "#1b2a40", "#c8893b"],
  },
  {
    id: "spring-summer",
    name: "Spring / summer",
    colors: ["#fbe7e1", "#f6c1b5", "#f3dd9b", "#cfe3c3", "#a8d0d6", "#c9b8e2", "#ffffff"],
  },
  {
    id: "autumn-winter",
    name: "Autumn / winter",
    colors: ["#7a2e2a", "#b4532a", "#c9973f", "#5d6b3a", "#2f4a3f", "#3d2c4e", "#2b2420"],
  },
  {
    id: "monochrome",
    name: "Monochrome",
    colors: ["#ffffff", "#e6e6e6", "#bdbdbd", "#8a8a8a", "#575757", "#2e2e2e", "#0f0f0f"],
  },
  {
    id: "jewel-tones",
    name: "Jewel tones",
    colors: ["#0f5257", "#1f6f50", "#2a3d8f", "#5b2a86", "#8c1c4b", "#b8860b", "#14213d"],
  },
];
