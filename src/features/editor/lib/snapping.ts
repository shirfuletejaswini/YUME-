/**
 * Pure geometry for snapping parts together. Kept free of Fabric imports so
 * it can be unit-tested in Node.
 */

export interface Vec {
  x: number;
  y: number;
}

/** Applies a 2D affine matrix [a, b, c, d, e, f] to a point. */
export function transformPoint(point: Vec, [a, b, c, d, e, f]: readonly number[]): Vec {
  return { x: a * point.x + c * point.y + e, y: b * point.x + d * point.y + f };
}

/** The on-screen angle (degrees) of a local direction after a transform. */
export function transformedAngle(angle: number, matrix: readonly number[]): number {
  const radians = (angle * Math.PI) / 180;
  const [a, b, c, d] = matrix;
  const dx = Math.cos(radians);
  const dy = Math.sin(radians);
  return (Math.atan2(b * dx + d * dy, a * dx + c * dy) * 180) / Math.PI;
}

/**
 * Normalizes an angle to (-90, 90]. Bands such as cuffs sit along a seam;
 * whether the seam runs left-to-right or right-to-left must not turn them
 * upside down.
 */
export function normalizeHalfTurn(angle: number): number {
  let result = ((angle % 360) + 360) % 360; // [0, 360)
  if (result > 180) result -= 360; // (-180, 180]
  if (result > 90) result -= 180;
  if (result <= -90) result += 180;
  return Object.is(result, -0) ? 0 : result;
}

export function distance(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Index of the closest point within `maxDistance`, or -1. */
export function findNearest(point: Vec, candidates: readonly Vec[], maxDistance: number) {
  let best = -1;
  let bestDistance = maxDistance;
  candidates.forEach((candidate, index) => {
    const d = distance(point, candidate);
    if (d <= bestDistance) {
      best = index;
      bestDistance = d;
    }
  });
  return best;
}

/** Horizontal stretch for bands that fit the width of the edge they snap to. */
export function widthRatio(anchorWidth?: number, attachWidth?: number): number {
  if (!anchorWidth || !attachWidth || anchorWidth <= 0 || attachWidth <= 0) return 1;
  return anchorWidth / attachWidth;
}
