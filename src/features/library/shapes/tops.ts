import {
  armholeSeam,
  between,
  BODY,
  chain,
  fittedSideToWaist,
  NECK_DEPTH,
  neckline,
  type NecklineStyle,
  shoulderAndArmhole,
  straightSideToHem,
} from "../geometry/body";
import {
  ellipse,
  type PathData,
  pen,
  polyline,
  rect,
  reversePath,
  symmetric,
  withMirror,
} from "../geometry/path";
import type { Anchor, Piece } from "../types";
import { anchorPair, fill, fold, seam, stitch } from "./pieces";

// -----------------------------------------------------------------------------
// Bodies
// -----------------------------------------------------------------------------

/**
 * The inside of the back neck, seen through a front neckline. Drawn first so
 * the body's neckline sits over it.
 */
export function insideBackNeck(style: NecklineStyle, region = "inside"): Piece {
  return fill(region, symmetric(chain(neckline("back"), reversePath(neckline(style)))));
}

/** Closed body outline: neckline, shoulder, armhole, then the given side and hem. */
export function bodyOutline(style: NecklineStyle, sideAndHem: PathData): PathData {
  return symmetric(chain(neckline(style), shoulderAndArmhole(), sideAndHem));
}

export function fittedBodiceOutline(style: NecklineStyle): PathData {
  return bodyOutline(style, fittedSideToWaist());
}

/** Princess seams from the armhole to the waist (front and back). */
export function princessSeams(bottomY = 406): Piece {
  return seam(withMirror(pen(-176, 150).curve(-120, 200, -86, 300, -84, bottomY).end()));
}

/** Bust darts for straight-cut garments. */
export function bustDarts(): Piece {
  return seam(
    withMirror(
      polyline([
        [-180, 290],
        [-118, 300],
      ]),
    ),
  );
}

/** Waist darts on the back of fitted garments. */
export function backDarts(top = 300, bottom = 520): Piece {
  return seam(
    withMirror(
      polyline([
        [-82, top],
        [-76, (top + bottom) / 2],
        [-82, bottom],
      ]),
    ),
  );
}

/** Anchors every top shares: neckline and both armholes. */
export function upperBodyAnchors(): Anchor[] {
  return [
    { type: "neckline", x: 0, y: 0 },
    ...anchorPair({
      type: "armhole",
      x: BODY.shoulder[0],
      y: BODY.shoulder[1],
      side: "left",
    }),
  ];
}

export function chestPocketAnchors(): Anchor[] {
  return anchorPair({ type: "pocket", x: -96, y: 168 });
}

export function hemAnchor(y: number, width: number): Anchor {
  return { type: "hem", x: 0, y, width };
}

/** Relaxed body with a straight hem (T-shirts, sweatshirts). */
export function relaxedBodyOutline(style: NecklineStyle, hemY: number): PathData {
  return bodyOutline(style, straightSideToHem(hemY));
}

export function hemStitch(hemY: number, halfWidth = 200): Piece {
  return stitch(
    withMirror(
      pen(-halfWidth + 1, hemY - 14)
        .quad(-halfWidth / 2, hemY - 8, 0, hemY - 8)
        .end(),
    ),
  );
}

// -----------------------------------------------------------------------------
// Sleeves (drawn for the viewer's left; attach at the shoulder point)
// -----------------------------------------------------------------------------

export type SleeveStyle =
  "short" | "cap" | "puff" | "three-quarter" | "long" | "bell" | "bishop";

/** Shared hidden return edge: tucks under the bodice from underarm to shoulder. */
const tuckUnder = (from: readonly [number, number]) =>
  pen(from[0], from[1])
    .curve(-150, 170, -160, 80, ...BODY.shoulder)
    .end();

const closePath = (path: PathData): PathData => [...path, { op: "Z" }];

/** Where a cuff sits on long sleeves: the hem midpoint and the hem's direction. */
export const LONG_SLEEVE_CUFF: Anchor = {
  type: "cuff",
  x: -325,
  y: 563,
  angle: 20,
  width: 100,
  side: "left",
};
const THREE_QUARTER_CUFF: Anchor = {
  type: "cuff",
  x: -274,
  y: 431,
  angle: 20,
  width: 110,
  side: "left",
};

export interface SleeveDrawing {
  pieces: Piece[];
  /** Where a cuff can attach, if the sleeve has a straight hem. */
  cuff?: Anchor;
}

/**
 * A sleeve. `hem: false` leaves out the hem stitching, for when a cuff is
 * drawn over the hem.
 */
export function sleeve(
  style: SleeveStyle,
  { region = "sleeve", band = "band", hem = true } = {},
): SleeveDrawing {
  const [sx, sy] = BODY.shoulder;
  switch (style) {
    case "short":
      return {
        pieces: [
          fill(
            region,
            closePath(
              chain(
                polyline([[sx, sy], [-296, 110], [-212, 232], BODY.underarm]),
                tuckUnder(BODY.underarm),
              ),
            ),
          ),
          ...(hem
            ? [
                stitch(
                  polyline([
                    [-287, 104],
                    [-203, 226],
                  ]),
                ),
              ]
            : []),
        ],
      };
    case "cap":
      return {
        pieces: [
          fill(
            region,
            closePath(
              chain(
                pen(sx, sy)
                  .curve(-226, 36, -262, 82, -262, 128)
                  .curve(-240, 140, -205, 150, -168, 156)
                  .end(),
                tuckUnder([-168, 156]),
              ),
            ),
          ),
          ...(hem
            ? [stitch(pen(-252, 122).curve(-232, 132, -204, 140, -176, 146).end())]
            : []),
        ],
      };
    case "puff":
      return {
        pieces: [
          fill(
            region,
            closePath(
              chain(
                pen(sx, sy)
                  .curve(-222, -8, -318, 30, -322, 128)
                  .curve(-324, 170, -306, 192, -292, 200)
                  .line(-212, 240)
                  .curve(-200, 236, -188, 230, ...BODY.underarm)
                  .end(),
                tuckUnder(BODY.underarm),
              ),
            ),
          ),
          fold(
            pen(-215, 20)
              .quad(-240, 110, -262, 206)
              .move(-252, 28)
              .quad(-288, 100, -284, 204)
              .move(-198, 60)
              .quad(-212, 140, -236, 222)
              .end(),
          ),
          fill(
            band,
            polyline([
              [-292, 200],
              [-212, 240],
              [-222, 260],
              [-302, 220],
              [-292, 200],
            ]),
          ),
        ],
      };
    case "three-quarter":
      return {
        pieces: [
          fill(
            region,
            closePath(
              chain(
                pen(sx, sy)
                  .curve(-234, 90, -300, 260, -326, 412)
                  .line(-222, 450)
                  .curve(-212, 360, -196, 290, ...BODY.underarm)
                  .end(),
                tuckUnder(BODY.underarm),
              ),
            ),
          ),
          ...(hem
            ? [
                stitch(
                  polyline([
                    [-322, 401],
                    [-218, 439],
                  ]),
                ),
              ]
            : []),
        ],
        cuff: THREE_QUARTER_CUFF,
      };
    case "long":
      return {
        pieces: [
          fill(
            region,
            closePath(
              chain(
                pen(sx, sy)
                  .curve(-236, 90, -330, 330, -372, 546)
                  .line(-278, 580)
                  .curve(-250, 440, -205, 300, ...BODY.underarm)
                  .end(),
                tuckUnder(BODY.underarm),
              ),
            ),
          ),
          seam(pen(-300, 420).quad(-318, 480, -326, 556).end()),
          ...(hem
            ? [
                stitch(
                  polyline([
                    [-368, 535],
                    [-274, 569],
                  ]),
                ),
              ]
            : []),
        ],
        cuff: LONG_SLEEVE_CUFF,
      };
    case "bell":
      return {
        pieces: [
          fill(
            region,
            closePath(
              chain(
                pen(sx, sy)
                  .curve(-236, 90, -320, 300, -404, 560)
                  .quad(-316, 614, -226, 596)
                  .curve(-226, 470, -205, 300, ...BODY.underarm)
                  .end(),
                tuckUnder(BODY.underarm),
              ),
            ),
          ),
          fold(
            pen(-300, 330)
              .quad(-340, 460, -352, 590)
              .move(-256, 360)
              .quad(-276, 480, -282, 600)
              .end(),
          ),
          ...(hem ? [stitch(pen(-396, 547).quad(-316, 598, -230, 582).end())] : []),
        ],
      };
    case "bishop":
      return {
        pieces: [
          fill(
            region,
            closePath(
              chain(
                pen(sx, sy)
                  .curve(-250, 100, -420, 350, -385, 520)
                  .quad(-378, 540, -372, 546)
                  .line(-278, 580)
                  .curve(-236, 520, -205, 320, ...BODY.underarm)
                  .end(),
                tuckUnder(BODY.underarm),
              ),
            ),
          ),
          fold(
            pen(-300, 420)
              .quad(-330, 500, -342, 552)
              .move(-262, 430)
              .quad(-290, 510, -305, 566)
              .end(),
          ),
          ...(hem
            ? [
                stitch(
                  polyline([
                    [-368, 535],
                    [-274, 569],
                  ]),
                ),
              ]
            : []),
        ],
        cuff: LONG_SLEEVE_CUFF,
      };
  }
}

/** The armhole seam drawn over sleeves on complete garments. */
export function armholeSeams(): Piece {
  return seam(withMirror(armholeSeam()));
}

// -----------------------------------------------------------------------------
// Collars and neck finishes (attach at the neckline anchor, x 0 y 0)
// -----------------------------------------------------------------------------

/** Ribbed or self-fabric band along a crew neckline (front view). */
export function crewNeckband(region = "neckband"): Piece[] {
  const band = symmetric(
    chain(
      neckline("crew"),
      pen(...BODY.hps)
        .line(-82, 6)
        .curve(-80, 40, -44, NECK_DEPTH.crew + 14, 0, NECK_DEPTH.crew + 14)
        .end(),
    ),
  );
  return [
    fill(region, band),
    stitch(withMirror(pen(-74, 6).curve(-70, 38, -40, 60, 0, 60).end())),
  ];
}

/** Neckband along the back neckline (back view). */
export function backNeckband(region = "neckband"): Piece[] {
  const band = symmetric(
    chain(
      neckline("back"),
      pen(...BODY.hps)
        .line(-80, 4)
        .curve(-66, 16, -42, 28, 0, 28)
        .end(),
    ),
  );
  return [fill(region, band)];
}

export function vNeckband(region = "neckband"): Piece[] {
  return [
    fill(
      region,
      symmetric(
        polyline([[0, NECK_DEPTH.v], BODY.hps, [-84, 4], [0, NECK_DEPTH.v + 24]]),
      ),
    ),
    seam(
      polyline([
        [0, NECK_DEPTH.v],
        [0, NECK_DEPTH.v + 24],
      ]),
    ),
  ];
}

/** Classic pointed shirt collar with a stand. */
export function shirtCollar(region = "collar"): Piece[] {
  const collar = symmetric(
    pen(0, -14)
      .curve(-42, -14, -78, -6, -84, 10)
      .line(-60, 100)
      .line(-10, 44)
      .line(0, 40)
      .end(),
  );
  return [
    fill(region, collar),
    seam(withMirror(pen(-68, 0).curve(-50, 12, -20, 18, 0, 18).end())),
    stitch(
      withMirror(
        polyline([
          [-77, 14],
          [-58, 90],
          [-14, 46],
        ]),
      ),
    ),
  ];
}

export function peterPanCollar(region = "collar"): Piece[] {
  const flap = pen(...BODY.hps)
    .curve(-66, 30, -38, 52, -4, 54)
    .curve(-6, 80, -24, 104, -48, 106)
    .curve(-90, 108, -112, 70, -104, 18)
    .quad(-90, 4, ...BODY.hps)
    .close();
  return [fill(region, withMirror(flap))];
}

/** Mandarin (band) collar: a stand with rounded fronts. */
export function mandarinCollar(region = "collar"): Piece[] {
  const back = symmetric(
    pen(0, -12)
      .curve(-40, -12, -62, -20, -66, -24)
      .line(...BODY.hps)
      .curve(-64, 8, -40, 16, 0, 16)
      .end(),
  );
  const front = pen(-4, 38)
    .curve(-38, 38, -64, 22, ...BODY.hps)
    .line(-66, -24)
    .curve(-60, -6, -36, 12, -8, 12)
    .quad(-2, 14, -3, 24)
    .close();
  return [
    fill(region, back),
    fill(region, withMirror(front)),
    stitch(withMirror(pen(-60, -8).curve(-52, 8, -34, 18, -9, 18).end())),
  ];
}

/** Tie bow at the center-front neck (pussy bow). */
export function neckBow(region = "bow"): Piece[] {
  const y = NECK_DEPTH.crew;
  const loop = pen(-8, y)
    .curve(-40, y - 32, -80, y - 12, -62, y + 20)
    .curve(-50, y + 36, -20, y + 18, -8, y + 10)
    .close();
  const tail = pen(-6, y + 14)
    .curve(-20, y + 68, -34, y + 118, -40, y + 148)
    .line(-20, y + 154)
    .curve(-14, y + 118, -6, y + 68, 0, y + 18)
    .close();
  return [
    fill(region, withMirror(tail)),
    fill(region, withMirror(loop)),
    fill(region, ellipse(0, y + 6, 13, 11)),
    fold(
      withMirror(
        pen(-14, y + 2)
          .quad(-36, y - 6, -52, y + 6)
          .end(),
      ),
    ),
  ];
}

// -----------------------------------------------------------------------------
// Cuffs (attach at the top center of the band; the band hangs downward)
// -----------------------------------------------------------------------------

export function ribCuff(region = "cuff"): Piece[] {
  const lines = between(-50, 50, 11).map(
    (x) =>
      [
        [x, 2],
        [x, 36],
      ] as const,
  );
  return [
    fill(region, rect(-50, -6, 100, 46, 4)),
    fold(lines.flatMap(([a, b]) => polyline([a, b]))),
  ];
}

export function shirtCuff(region = "cuff", buttonRegion = "buttons"): Piece[] {
  return [
    fill(region, rect(-52, -4, 104, 52, 6)),
    stitch(rect(-46, 2, 92, 40, 3)),
    fill(buttonRegion, ellipse(-30, 22, 6)),
  ];
}

export function ruffleCuff(region = "cuff"): Piece[] {
  const ruffle = pen(-48, -4)
    .line(48, -4)
    .line(72, 44)
    .quad(62, 58, 50, 48)
    .quad(38, 62, 26, 50)
    .quad(13, 63, 0, 51)
    .quad(-13, 63, -26, 50)
    .quad(-38, 62, -50, 48)
    .quad(-62, 58, -72, 44)
    .close();
  return [
    fill(region, ruffle),
    fold(pen(-24, 6).line(-34, 46).move(0, 6).line(0, 46).move(24, 6).line(34, 46).end()),
    stitch(
      polyline([
        [-46, 6],
        [46, 6],
      ]),
    ),
  ];
}
