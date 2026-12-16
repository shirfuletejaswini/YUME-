import { LIBRARY_COLORS as C } from "./colors";
import {
  BODY,
  chain,
  NECK_DEPTH,
  shirtTailSide,
  straightSideToHem,
} from "./geometry/body";
import {
  joinPaths,
  type PathData,
  pen,
  polyline,
  rect,
  reversePath,
  symmetric,
  withMirror,
} from "./geometry/path";
import {
  beltLoops,
  buttonPlacket,
  flapPocket,
  jeansBackPocket,
  kangarooPocket,
  patchPocket,
  ribBand,
  waistband,
  weltPocket,
  zipper,
} from "./shapes/details";
import {
  anchorPair,
  bothSides,
  drawing,
  fill,
  fold,
  placePieces,
  seam,
  stitch,
} from "./shapes/pieces";
import {
  backDarts,
  backNeckband,
  bodyOutline,
  bustDarts,
  chestPocketAnchors,
  crewNeckband,
  fittedBodiceOutline,
  hemAnchor,
  hemStitch,
  insideBackNeck,
  LONG_SLEEVE_CUFF,
  mandarinCollar,
  princessSeams,
  relaxedBodyOutline,
  ribCuff,
  shirtCollar,
  shirtCuff,
  sleeve,
  type SleeveStyle,
  upperBodyAnchors,
} from "./shapes/tops";
import type { Anchor, GarmentAsset, Piece, RegionDefinition } from "./types";

const region = (id: string, label: string, color: string): RegionDefinition => ({
  id,
  label,
  color,
});

/** Both sleeves of a style, optionally with a cuff drawn over each hem. */
function sleeves(
  style: SleeveStyle,
  sleeveRegion: string,
  cuff?: (region: string) => Piece[],
  cuffRegion = sleeveRegion,
): Piece[] {
  const { pieces } = sleeve(style, { region: sleeveRegion, hem: !cuff });
  const cuffPieces = cuff
    ? placePieces(cuff(cuffRegion), {
        x: LONG_SLEEVE_CUFF.x,
        y: LONG_SLEEVE_CUFF.y,
        angle: LONG_SLEEVE_CUFF.angle,
      })
    : [];
  return bothSides([...pieces, ...cuffPieces]);
}

/** A concealed center-back zipper: a seam with a small pull at the top. */
function backZip(
  bottom: number,
  pullRegion: string,
  top: number = NECK_DEPTH.back,
): Piece[] {
  return [
    seam(
      polyline([
        [0, top],
        [0, bottom],
      ]),
    ),
    fill(pullRegion, rect(-5, top + 4, 10, 26, 4)),
  ];
}

const waistAnchor = (width: number): Anchor => ({
  type: "waistband",
  x: 0,
  y: 404,
  width,
});

// -----------------------------------------------------------------------------
// Tops
// -----------------------------------------------------------------------------

const tShirt: GarmentAsset = {
  type: "garment",
  id: "t-shirt",
  name: "T-shirt",
  category: "tops",
  regions: [
    region("body", "Body", C.ivory),
    region("sleeves", "Sleeves", C.ivory),
    region("neckband", "Neckband", C.ivory),
    region("inside", "Inside", C.inside),
  ],
  front: drawing(
    [
      insideBackNeck("crew"),
      ...sleeves("short", "sleeves"),
      fill("body", relaxedBodyOutline("crew", 646)),
      ...crewNeckband(),
      hemStitch(646, 202),
    ],
    [{ type: "neckline", x: 0, y: 0 }, ...chestPocketAnchors(), hemAnchor(652, 404)],
  ),
  back: drawing(
    [
      ...sleeves("short", "sleeves"),
      fill("body", relaxedBodyOutline("back", 646)),
      ...backNeckband(),
      hemStitch(646, 202),
    ],
    [hemAnchor(652, 404)],
  ),
};

const shirtBackCollar = (regionId: string): Piece[] => [
  fill(
    regionId,
    symmetric(
      pen(0, -14).curve(-42, -14, -78, -6, -84, 10).curve(-62, 30, -30, 40, 0, 40).end(),
    ),
  ),
];

const shirt: GarmentAsset = {
  type: "garment",
  id: "shirt",
  name: "Button-up shirt",
  category: "tops",
  regions: [
    region("body", "Body", C.ivory),
    region("sleeves", "Sleeves", C.ivory),
    region("collar", "Collar", C.ivory),
    region("cuffs", "Cuffs", C.ivory),
    region("buttons", "Buttons", C.button),
    region("inside", "Inside", C.inside),
  ],
  front: drawing(
    [
      insideBackNeck("high"),
      ...sleeves("long", "sleeves", (r) => shirtCuff(r, "buttons"), "cuffs"),
      fill("body", bodyOutline("high", shirtTailSide(640))),
      ...placePieces(patchPocket("body"), { x: 96, y: 150 }),
      ...buttonPlacket(640, 7, { region: "body", top: NECK_DEPTH.high }),
      ...shirtCollar("collar"),
    ],
    [{ type: "pocket", x: -96, y: 168 }],
  ),
  back: drawing([
    ...sleeves("long", "sleeves", (r) => shirtCuff(r, "buttons"), "cuffs"),
    fill("body", bodyOutline("back", shirtTailSide(640))),
    seam(
      withMirror(
        polyline([
          [-184, 92],
          [0, 98],
        ]),
      ),
    ),
    seam(
      withMirror(
        polyline([
          [-14, 98],
          [-14, 170],
        ]),
      ),
    ),
    ...shirtBackCollar("collar"),
  ]),
};

const tankNeck = (depth: number): PathData =>
  pen(0, depth)
    .curve(-50, depth, -80, depth * 0.43, -84, 0)
    .end();

const tankSide = (): PathData =>
  pen(-84, 0)
    .line(-130, 14)
    .curve(-138, 90, -170, 200, -196, 250)
    .curve(-200, 400, -204, 520, -206, 640)
    .quad(-103, 646, 0, 646)
    .end();

const tankBinding = (depth: number): Piece =>
  stitch(
    withMirror(
      joinPaths(
        pen(0, depth + 12)
          .curve(-56, depth + 12, -90, depth * 0.45, -94, 4)
          .end(),
        pen(-124, 24).curve(-131, 92, -160, 196, -182, 240).end(),
      ),
    ),
  );

const tankTop: GarmentAsset = {
  type: "garment",
  id: "tank-top",
  name: "Tank top",
  category: "tops",
  regions: [region("body", "Body", C.sage), region("inside", "Inside", C.inside)],
  front: drawing(
    [
      fill("inside", symmetric(chain(tankNeck(40), reversePath(tankNeck(140))))),
      fill("body", symmetric(chain(tankNeck(140), tankSide()))),
      tankBinding(140),
      hemStitch(646, 206),
    ],
    [hemAnchor(652, 412)],
  ),
  back: drawing(
    [
      fill("body", symmetric(chain(tankNeck(40), tankSide()))),
      tankBinding(40),
      hemStitch(646, 206),
    ],
    [hemAnchor(652, 412)],
  ),
};

const sweatshirtPieces = (neck: "crew" | "back", bodyRegion: string): Piece[] => [
  ...sleeves("long", "sleeves", ribCuff, "ribbing"),
  fill(bodyRegion, relaxedBodyOutline(neck, 600)),
  ...ribBand(404, { region: "ribbing", top: 600, height: 56 }),
];

const sweatshirt: GarmentAsset = {
  type: "garment",
  id: "sweatshirt",
  name: "Sweatshirt",
  category: "tops",
  regions: [
    region("body", "Body", C.oat),
    region("sleeves", "Sleeves", C.oat),
    region("ribbing", "Ribbing", C.oat),
    region("inside", "Inside", C.inside),
  ],
  front: drawing(
    [
      insideBackNeck("crew"),
      ...sweatshirtPieces("crew", "body"),
      ...crewNeckband("ribbing"),
    ],
    [
      { type: "neckline", x: 0, y: 0 },
      { type: "pocket", x: 0, y: 420 },
    ],
  ),
  back: drawing([...sweatshirtPieces("back", "body"), ...backNeckband("ribbing")]),
};

const hoodie: GarmentAsset = {
  type: "garment",
  id: "hoodie",
  name: "Hoodie",
  category: "tops",
  regions: [
    region("body", "Body", C.charcoal),
    region("sleeves", "Sleeves", C.charcoal),
    region("hood", "Hood", C.charcoal),
    region("lining", "Hood lining", C.oat),
    region("ribbing", "Ribbing", C.charcoal),
  ],
  front: drawing([
    fill(
      "hood",
      symmetric(
        pen(0, -196)
          .curve(-76, -196, -124, -130, -124, -50)
          .curve(-124, 10, -100, 40, -60, 62)
          .quad(-30, 74, 0, 78)
          .end(),
      ),
    ),
    fill(
      "lining",
      symmetric(
        pen(0, -160)
          .curve(-56, -160, -92, -100, -92, -40)
          .curve(-92, 20, -50, 56, 0, 64)
          .end(),
      ),
    ),
    ...sweatshirtPieces("crew", "body"),
    ...placePieces(kangarooPocket("body"), { x: 0, y: 400 }),
    seam(withMirror(pen(-24, 58).quad(-30, 130, -34, 200).end())),
    fill("ribbing", withMirror(rect(-38, 196, 8, 18, 3))),
  ]),
  back: drawing([
    ...sweatshirtPieces("back", "body"),
    fill(
      "hood",
      symmetric(
        pen(0, -196)
          .curve(-80, -196, -128, -120, -124, -40)
          .curve(-120, 20, -96, 44, -66, 50)
          .curve(-40, 60, -14, 100, 0, 120)
          .end(),
      ),
    ),
    seam(
      polyline([
        [0, -196],
        [0, 120],
      ]),
    ),
  ]),
};

// -----------------------------------------------------------------------------
// Outerwear
// -----------------------------------------------------------------------------

const mandarinBack = (regionId: string): Piece =>
  fill(
    regionId,
    symmetric(
      pen(0, -12)
        .curve(-40, -12, -62, -20, -66, -24)
        .line(...BODY.hps)
        .curve(-64, 8, -40, 16, 0, 16)
        .end(),
    ),
  );

const bomber: GarmentAsset = {
  type: "garment",
  id: "bomber-jacket",
  name: "Bomber jacket",
  category: "outerwear",
  regions: [
    region("shell", "Body", C.olive),
    region("sleeves", "Sleeves", C.olive),
    region("ribbing", "Ribbing", C.charcoal),
    region("zipper", "Zipper", C.brass),
    region("inside", "Inside", C.terracotta),
  ],
  front: drawing([
    insideBackNeck("crew"),
    ...sleeves("long", "sleeves", ribCuff, "ribbing"),
    fill("shell", bodyOutline("crew", straightSideToHem(500, -204))),
    ...bothSides(placePieces(weltPocket("shell"), { x: -118, y: 300, angle: -62 })),
    ...ribBand(408, { region: "ribbing", top: 500, height: 56 }),
    ...zipper(500, { tape: "zipper", pull: "zipper", top: 48 }),
    ...mandarinCollar("ribbing"),
  ]),
  back: drawing([
    ...sleeves("long", "sleeves", ribCuff, "ribbing"),
    fill("shell", bodyOutline("back", straightSideToHem(500, -204))),
    ...ribBand(408, { region: "ribbing", top: 500, height: 56 }),
    mandarinBack("ribbing"),
  ]),
};

const denimJacket: GarmentAsset = {
  type: "garment",
  id: "denim-jacket",
  name: "Denim jacket",
  category: "outerwear",
  stitchColor: C.copper,
  regions: [
    region("denim", "Denim", C.denim),
    region("buttons", "Buttons", C.brass),
    region("inside", "Inside", C.inside),
  ],
  front: drawing([
    insideBackNeck("high"),
    ...sleeves("long", "denim", (r) => shirtCuff(r, "buttons"), "denim"),
    fill("denim", bodyOutline("high", straightSideToHem(476, -198))),
    seam(withMirror(pen(-183, 118).quad(-100, 124, -20, 132).end())),
    seam(
      withMirror(
        polyline([
          [-104, 128],
          [-108, 476],
        ]),
      ),
    ),
    stitch(
      withMirror(
        polyline([
          [-98, 130],
          [-102, 474],
        ]),
      ),
    ),
    ...bothSides(
      placePieces(flapPocket("denim", "denim", "buttons"), { x: -96, y: 150 }),
    ),
    ...waistband(396, { region: "denim", top: 476, height: 46 }),
    ...buttonPlacket(486, 6, { region: "denim", top: NECK_DEPTH.high }),
    ...shirtCollar("denim"),
  ]),
  back: drawing([
    ...sleeves("long", "denim", (r) => shirtCuff(r, "buttons"), "denim"),
    fill("denim", bodyOutline("back", straightSideToHem(476, -198))),
    seam(
      withMirror(
        polyline([
          [-183, 140],
          [0, 176],
        ]),
      ),
    ),
    stitch(
      withMirror(
        polyline([
          [-182, 147],
          [0, 183],
        ]),
      ),
    ),
    seam(
      withMirror(
        polyline([
          [-110, 162],
          [-110, 476],
        ]),
      ),
    ),
    ...waistband(396, { region: "denim", top: 476, height: 46 }),
    ...shirtBackCollar("denim"),
  ]),
};

// -----------------------------------------------------------------------------
// Dresses
// -----------------------------------------------------------------------------

const aLineDressSide = (): PathData =>
  pen(...BODY.underarm)
    .curve(-176, 300, -150, 350, -150, 404)
    .curve(-160, 480, -260, 900, -290, 1010)
    .quad(-150, 1024, 0, 1024)
    .end();

const aLinePrincess = (): Piece =>
  seam(
    withMirror(
      pen(-176, 150)
        .curve(-120, 200, -86, 300, -84, 406)
        .curve(-82, 520, -130, 820, -150, 1018)
        .end(),
    ),
  );

const aLineHem = (): Piece =>
  stitch(withMirror(pen(-286, 996).quad(-150, 1010, 0, 1010).end()));

const aLineDress: GarmentAsset = {
  type: "garment",
  id: "a-line-dress",
  name: "A-line dress",
  category: "dresses",
  regions: [
    region("dress", "Dress", C.terracotta),
    region("inside", "Inside", C.inside),
    region("zipper", "Zipper pull", C.brass),
  ],
  front: drawing(
    [
      insideBackNeck("scoop"),
      fill("dress", bodyOutline("scoop", aLineDressSide())),
      aLinePrincess(),
      aLineHem(),
    ],
    [...upperBodyAnchors(), waistAnchor(300), hemAnchor(1024, 580)],
  ),
  back: drawing(
    [
      fill("dress", bodyOutline("back", aLineDressSide())),
      aLinePrincess(),
      aLineHem(),
      ...backZip(440, "zipper"),
    ],
    [hemAnchor(1024, 580)],
  ),
};

const flareSkirt = (regionId: string): Piece[] => [
  fill(
    regionId,
    symmetric(
      pen(0, 400)
        .line(-150, 400)
        .curve(-200, 520, -300, 820, -332, 940)
        .quad(-166, 972, 0, 972)
        .end(),
    ),
  ),
  fold(
    withMirror(
      joinPaths(
        pen(-56, 420).quad(-76, 700, -92, 966).end(),
        pen(-118, 416).quad(-170, 700, -214, 950).end(),
      ),
    ),
  ),
  fold(
    polyline([
      [0, 430],
      [0, 966],
    ]),
  ),
  stitch(withMirror(pen(-328, 928).quad(-166, 958, 0, 958).end())),
];

const fitAndFlare: GarmentAsset = {
  type: "garment",
  id: "fit-and-flare-dress",
  name: "Fit & flare dress",
  category: "dresses",
  regions: [
    region("bodice", "Bodice", C.blush),
    region("skirt", "Skirt", C.blush),
    region("sleeves", "Sleeves", C.blush),
    region("inside", "Inside", C.inside),
    region("zipper", "Zipper pull", C.brass),
  ],
  front: drawing(
    [
      ...flareSkirt("skirt"),
      insideBackNeck("v"),
      ...sleeves("cap", "sleeves"),
      fill("bodice", fittedBodiceOutline("v")),
      princessSeams(),
    ],
    [waistAnchor(300), hemAnchor(972, 664)],
  ),
  back: drawing(
    [
      ...flareSkirt("skirt"),
      ...sleeves("cap", "sleeves"),
      fill("bodice", fittedBodiceOutline("back")),
      princessSeams(),
      ...backZip(560, "zipper"),
    ],
    [waistAnchor(300)],
  ),
};

const shiftSide = (): PathData =>
  pen(...BODY.underarm)
    .curve(-180, 330, -196, 560, -214, 980)
    .quad(-107, 986, 0, 986)
    .end();

const shiftDress: GarmentAsset = {
  type: "garment",
  id: "shift-dress",
  name: "Shift dress",
  category: "dresses",
  regions: [
    region("dress", "Dress", C.navy),
    region("sleeves", "Sleeves", C.navy),
    region("inside", "Inside", C.inside),
    region("zipper", "Zipper pull", C.brass),
  ],
  front: drawing(
    [
      insideBackNeck("crew"),
      ...sleeves("short", "sleeves"),
      fill("dress", bodyOutline("crew", shiftSide())),
      bustDarts(),
      hemStitch(980, 214),
    ],
    [
      { type: "neckline", x: 0, y: 0 },
      ...anchorPair({ type: "pocket", x: -110, y: 560 }),
      hemAnchor(986, 428),
    ],
  ),
  back: drawing([
    ...sleeves("short", "sleeves"),
    fill("dress", bodyOutline("back", shiftSide())),
    backDarts(300, 560),
    hemStitch(980, 214),
    ...backZip(480, "zipper"),
  ]),
};

// -----------------------------------------------------------------------------
// Skirts (waist at y = 404, so they line up with bodices)
// -----------------------------------------------------------------------------

const skirtWaistband = (): Piece[] =>
  waistband(304, { region: "waistband", top: 404, height: 44 });

function skirt(
  id: string,
  name: string,
  color: string,
  half: PathData,
  hem: { y: number; width: number },
  front: Piece[],
  back: Piece[],
): GarmentAsset {
  const body = fill("skirt", symmetric(half));
  return {
    type: "garment",
    id,
    name,
    category: "skirts",
    attach: { type: "bodice-waist", x: 0, y: 404 },
    regions: [
      region("skirt", "Skirt", color),
      region("waistband", "Waistband", color),
      region("zipper", "Zipper pull", C.brass),
    ],
    front: drawing(
      [body, ...front, ...skirtWaistband()],
      [
        waistAnchor(304),
        ...anchorPair({ type: "pocket", x: -96, y: 470 }),
        hemAnchor(hem.y, hem.width),
      ],
    ),
    back: drawing(
      [body, ...back, ...skirtWaistband(), ...backZip(620, "zipper", 404)],
      [waistAnchor(304), hemAnchor(hem.y, hem.width)],
    ),
  };
}

const aLineSkirt = skirt(
  "a-line-skirt",
  "A-line skirt",
  C.camel,
  pen(0, 446).line(-153, 446).line(-266, 940).quad(-134, 948, 0, 948).end(),
  { y: 948, width: 532 },
  [stitch(withMirror(pen(-262, 926).quad(-130, 934, 0, 934).end()))],
  [stitch(withMirror(pen(-262, 926).quad(-130, 934, 0, 934).end()))],
);

const pencilSkirt = skirt(
  "pencil-skirt",
  "Pencil skirt",
  C.charcoal,
  pen(0, 446)
    .line(-153, 446)
    .curve(-190, 560, -196, 640, -190, 760)
    .line(-176, 900)
    .quad(-90, 904, 0, 904)
    .end(),
  { y: 904, width: 352 },
  [
    seam(
      withMirror(
        polyline([
          [-80, 448],
          [-76, 540],
        ]),
      ),
    ),
    stitch(
      withMirror(
        polyline([
          [-174, 888],
          [0, 890],
        ]),
      ),
    ),
  ],
  [
    seam(
      withMirror(
        polyline([
          [-80, 448],
          [-76, 540],
        ]),
      ),
    ),
    seam(
      polyline([
        [0, 620],
        [0, 820],
        [-10, 828],
        [-10, 904],
      ]),
    ),
    stitch(
      withMirror(
        polyline([
          [-174, 888],
          [-12, 890],
        ]),
      ),
    ),
  ],
);

const pleats = (): Piece =>
  fold(
    withMirror(
      joinPaths(
        ...[1, 2, 3, 4, 5, 6].map((step) =>
          polyline([
            [(-153 * step) / 7, 448],
            [(-250 * step) / 7, 1002 + step],
          ]),
        ),
      ),
    ),
  );

const pleatedSkirt = skirt(
  "pleated-skirt",
  "Pleated midi skirt",
  C.plum,
  pen(0, 446).line(-153, 446).line(-250, 1000).quad(-125, 1008, 0, 1008).end(),
  { y: 1008, width: 500 },
  [
    pleats(),
    fold(
      polyline([
        [0, 448],
        [0, 1006],
      ]),
    ),
  ],
  [pleats()],
);

// -----------------------------------------------------------------------------
// Bottoms
// -----------------------------------------------------------------------------

const trouserOutline = (): PathData =>
  symmetric(
    pen(0, 446)
      .line(-160, 446)
      .curve(-196, 560, -200, 640, -198, 760)
      .line(-178, 1290)
      .line(-48, 1290)
      .line(-8, 700)
      .quad(0, 680, 0, 672)
      .end(),
  );

const fly = (): Piece[] => [
  seam(
    polyline([
      [0, 448],
      [0, 672],
    ]),
  ),
  stitch(pen(-30, 450).line(-30, 590).quad(-30, 622, 0, 640).end()),
];

const trousers: GarmentAsset = {
  type: "garment",
  id: "trousers",
  name: "Straight trousers",
  category: "bottoms",
  attach: { type: "bodice-waist", x: 0, y: 404 },
  regions: [
    region("trousers", "Trousers", C.oat),
    region("waistband", "Waistband", C.oat),
    region("buttons", "Button", C.button),
  ],
  front: drawing(
    [
      fill("trousers", trouserOutline()),
      ...fly(),
      seam(
        withMirror(
          polyline([
            [-112, 448],
            [-180, 566],
          ]),
        ),
      ),
      fold(
        withMirror(
          polyline([
            [-112, 700],
            [-112, 1286],
          ]),
        ),
      ),
      stitch(
        withMirror(
          polyline([
            [-177, 1276],
            [-49, 1276],
          ]),
        ),
      ),
      ...waistband(320, {
        region: "waistband",
        top: 404,
        height: 44,
        buttonRegion: "buttons",
      }),
      ...beltLoops([-128, 128], "waistband"),
    ],
    [waistAnchor(320)],
  ),
  back: drawing(
    [
      fill("trousers", trouserOutline()),
      seam(
        polyline([
          [0, 448],
          [0, 672],
        ]),
      ),
      seam(
        withMirror(
          joinPaths(
            rect(-130, 500, 76, 10, 2),
            polyline([
              [-92, 448],
              [-90, 490],
            ]),
          ),
        ),
      ),
      fold(
        withMirror(
          polyline([
            [-112, 700],
            [-112, 1286],
          ]),
        ),
      ),
      stitch(
        withMirror(
          polyline([
            [-177, 1276],
            [-49, 1276],
          ]),
        ),
      ),
      ...waistband(320, { region: "waistband", top: 404, height: 44 }),
      ...beltLoops([-128, 0, 128], "waistband"),
    ],
    [waistAnchor(320), ...anchorPair({ type: "pocket", x: -92, y: 520 })],
  ),
};

const jeansOutline = (): PathData =>
  symmetric(
    pen(0, 446)
      .line(-158, 446)
      .curve(-194, 560, -198, 640, -190, 760)
      .line(-150, 1290)
      .line(-50, 1290)
      .line(-10, 700)
      .quad(0, 680, 0, 672)
      .end(),
  );

const jeansHem = (): Piece[] => [
  stitch(
    withMirror(
      joinPaths(
        polyline([
          [-149, 1274],
          [-51, 1274],
        ]),
        polyline([
          [-149, 1280],
          [-51, 1280],
        ]),
      ),
    ),
  ),
  stitch(
    withMirror(
      polyline([
        [-46, 1270],
        [-12, 716],
      ]),
    ),
  ),
];

const jeans: GarmentAsset = {
  type: "garment",
  id: "jeans",
  name: "Five-pocket jeans",
  category: "bottoms",
  stitchColor: C.copper,
  attach: { type: "bodice-waist", x: 0, y: 404 },
  regions: [
    region("denim", "Denim", C.denim),
    region("buttons", "Button & rivets", C.brass),
  ],
  front: drawing(
    [
      fill("denim", jeansOutline()),
      ...fly(),
      stitch(pen(-24, 450).line(-24, 590).quad(-24, 616, 0, 632).end()),
      seam(withMirror(pen(-106, 448).quad(-106, 530, -180, 540).end())),
      stitch(withMirror(pen(-98, 448).quad(-98, 538, -182, 548).end())),
      stitch(rect(-160, 464, 36, 40, 2)),
      fill(
        "buttons",
        withMirror(joinPaths(rect(-110, 450, 6, 6, 3), rect(-184, 538, 6, 6, 3))),
      ),
      ...jeansHem(),
      ...waistband(316, {
        region: "denim",
        top: 404,
        height: 44,
        buttonRegion: "buttons",
      }),
      ...beltLoops([-150, -60, 60, 150], "denim"),
    ],
    [waistAnchor(316)],
  ),
  back: drawing(
    [
      fill("denim", jeansOutline()),
      seam(
        polyline([
          [0, 448],
          [0, 672],
        ]),
      ),
      stitch(
        polyline([
          [6, 520],
          [6, 668],
        ]),
      ),
      seam(
        withMirror(
          polyline([
            [-162, 476],
            [0, 520],
          ]),
        ),
      ),
      stitch(
        withMirror(
          polyline([
            [-162, 484],
            [-4, 526],
          ]),
        ),
      ),
      ...bothSides(placePieces(jeansBackPocket("denim"), { x: -92, y: 546 })),
      ...jeansHem(),
      ...waistband(316, { region: "denim", top: 404, height: 44 }),
      ...beltLoops([-150, -60, 0, 60, 150], "denim"),
    ],
    [waistAnchor(316)],
  ),
};

const shortsOutline = (): PathData =>
  symmetric(
    pen(0, 446)
      .line(-160, 446)
      .curve(-196, 560, -202, 640, -212, 756)
      .line(-52, 776)
      .line(-8, 700)
      .quad(0, 680, 0, 672)
      .end(),
  );

const shortsCuffs = (): Piece =>
  fill(
    "cuffs",
    withMirror(
      polyline([
        [-209, 726],
        [-54, 746],
        [-52, 778],
        [-213, 758],
        [-209, 726],
      ]),
    ),
  );

const shorts: GarmentAsset = {
  type: "garment",
  id: "shorts",
  name: "Turn-up shorts",
  category: "bottoms",
  attach: { type: "bodice-waist", x: 0, y: 404 },
  regions: [
    region("shorts", "Shorts", C.sage),
    region("cuffs", "Turn-ups", C.sage),
    region("waistband", "Waistband", C.sage),
    region("buttons", "Button", C.button),
  ],
  front: drawing(
    [
      fill("shorts", shortsOutline()),
      ...fly(),
      seam(
        withMirror(
          polyline([
            [-112, 448],
            [-180, 566],
          ]),
        ),
      ),
      shortsCuffs(),
      ...waistband(320, {
        region: "waistband",
        top: 404,
        height: 44,
        buttonRegion: "buttons",
      }),
      ...beltLoops([-128, 128], "waistband"),
    ],
    [waistAnchor(320)],
  ),
  back: drawing(
    [
      fill("shorts", shortsOutline()),
      seam(
        polyline([
          [0, 448],
          [0, 672],
        ]),
      ),
      seam(withMirror(rect(-130, 500, 76, 10, 2))),
      shortsCuffs(),
      ...waistband(320, { region: "waistband", top: 404, height: 44 }),
      ...beltLoops([-128, 0, 128], "waistband"),
    ],
    [waistAnchor(320), ...anchorPair({ type: "pocket", x: -92, y: 520 })],
  ),
};

/** The starter garment templates, in catalog order. */
export const GARMENTS: GarmentAsset[] = [
  tShirt,
  shirt,
  tankTop,
  sweatshirt,
  hoodie,
  bomber,
  denimJacket,
  aLineDress,
  fitAndFlare,
  shiftDress,
  aLineSkirt,
  pencilSkirt,
  pleatedSkirt,
  trousers,
  jeans,
  shorts,
];
