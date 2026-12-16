/**
 * Hit testing for the eraser: is a point close to a drawn stroke? Strokes are
 * Fabric path commands; curves are sampled into short straight segments.
 */
import type { Vec } from "./pen-path";

/** A Fabric path command, e.g. ["M", x, y] or ["Q", cx, cy, x, y]. */
export type PathCommand = readonly (string | number)[];

const CURVE_SAMPLES = 8;

function quadratic(p0: Vec, c: Vec, p1: Vec, t: number): Vec {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
  };
}

function cubic(p0: Vec, c1: Vec, c2: Vec, p1: Vec, t: number): Vec {
  const u = 1 - t;
  return {
    x: u ** 3 * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * p1.x,
    y: u ** 3 * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * p1.y,
  };
}

/**
 * Polylines approximating a path (one per sub-path). Handles the absolute
 * commands Fabric produces: M, L, Q, C and Z.
 */
export function flattenPath(commands: readonly PathCommand[]): Vec[][] {
  const lines: Vec[][] = [];
  let current: Vec[] = [];
  let pen: Vec = { x: 0, y: 0 };
  let start: Vec = pen;
  const n = (value: string | number | undefined) => Number(value ?? 0);

  for (const command of commands) {
    switch (String(command[0]).toUpperCase()) {
      case "M":
        if (current.length > 0) lines.push(current);
        pen = { x: n(command[1]), y: n(command[2]) };
        start = pen;
        current = [pen];
        break;
      case "L":
        pen = { x: n(command[1]), y: n(command[2]) };
        current.push(pen);
        break;
      case "Q": {
        const c = { x: n(command[1]), y: n(command[2]) };
        const end = { x: n(command[3]), y: n(command[4]) };
        for (let i = 1; i <= CURVE_SAMPLES; i++) {
          current.push(quadratic(pen, c, end, i / CURVE_SAMPLES));
        }
        pen = end;
        break;
      }
      case "C": {
        const c1 = { x: n(command[1]), y: n(command[2]) };
        const c2 = { x: n(command[3]), y: n(command[4]) };
        const end = { x: n(command[5]), y: n(command[6]) };
        for (let i = 1; i <= CURVE_SAMPLES; i++) {
          current.push(cubic(pen, c1, c2, end, i / CURVE_SAMPLES));
        }
        pen = end;
        break;
      }
      case "Z":
        current.push(start);
        pen = start;
        break;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

export function distanceToSegment(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Whether `point` is within `tolerance` of any of the polylines. */
export function isNearPolylines(
  point: Vec,
  lines: readonly Vec[][],
  tolerance: number,
): boolean {
  return lines.some((line) => {
    if (line.length === 1)
      return Math.hypot(point.x - line[0].x, point.y - line[0].y) <= tolerance;
    for (let index = 1; index < line.length; index++) {
      if (distanceToSegment(point, line[index - 1], line[index]) <= tolerance)
        return true;
    }
    return false;
  });
}

/** Points every `spacing` along a→b (inclusive), so fast eraser drags miss nothing. */
export function interpolate(a: Vec, b: Vec, spacing: number): Vec[] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(length / Math.max(spacing, 0.0001)));
  return Array.from({ length: steps + 1 }, (_, i) => ({
    x: a.x + ((b.x - a.x) * i) / steps,
    y: a.y + ((b.y - a.y) * i) / steps,
  }));
}
