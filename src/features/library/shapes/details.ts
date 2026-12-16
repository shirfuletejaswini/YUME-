import { between } from "../geometry/body";
import {
  ellipse,
  joinPaths,
  type PathData,
  pen,
  polyline,
  rect,
  symmetric,
  withMirror,
} from "../geometry/path";
import type { Piece } from "../types";
import { fill, fold, seam, stitch } from "./pieces";

/*
 * Details are drawn around their attach point at (0, 0): the top center of a
 * pocket, placket, band or trim. Garments place them with `placePieces`.
 */

// -----------------------------------------------------------------------------
// Pockets
// -----------------------------------------------------------------------------

export function patchPocket(region = "pocket"): Piece[] {
  const outline = pen(-48, 0)
    .line(48, 0)
    .line(48, 96)
    .quad(48, 110, 34, 110)
    .line(-34, 110)
    .quad(-48, 110, -48, 96)
    .close();
  const topstitch = pen(-42, 14)
    .line(-42, 94)
    .quad(-42, 104, -32, 104)
    .line(32, 104)
    .quad(42, 104, 42, 94)
    .line(42, 14)
    .end();
  return [
    fill(region, outline),
    stitch(topstitch),
    seam(
      polyline([
        [-48, 14],
        [48, 14],
      ]),
    ),
  ];
}

export function flapPocket(
  region = "pocket",
  flapRegion = "flap",
  buttonRegion = "buttons",
): Piece[] {
  return [
    ...patchPocket(region).filter((piece) => piece.kind === "fill"),
    stitch(
      polyline([
        [-42, 30],
        [-42, 104],
        [42, 104],
        [42, 30],
      ]),
    ),
    fill(
      flapRegion,
      polyline([
        [-52, -6],
        [52, -6],
        [52, 26],
        [0, 42],
        [-52, 26],
        [-52, -6],
      ]),
    ),
    stitch(
      polyline([
        [-46, 0],
        [-46, 22],
        [0, 35],
        [46, 22],
        [46, 0],
      ]),
    ),
    fill(buttonRegion, ellipse(0, 28, 6)),
  ];
}

export function weltPocket(region = "welt"): Piece[] {
  return [fill(region, rect(-56, 0, 112, 16, 2)), stitch(rect(-52, 3, 104, 10, 1))];
}

export function roundedPocket(region = "pocket"): Piece[] {
  return [
    fill(
      region,
      pen(-46, 0).line(46, 0).line(46, 60).curve(46, 104, -46, 104, -46, 60).close(),
    ),
    stitch(pen(-40, 12).line(-40, 60).curve(-40, 96, 40, 96, 40, 60).line(40, 12).end()),
    seam(
      polyline([
        [-46, 12],
        [46, 12],
      ]),
    ),
  ];
}

export function kangarooPocket(region = "pocket"): Piece[] {
  const outline = pen(-100, 0)
    .line(100, 0)
    .line(132, 110)
    .quad(136, 128, 116, 128)
    .line(-116, 128)
    .quad(-136, 128, -132, 110)
    .close();
  return [
    fill(region, outline),
    stitch(
      withMirror(
        polyline([
          [-94, 6],
          [-125, 112],
        ]),
      ),
    ),
    stitch(
      polyline([
        [-92, 6],
        [92, 6],
      ]),
    ),
  ];
}

export function jeansBackPocket(region = "pocket"): Piece[] {
  return [
    fill(
      region,
      polyline([
        [-54, 0],
        [54, 0],
        [50, 92],
        [0, 118],
        [-50, 92],
        [-54, 0],
      ]),
    ),
    stitch(
      polyline([
        [-48, 10],
        [-45, 88],
        [0, 110],
        [45, 88],
        [48, 10],
      ]),
    ),
    stitch(withMirror(pen(-34, 40).quad(-18, 70, 0, 52).end())),
  ];
}

// -----------------------------------------------------------------------------
// Closures
// -----------------------------------------------------------------------------

export function button(region = "buttons", cx = 0, cy = 0, r = 11): Piece[] {
  const hole = r * 0.18;
  const offset = r * 0.32;
  return [
    fill(region, ellipse(cx, cy, r)),
    seam(
      joinPaths(
        ellipse(cx - offset, cy - offset, hole),
        ellipse(cx + offset, cy - offset, hole),
        ellipse(cx - offset, cy + offset, hole),
        ellipse(cx + offset, cy + offset, hole),
      ),
    ),
  ];
}

/** Button placket: a strip at center front with evenly spaced buttons. */
export function buttonPlacket(
  length = 340,
  buttons = 5,
  { region = "placket", buttonRegion = "buttons", top = 0 } = {},
): Piece[] {
  const spacing = length / buttons;
  return [
    fill(region, rect(-18, top, 36, length)),
    stitch(
      withMirror(
        polyline([
          [-13, top + 4],
          [-13, top + length],
        ]),
      ),
    ),
    ...Array.from({ length: buttons }, (_, index) =>
      fill(buttonRegion, ellipse(0, top + spacing * (index + 0.5), 7)),
    ),
  ];
}

export function zipper(
  length = 320,
  { tape = "tape", pull = "pull", top = 0 } = {},
): Piece[] {
  const teeth: [number, number][] = [];
  for (let y = top + 8, flip = false; y <= top + length - 4; y += 6, flip = !flip) {
    teeth.push([flip ? 4 : -4, y]);
  }
  return [
    fill(tape, rect(-10, top, 20, length, 2)),
    seam(polyline(teeth)),
    fill(pull, rect(-7, top + 6, 14, 34, 5)),
    seam(ellipse(0, top + 32, 3)),
  ];
}

export function toggles(region = "toggles"): Piece[] {
  return [40, 130, 220].flatMap((y) => [
    seam(
      pen(-24, y)
        .quad(-40, y - 16, -54, y - 2)
        .move(24, y)
        .quad(40, y + 16, 54, y + 2)
        .end(),
    ),
    fill(region, rect(-28, y - 7, 56, 14, 7)),
  ]);
}

/** A free-standing bow, centered on the knot. */
export function bow(region = "bow"): Piece[] {
  const loop = pen(-8, -6)
    .curve(-44, -46, -96, -20, -74, 20)
    .curve(-60, 42, -24, 22, -8, 10)
    .close();
  const tail = pen(-6, 8)
    .curve(-22, 50, -40, 92, -48, 118)
    .line(-26, 126)
    .curve(-16, 92, -6, 50, 0, 14)
    .close();
  return [
    fill(region, withMirror(tail)),
    fill(region, withMirror(loop)),
    fill(region, ellipse(0, 0, 15, 13)),
    fold(withMirror(pen(-16, -6).quad(-42, -14, -60, 0).end())),
  ];
}

// -----------------------------------------------------------------------------
// Waist
// -----------------------------------------------------------------------------

/** A straight waistband of the given width, hanging down from y = top. */
export function waistband(
  width = 340,
  {
    region = "waistband",
    top = 0,
    height = 44,
    buttonRegion,
  }: {
    region?: string;
    top?: number;
    height?: number;
    buttonRegion?: string;
  } = {},
): Piece[] {
  const half = width / 2;
  return [
    fill(region, rect(-half, top, width, height, 2)),
    stitch(
      joinPaths(
        polyline([
          [-half + 4, top + 6],
          [half - 4, top + 6],
        ]),
        polyline([
          [-half + 4, top + height - 6],
          [half - 4, top + height - 6],
        ]),
      ),
    ),
    ...(buttonRegion ? [fill(buttonRegion, ellipse(0, top + height / 2, 8))] : []),
  ];
}

/** Belt loops for trouser and jeans waistbands. */
export function beltLoops(xs: number[], region: string, top = 398, height = 56): Piece[] {
  return [fill(region, joinPaths(...xs.map((x) => rect(x - 6, top, 12, height, 2))))];
}

export function belt(region = "belt", buckleRegion = "buckle"): Piece[] {
  return [
    fill(region, rect(-176, 8, 352, 30, 3)),
    stitch(
      withMirror(
        polyline([
          [-172, 13],
          [-28, 13],
        ]),
      ),
    ),
    seam(joinPaths(ellipse(60, 23, 3), ellipse(82, 23, 3), ellipse(104, 23, 3))),
    fill(buckleRegion, joinPaths(rect(-24, 2, 48, 42, 6), rect(-14, 10, 28, 26, 3))),
    seam(
      polyline([
        [-14, 23],
        [12, 23],
      ]),
    ),
  ];
}

export function drawstringWaist(region = "band"): Piece[] {
  return [
    fill(region, rect(-170, 0, 340, 40, 2)),
    fold(
      joinPaths(
        ...between(-170, 170, 16)
          .filter((x) => Math.abs(x) > 30)
          .map((x) =>
            polyline([
              [x, 6],
              [x + 2, 34],
            ]),
          ),
      ),
    ),
    seam(joinPaths(ellipse(-16, 20, 4), ellipse(16, 20, 4))),
    seam(pen(-16, 24).quad(-26, 80, -32, 132).move(16, 24).quad(24, 86, 38, 126).end()),
  ];
}

export function peplum(region = "peplum"): Piece[] {
  const outline = pen(-150, 0)
    .line(150, 0)
    .curve(184, 40, 214, 90, 236, 120)
    .quad(214, 134, 190, 122)
    .quad(160, 140, 128, 126)
    .quad(96, 142, 64, 128)
    .quad(32, 144, 0, 130)
    .quad(-32, 144, -64, 128)
    .quad(-96, 142, -128, 126)
    .quad(-160, 140, -190, 122)
    .quad(-214, 134, -236, 120)
    .curve(-214, 90, -184, 40, -150, 0)
    .close();
  return [
    fill(region, outline),
    fold(
      joinPaths(
        ...[-190, -128, -64, 0, 64, 128, 190].map((x) =>
          pen(x * 0.62, 6)
            .quad(x * 0.9, 60, x, 124)
            .end(),
        ),
      ),
    ),
  ];
}

// -----------------------------------------------------------------------------
// Bands and trims (attach at the top center; the top tucks under the hem)
// -----------------------------------------------------------------------------

/** Ribbed band (sweatshirt hems, cuffs, bomber collars). */
export function ribBand(
  width: number,
  { region = "ribbing", top = 0, height = 48 } = {},
): Piece[] {
  const half = width / 2;
  const count = Math.round(width / 10);
  return [
    fill(region, rect(-half, top, width, height, 3)),
    fold(
      joinPaths(
        ...between(-half, half, count).map((x) =>
          polyline([
            [x, top + 6],
            [x, top + height - 6],
          ]),
        ),
      ),
    ),
  ];
}

export function ruffleTrim(region = "trim"): Piece[] {
  const scallops: PathData = (() => {
    const builder = pen(-200, -8).line(200, -8).line(214, 60);
    const steps = 10;
    for (let index = 0; index < steps; index++) {
      const from = 214 - (428 * index) / steps;
      const to = 214 - (428 * (index + 1)) / steps;
      builder.quad((from + to) / 2, 80, to, 60);
    }
    return builder.close();
  })();
  return [
    fill(region, scallops),
    fold(
      joinPaths(
        ...between(-200, 200, 9).map((x) =>
          pen(x, 4)
            .quad(x * 1.03, 40, x * 1.06, 66)
            .end(),
        ),
      ),
    ),
  ];
}

export function fringeTrim(region = "trim"): Piece[] {
  return [
    fill(region, rect(-200, -6, 400, 20, 2)),
    fold(
      joinPaths(
        ...between(-198, 198, 49).map((x) =>
          polyline([
            [x, 14],
            [x, 84],
          ]),
        ),
      ),
    ),
    stitch(
      polyline([
        [-196, 6],
        [196, 6],
      ]),
    ),
  ];
}

export function scallopTrim(region = "lace"): Piece[] {
  const builder = pen(-200, -8).line(200, -8).line(200, 22);
  const steps = 10;
  for (let index = 0; index < steps; index++) {
    const from = 200 - (400 * index) / steps;
    const to = 200 - (400 * (index + 1)) / steps;
    builder.curve(from, 52, to, 52, to, 22);
  }
  return [
    fill(region, builder.close()),
    seam(
      joinPaths(
        ...Array.from({ length: steps }, (_, index) =>
          ellipse(200 - (400 * (index + 0.5)) / steps, 26, 5),
        ),
      ),
    ),
    seam(joinPaths(...between(-200, 200, 19).map((x) => ellipse(x, 6, 2.5)))),
  ];
}

/** A closed symmetric hem band of any shape (used by the garment builders). */
export function symmetricFill(region: string, half: PathData): Piece {
  return fill(region, symmetric(half));
}
