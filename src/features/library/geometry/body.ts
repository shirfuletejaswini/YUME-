import {
  type Command,
  type PathData,
  pen,
  type Pt,
  scalePath,
  transformPath,
} from "./path";

/**
 * Shared proportions for the garment library, in scene pixels.
 *
 * Every flat is drawn on one body block so parts fit every garment: x = 0 is
 * center front, y = 0 is the high point of the shoulder, and the viewer's left
 * side (negative x) is drawn first, then mirrored.
 */
export const BODY = {
  /** High point of the shoulder, where the neckline meets the shoulder seam. */
  hps: [-68, 0] as Pt,
  shoulder: [-188, 34] as Pt,
  underarm: [-182, 224] as Pt,
  waist: [-150, 404] as Pt,
  /** Bottom of the waistband on skirts and trousers. */
  waistbandBottom: 448,
} as const;

/** Center-front (or center-back) depth of each neckline. */
export const NECK_DEPTH = {
  crew: 52,
  high: 36,
  scoop: 120,
  v: 150,
  square: 112,
  back: 16,
} as const;

export type NecklineStyle = keyof typeof NECK_DEPTH;

/**
 * Concatenates path fragments that continue one another: each fragment after
 * the first starts with a move to the previous end point, which is dropped.
 */
export function chain(first: PathData, ...rest: PathData[]): PathData {
  const commands: Command[] = [...first];
  rest.forEach((fragment) => commands.push(...fragment.slice(1)));
  return commands;
}

/** Neckline from the center-front (or back) point up to the left HPS. */
export function neckline(style: NecklineStyle): PathData {
  const [hx, hy] = BODY.hps;
  const depth = NECK_DEPTH[style];
  switch (style) {
    case "crew":
      return pen(0, depth).curve(-38, depth, -66, 30, hx, hy).end();
    case "high":
      return pen(0, depth).curve(-36, depth, -64, 22, hx, hy).end();
    case "back":
      return pen(0, depth).curve(-40, depth, -64, 8, hx, hy).end();
    case "scoop":
      return pen(0, depth).curve(-48, depth, -72, 66, hx, hy).end();
    case "v":
      return pen(0, depth).quad(-34, 76, hx, hy).end();
    case "square":
      return pen(0, depth).line(-62, depth).line(hx, hy).end();
  }
}

/** Shoulder seam and armhole, from the HPS to the underarm. */
export function shoulderAndArmhole(): PathData {
  const [sx, sy] = BODY.shoulder;
  const [ux, uy] = BODY.underarm;
  return pen(...BODY.hps)
    .line(sx, sy)
    .curve(-182, 110, -168, 190, ux, uy)
    .end();
}

/** The armhole seam alone, as a line drawn over a sleeve. */
export function armholeSeam(): PathData {
  const [ux, uy] = BODY.underarm;
  return pen(...BODY.shoulder)
    .curve(-182, 110, -168, 190, ux, uy)
    .end();
}

/** Fitted side seam from the underarm to the natural waist, then the waist edge. */
export function fittedSideToWaist(): PathData {
  const [wx, wy] = BODY.waist;
  return pen(...BODY.underarm)
    .curve(-176, 300, wx, 350, wx, wy)
    .quad(-76, wy + 4, 0, wy + 4)
    .end();
}

/** Straight side seam from the underarm to a hem at `hemY`. */
export function straightSideToHem(hemY: number, hemX = -202): PathData {
  return pen(...BODY.underarm)
    .curve(-188, 360, hemX + 2, hemY - 160, hemX, hemY)
    .quad(hemX / 2, hemY + 6, 0, hemY + 6)
    .end();
}

/** Shirt-tail side and hem: higher at the sides, lower at center. */
export function shirtTailSide(hemY: number): PathData {
  return pen(...BODY.underarm)
    .curve(-190, 380, -204, hemY - 160, -204, hemY - 30)
    .curve(-190, hemY + 20, -120, hemY + 40, 0, hemY + 40)
    .end();
}

/** Rotates (degrees, clockwise on screen), optionally mirrors, then moves a path. */
export function placePath(
  path: PathData,
  { x = 0, y = 0, angle = 0, mirror = false }: Partial<PlaceOptions>,
): PathData {
  const radians = (angle * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return transformPath(path, ([px, py]) => {
    const mx = mirror ? -px : px;
    return [mx * cos - py * sin + x, mx * sin + py * cos + y];
  });
}

export interface PlaceOptions {
  x: number;
  y: number;
  angle: number;
  mirror: boolean;
}

/** Stretches a path horizontally around x = 0 (for bands of other widths). */
export function stretchX(path: PathData, factor: number): PathData {
  return scalePath(path, factor, 1);
}

/** Evenly spaced values between two numbers, ends excluded. */
export function between(from: number, to: number, count: number): number[] {
  return Array.from(
    { length: count },
    (_, index) => from + ((to - from) * (index + 1)) / (count + 1),
  );
}
