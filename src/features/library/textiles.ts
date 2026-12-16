/**
 * Vector fabrics and prints (docs/PLAN.md §2, decision 3).
 *
 * Each textile draws one seamless, square tile with the Canvas 2D API in two
 * user-chosen colors: `base` (the cloth) and `ink` (the weave or print). Tiles
 * are generated, never loaded, so they recolor instantly and stay crisp.
 */

export type TextileCategory = "fabrics" | "prints";

export interface TextileColors {
  base: string;
  ink: string;
}

export interface TextileDefinition {
  id: string;
  name: string;
  category: TextileCategory;
  /** Tile size in scene pixels at 100% scale. */
  tile: number;
  colors: TextileColors;
  /** Draws one tile of `size` × `size` pixels. */
  draw: (ctx: CanvasRenderingContext2D, size: number, colors: TextileColors) => void;
}

/** What a textured fill stores on a canvas object. */
export interface TextileFill {
  id: string;
  base: string;
  ink: string;
  /** Pattern scale, 0.25–4 (1 = 100%). */
  scale: number;
  /** Pattern rotation in degrees, 0–359. */
  angle: number;
}

export const TEXTILE_SCALE_MIN = 0.25;
export const TEXTILE_SCALE_MAX = 4;

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

/** Deterministic pseudo-random numbers, so a textile always looks the same. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const parseHex = (hex: string): [number, number, number] => {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? [...value].map((c) => c + c).join("") : value;
  const number = Number.parseInt(full, 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
};

/** Mixes two hex colors; `amount` 0 = a, 1 = b. */
export function mixColors(a: string, b: string, amount: number): string {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  const mix = (x: number, y: number) => Math.round(x + (y - x) * amount);
  return `#${[mix(ar, br), mix(ag, bg), mix(ab, bb)]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
}

/** Runs `draw` at the 9 tile offsets so shapes crossing an edge wrap around. */
function wrapped(ctx: CanvasRenderingContext2D, size: number, draw: () => void) {
  for (const dx of [-size, 0, size]) {
    for (const dy of [-size, 0, size]) {
      ctx.save();
      ctx.translate(dx, dy);
      draw();
      ctx.restore();
    }
  }
}

/** Points on a jittered grid: scattered, but never clumped. */
function scatter(random: () => number, size: number, cells: number, jitter = 0.6) {
  const cell = size / cells;
  return Array.from({ length: cells * cells }, (_, index) => {
    const column = index % cells;
    const row = Math.floor(index / cells);
    // Odd rows shift half a cell, like a half-drop repeat.
    const shift = row % 2 === 0 ? 0 : cell / 2;
    return {
      x: (column + 0.5 + (random() - 0.5) * jitter) * cell + shift,
      y: (row + 0.5 + (random() - 0.5) * jitter) * cell,
    };
  });
}

function background(ctx: CanvasRenderingContext2D, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
}

function line(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// -----------------------------------------------------------------------------
// Fabrics
// -----------------------------------------------------------------------------

const denim: TextileDefinition = {
  id: "denim",
  name: "Denim twill",
  category: "fabrics",
  tile: 24,
  colors: { base: "#4f6688", ink: "#c9d3e2" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = s / 14;
    for (let x = -s; x <= s; x += s / 6) line(ctx, x, s, x + s, 0);
    ctx.strokeStyle = "#000000";
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = s / 24;
    for (let x = -s + s / 12; x <= s; x += s / 6) line(ctx, x, s, x + s, 0);
  },
};

const linen: TextileDefinition = {
  id: "linen",
  name: "Linen",
  category: "fabrics",
  tile: 40,
  colors: { base: "#e9e1d3", ink: "#9c8b72" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    const random = seeded(11);
    for (let index = 0; index < 60; index++) {
      ctx.globalAlpha = 0.05 + random() * 0.12;
      ctx.lineWidth = s / 160 + random() * (s / 90);
      const position = random() * s;
      if (index % 2 === 0) line(ctx, 0, position, s, position);
      else line(ctx, position, 0, position, s);
    }
  },
};

const jersey: TextileDefinition = {
  id: "jersey",
  name: "Jersey knit",
  category: "fabrics",
  tile: 16,
  colors: { base: "#d9d4cc", ink: "#8a8479" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = s / 14;
    ctx.lineCap = "round";
    const w = s / 2;
    for (let x = 0; x < s; x += w) {
      for (let y = 0; y < s; y += w) {
        line(ctx, x + w * 0.12, y + w * 0.1, x + w * 0.5, y + w * 0.9);
        line(ctx, x + w * 0.88, y + w * 0.1, x + w * 0.5, y + w * 0.9);
      }
    }
  },
};

const rib: TextileDefinition = {
  id: "rib-knit",
  name: "Rib knit",
  category: "fabrics",
  tile: 12,
  colors: { base: "#cfc8bd", ink: "#7d7669" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, 0, s * 0.45, s);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = s / 16;
    line(ctx, s * 0.5, 0, s * 0.5, s);
  },
};

const corduroy: TextileDefinition = {
  id: "corduroy",
  name: "Corduroy",
  category: "fabrics",
  tile: 18,
  colors: { base: "#a8794f", ink: "#5a3a22" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    const wale = s / 2;
    for (let x = 0; x < s; x += wale) {
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(x + wale * 0.55, 0, wale * 0.45, s);
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = s / 24;
      line(ctx, x + wale * 0.98, 0, x + wale * 0.98, s);
      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.18;
      line(ctx, x + wale * 0.25, 0, x + wale * 0.25, s);
    }
  },
};

const herringbone: TextileDefinition = {
  id: "herringbone",
  name: "Herringbone",
  category: "fabrics",
  tile: 32,
  colors: { base: "#8c8a85", ink: "#e8e4dc" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = s / 20;
    const w = s / 2;
    const step = s / 8;
    for (const [column, direction] of [
      [0, 1],
      [w, -1],
    ] as const) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(column, 0, w, s);
      ctx.clip();
      for (let y = -s; y <= 2 * s; y += step) {
        if (direction === 1) line(ctx, column, y + w, column + w, y);
        else line(ctx, column, y, column + w, y + w);
      }
      ctx.restore();
    }
  },
};

const basketweave: TextileDefinition = {
  id: "basketweave",
  name: "Basketweave",
  category: "fabrics",
  tile: 32,
  colors: { base: "#e4d8c4", ink: "#8f7a5a" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = s / 40;
    const cell = s / 2;
    for (const [cx, cy, horizontal] of [
      [0, 0, true],
      [cell, 0, false],
      [0, cell, false],
      [cell, cell, true],
    ] as const) {
      for (let index = 1; index < 3; index++) {
        const offset = (cell * index) / 3;
        if (horizontal) line(ctx, cx, cy + offset, cx + cell, cy + offset);
        else line(ctx, cx + offset, cy, cx + offset, cy + cell);
      }
      ctx.globalAlpha = 0.7;
      ctx.strokeRect(cx, cy, cell, cell);
      ctx.globalAlpha = 0.45;
    }
  },
};

const tweed: TextileDefinition = {
  id: "tweed",
  name: "Tweed",
  category: "fabrics",
  tile: 48,
  colors: { base: "#7d7468", ink: "#2c2822" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    const random = seeded(23);
    const accent = mixColors(base, "#ffffff", 0.45);
    const flecks = Array.from({ length: 320 }, () => ({
      x: random() * s,
      y: random() * s,
      angle: random() * Math.PI,
      length: s * (0.025 + random() * 0.05),
      color: random() > 0.4 ? ink : accent,
      alpha: 0.3 + random() * 0.35,
    }));
    ctx.lineWidth = s / 60;
    ctx.lineCap = "round";
    wrapped(ctx, s, () => {
      flecks.forEach((fleck) => {
        ctx.strokeStyle = fleck.color;
        ctx.globalAlpha = fleck.alpha;
        const dx = Math.cos(fleck.angle) * fleck.length;
        const dy = Math.sin(fleck.angle) * fleck.length;
        line(ctx, fleck.x, fleck.y, fleck.x + dx, fleck.y + dy);
      });
    });
  },
};

// -----------------------------------------------------------------------------
// Prints
// -----------------------------------------------------------------------------

const gingham: TextileDefinition = {
  id: "gingham",
  name: "Gingham",
  category: "prints",
  tile: 28,
  colors: { base: "#ffffff", ink: "#c4505a" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, 0, s, s / 2);
    ctx.fillRect(0, 0, s / 2, s);
  },
};

const tartan: TextileDefinition = {
  id: "tartan",
  name: "Tartan",
  category: "prints",
  tile: 72,
  colors: { base: "#2e4a3a", ink: "#8e2f2f" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.fillStyle = ink;
    for (const [from, width, alpha] of [
      [0, 0.28, 0.6],
      [0.5, 0.1, 0.4],
    ] as const) {
      ctx.globalAlpha = alpha;
      ctx.fillRect(0, s * from, s, s * width);
      ctx.fillRect(s * from, 0, s * width, s);
    }
    ctx.strokeStyle = mixColors(base, "#ffffff", 0.75);
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = s / 60;
    line(ctx, 0, s * 0.78, s, s * 0.78);
    line(ctx, s * 0.78, 0, s * 0.78, s);
    ctx.strokeStyle = "#000000";
    ctx.globalAlpha = 0.25;
    line(ctx, 0, s * 0.14, s, s * 0.14);
    line(ctx, s * 0.14, 0, s * 0.14, s);
  },
};

const pinstripe: TextileDefinition = {
  id: "pinstripe",
  name: "Pinstripe",
  category: "prints",
  tile: 22,
  colors: { base: "#2b3245", ink: "#e9e6df" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(1, s / 22);
    line(ctx, s / 2, 0, s / 2, s);
  },
};

const breton: TextileDefinition = {
  id: "breton",
  name: "Breton stripe",
  category: "prints",
  tile: 32,
  colors: { base: "#f7f3ec", ink: "#1f2d4d" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, s, s * 0.32);
  },
};

const polkaDot: TextileDefinition = {
  id: "polka-dot",
  name: "Polka dot",
  category: "prints",
  tile: 32,
  colors: { base: "#1f2633", ink: "#f4efe6" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.fillStyle = ink;
    for (const [x, y] of [
      [0.25, 0.25],
      [0.75, 0.75],
    ]) {
      ctx.beginPath();
      ctx.arc(s * x, s * y, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};

const houndstooth: TextileDefinition = {
  id: "houndstooth",
  name: "Houndstooth",
  category: "prints",
  tile: 32,
  colors: { base: "#f2eee6", ink: "#1c1a17" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    const h = s / 2;
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, h, h);
    // The two mixed squares carry diagonal stripes, which form the "teeth".
    for (const [cx, cy] of [
      [h, 0],
      [0, h],
    ]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx, cy, h, h);
      ctx.clip();
      for (let offset = -h; offset < h * 2; offset += h / 2) {
        ctx.beginPath();
        ctx.moveTo(cx + offset, cy + h);
        ctx.lineTo(cx + offset + h / 4, cy + h);
        ctx.lineTo(cx + offset + h / 4 + h, cy);
        ctx.lineTo(cx + offset + h, cy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  },
};

const chevron: TextileDefinition = {
  id: "chevron",
  name: "Chevron",
  category: "prints",
  tile: 40,
  colors: { base: "#f3ede2", ink: "#3f5c58" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.lineWidth = s / 8;
    ctx.lineJoin = "miter";
    for (let y = -s / 2; y <= s; y += s / 2) {
      ctx.beginPath();
      ctx.moveTo(-s / 2, y);
      ctx.lineTo(0, y + s / 4);
      ctx.lineTo(s / 2, y);
      ctx.lineTo(s, y + s / 4);
      ctx.lineTo(s * 1.5, y);
      ctx.stroke();
    }
  },
};

const floral: TextileDefinition = {
  id: "ditsy-floral",
  name: "Ditsy floral",
  category: "prints",
  tile: 72,
  colors: { base: "#f6ede6", ink: "#c0566b" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    const random = seeded(31);
    const leaf = mixColors(ink, "#5f7a4f", 0.7);
    const flowers = scatter(random, s, 3).map(({ x, y }) => ({
      x,
      y,
      r: s * (0.04 + random() * 0.02),
      turn: random() * Math.PI,
    }));
    wrapped(ctx, s, () => {
      flowers.forEach(({ x, y, r, turn }) => {
        ctx.fillStyle = leaf;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.ellipse(x + r * 1.6, y + r * 1.2, r * 0.9, r * 0.4, turn, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = ink;
        for (let petal = 0; petal < 5; petal++) {
          const angle = turn + (petal * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(
            x + Math.cos(angle) * r,
            y + Math.sin(angle) * r,
            r * 0.6,
            r * 0.4,
            angle,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.fillStyle = base;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  },
};

const leopard: TextileDefinition = {
  id: "leopard",
  name: "Leopard",
  category: "prints",
  tile: 84,
  colors: { base: "#d9a865", ink: "#2a1d12" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    const random = seeded(47);
    const center = mixColors(base, ink, 0.35);
    const spots = scatter(random, s, 3, 0.5).map(({ x, y }) => ({
      x,
      y,
      r: s * (0.05 + random() * 0.025),
      turn: random() * Math.PI * 2,
    }));
    ctx.lineCap = "round";
    wrapped(ctx, s, () => {
      spots.forEach(({ x, y, r, turn }) => {
        ctx.fillStyle = center;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.8, r * 0.6, turn, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = r * 0.42;
        for (let arc = 0; arc < 3; arc++) {
          const start = turn + (arc * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.ellipse(x, y, r * 1.15, r * 0.9, 0, start, start + 1.3);
          ctx.stroke();
        }
      });
    });
  },
};

const windowpane: TextileDefinition = {
  id: "windowpane",
  name: "Windowpane check",
  category: "prints",
  tile: 56,
  colors: { base: "#d8cfc0", ink: "#5b4636" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = s / 36;
    line(ctx, 0, s / 2, s, s / 2);
    line(ctx, s / 2, 0, s / 2, s);
  },
};

const argyle: TextileDefinition = {
  id: "argyle",
  name: "Argyle",
  category: "prints",
  tile: 56,
  colors: { base: "#e9e2d4", ink: "#6c3b4e" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.fillStyle = ink;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s, s / 2);
    ctx.lineTo(s / 2, s);
    ctx.lineTo(0, s / 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = mixColors(ink, "#ffffff", 0.2);
    ctx.lineWidth = s / 60;
    ctx.setLineDash([s / 18, s / 24]);
    line(ctx, 0, 0, s, s);
    line(ctx, s, 0, 0, s);
    ctx.setLineDash([]);
  },
};

const waves: TextileDefinition = {
  id: "waves",
  name: "Waves",
  category: "prints",
  tile: 40,
  colors: { base: "#eef2f1", ink: "#3d6b78" },
  draw(ctx, s, { base, ink }) {
    background(ctx, s, base);
    ctx.strokeStyle = ink;
    ctx.lineWidth = s / 14;
    ctx.lineCap = "round";
    const amplitude = s / 9;
    for (const y of [s / 4, (s * 3) / 4]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s / 4, y - amplitude * 2, s / 4, y - amplitude * 2, s / 2, y);
      ctx.bezierCurveTo(
        (s * 3) / 4,
        y + amplitude * 2,
        (s * 3) / 4,
        y + amplitude * 2,
        s,
        y,
      );
      ctx.stroke();
    }
  },
};

export const TEXTILES: TextileDefinition[] = [
  denim,
  linen,
  jersey,
  rib,
  corduroy,
  herringbone,
  basketweave,
  tweed,
  gingham,
  tartan,
  pinstripe,
  breton,
  polkaDot,
  houndstooth,
  chevron,
  floral,
  leopard,
  windowpane,
  argyle,
  waves,
];

export const TEXTILE_CATEGORIES: Array<{ id: TextileCategory; label: string }> = [
  { id: "fabrics", label: "Fabrics" },
  { id: "prints", label: "Prints" },
];

const textilesById = new Map(TEXTILES.map((textile) => [textile.id, textile]));

export function getTextile(id: string): TextileDefinition | undefined {
  return textilesById.get(id);
}

export function clampTextileScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.min(TEXTILE_SCALE_MAX, Math.max(TEXTILE_SCALE_MIN, scale));
}

export function normalizeAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  return ((Math.round(angle) % 360) + 360) % 360;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Validates a stored textile fill (data may come from older or edited files). */
export function sanitizeTextileFill(value: unknown): TextileFill | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<TextileFill>;
  if (typeof candidate.id !== "string" || !getTextile(candidate.id)) return null;
  if (typeof candidate.base !== "string" || !HEX_COLOR.test(candidate.base)) return null;
  if (typeof candidate.ink !== "string" || !HEX_COLOR.test(candidate.ink)) return null;
  return {
    id: candidate.id,
    base: candidate.base.toLowerCase(),
    ink: candidate.ink.toLowerCase(),
    scale: clampTextileScale(Number(candidate.scale ?? 1)),
    angle: normalizeAngle(Number(candidate.angle ?? 0)),
  };
}

/** A textile fill with the textile's default colors. */
export function createTextileFill(id: string): TextileFill | null {
  const textile = getTextile(id);
  if (!textile) return null;
  return { id, ...textile.colors, scale: 1, angle: 0 };
}
