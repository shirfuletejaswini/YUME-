/**
 * A tiny vector path model used to draw the garment library.
 *
 * Paths are kept as absolute commands (never SVG strings) so they can be
 * mirrored, moved and measured before they are turned into SVG path data.
 * Every drawing in the library is built with these helpers, which keeps
 * garments symmetric and lets complete garments reuse part geometry.
 */

export type Pt = readonly [number, number];

export type Command =
  | { op: "M"; p: Pt }
  | { op: "L"; p: Pt }
  | { op: "Q"; c: Pt; p: Pt }
  | { op: "C"; c1: Pt; c2: Pt; p: Pt }
  | { op: "Z" };

export type PathData = readonly Command[];

export interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Fluent builder: `pen(0, 0).line(10, 0).curve(...).close()`. */
export class PathBuilder {
  private readonly commands: Command[] = [];

  constructor(x: number, y: number) {
    this.commands.push({ op: "M", p: [x, y] });
  }

  line(x: number, y: number): this {
    this.commands.push({ op: "L", p: [x, y] });
    return this;
  }

  /** Quadratic curve through control point (cx, cy). */
  quad(cx: number, cy: number, x: number, y: number): this {
    this.commands.push({ op: "Q", c: [cx, cy], p: [x, y] });
    return this;
  }

  /** Cubic curve with control points (c1x, c1y) and (c2x, c2y). */
  curve(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): this {
    this.commands.push({ op: "C", c1: [c1x, c1y], c2: [c2x, c2y], p: [x, y] });
    return this;
  }

  /** Starts another sub-path (e.g. a second stitch line in the same path). */
  move(x: number, y: number): this {
    this.commands.push({ op: "M", p: [x, y] });
    return this;
  }

  close(): PathData {
    this.commands.push({ op: "Z" });
    return this.commands;
  }

  /** Ends an open path (lines, stitching). */
  end(): PathData {
    return this.commands;
  }
}

export const pen = (x: number, y: number) => new PathBuilder(x, y);

const mapPoint = (command: Command, fn: (p: Pt) => Pt): Command => {
  switch (command.op) {
    case "M":
    case "L":
      return { op: command.op, p: fn(command.p) };
    case "Q":
      return { op: "Q", c: fn(command.c), p: fn(command.p) };
    case "C":
      return { op: "C", c1: fn(command.c1), c2: fn(command.c2), p: fn(command.p) };
    case "Z":
      return command;
  }
};

/** Applies a point transform to every point of a path. */
export function transformPath(path: PathData, fn: (p: Pt) => Pt): PathData {
  return path.map((command) => mapPoint(command, fn));
}

export function translatePath(path: PathData, dx: number, dy: number): PathData {
  return transformPath(path, ([x, y]) => [x + dx, y + dy]);
}

/** Mirrors a path across the vertical line x = axis. */
export function mirrorPath(path: PathData, axis = 0): PathData {
  return transformPath(path, ([x, y]) => [2 * axis - x, y]);
}

/** Uniformly scales a path around the origin. */
export function scalePath(path: PathData, sx: number, sy = sx): PathData {
  return transformPath(path, ([x, y]) => [x * sx, y * sy]);
}

/**
 * Reverses an open, single sub-path so it runs from its last point to its
 * first. Curve control points are swapped so the shape is unchanged.
 */
export function reversePath(path: PathData): PathData {
  const [first, ...segments] = path;
  if (!first || first.op !== "M" || segments.some((s) => s.op === "M" || s.op === "Z")) {
    throw new Error("reversePath expects one open sub-path");
  }
  const points: Pt[] = [first.p];
  segments.forEach((segment) => {
    if (segment.op !== "Z") points.push(segment.p);
  });

  const reversed: Command[] = [{ op: "M", p: points[points.length - 1] }];
  for (let index = segments.length - 1; index >= 0; index--) {
    const segment = segments[index];
    const target = points[index];
    switch (segment.op) {
      case "L":
        reversed.push({ op: "L", p: target });
        break;
      case "Q":
        reversed.push({ op: "Q", c: segment.c, p: target });
        break;
      case "C":
        reversed.push({ op: "C", c1: segment.c2, c2: segment.c1, p: target });
        break;
    }
  }
  return reversed;
}

/**
 * Builds a closed, left–right symmetric outline from its left half. The half
 * must start and end on the axis (e.g. center-front neck to center-front hem).
 */
export function symmetric(half: PathData, axis = 0): PathData {
  const mirrored = reversePath(mirrorPath(half, axis));
  return [...half, ...mirrored.slice(1), { op: "Z" }];
}

/** A path plus its mirror image, as one path with two sub-paths. */
export function withMirror(path: PathData, axis = 0): PathData {
  return [...path, ...mirrorPath(path, axis)];
}

/** Joins several paths into one multi-sub-path path. */
export function joinPaths(...paths: PathData[]): PathData {
  return paths.flat();
}

const KAPPA = 0.5522847498;

/** Ellipse as four cubic curves (no arcs, so it can be transformed). */
export function ellipse(cx: number, cy: number, rx: number, ry = rx): PathData {
  const ox = rx * KAPPA;
  const oy = ry * KAPPA;
  return pen(cx - rx, cy)
    .curve(cx - rx, cy - oy, cx - ox, cy - ry, cx, cy - ry)
    .curve(cx + ox, cy - ry, cx + rx, cy - oy, cx + rx, cy)
    .curve(cx + rx, cy + oy, cx + ox, cy + ry, cx, cy + ry)
    .curve(cx - ox, cy + ry, cx - rx, cy + oy, cx - rx, cy)
    .close();
}

/** Rectangle with optional rounded corners. */
export function rect(x: number, y: number, width: number, height: number, radius = 0) {
  const r = Math.min(radius, width / 2, height / 2);
  if (r === 0) {
    return pen(x, y)
      .line(x + width, y)
      .line(x + width, y + height)
      .line(x, y + height)
      .close();
  }
  return pen(x + r, y)
    .line(x + width - r, y)
    .quad(x + width, y, x + width, y + r)
    .line(x + width, y + height - r)
    .quad(x + width, y + height, x + width - r, y + height)
    .line(x + r, y + height)
    .quad(x, y + height, x, y + height - r)
    .line(x, y + r)
    .quad(x, y, x + r, y)
    .close();
}

/** Open polyline through the given points. */
export function polyline(points: readonly Pt[]): PathData {
  const [first, ...rest] = points;
  const builder = pen(first[0], first[1]);
  rest.forEach(([x, y]) => builder.line(x, y));
  return builder.end();
}

const format = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};

const formatPoint = ([x, y]: Pt) => `${format(x)} ${format(y)}`;

/** Serializes a path to SVG path data. */
export function toSvgPath(path: PathData): string {
  return path
    .map((command) => {
      switch (command.op) {
        case "M":
        case "L":
          return `${command.op} ${formatPoint(command.p)}`;
        case "Q":
          return `Q ${formatPoint(command.c)} ${formatPoint(command.p)}`;
        case "C":
          return `C ${formatPoint(command.c1)} ${formatPoint(command.c2)} ${formatPoint(command.p)}`;
        case "Z":
          return "Z";
      }
    })
    .join(" ");
}

/**
 * Bounding box of all points, control points included. This can be slightly
 * larger than the drawn curve, which is fine for thumbnails and layout.
 */
export function pathBounds(paths: readonly PathData[]): Box {
  const box: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const add = ([x, y]: Pt) => {
    box.minX = Math.min(box.minX, x);
    box.minY = Math.min(box.minY, y);
    box.maxX = Math.max(box.maxX, x);
    box.maxY = Math.max(box.maxY, y);
  };
  paths.forEach((path) =>
    path.forEach((command) => {
      switch (command.op) {
        case "M":
        case "L":
          add(command.p);
          break;
        case "Q":
          add(command.c);
          add(command.p);
          break;
        case "C":
          add(command.c1);
          add(command.c2);
          add(command.p);
          break;
      }
    }),
  );
  return box;
}
