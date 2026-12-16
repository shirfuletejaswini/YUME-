import { LIBRARY_COLORS as C } from "./colors";
import { NECK_DEPTH, type NecklineStyle } from "./geometry/body";
import {
  belt,
  bow,
  button,
  buttonPlacket,
  drawstringWaist,
  flapPocket,
  fringeTrim,
  jeansBackPocket,
  kangarooPocket,
  patchPocket,
  peplum,
  ribBand,
  roundedPocket,
  ruffleTrim,
  scallopTrim,
  toggles,
  waistband,
  weltPocket,
  zipper,
} from "./shapes/details";
import { drawing } from "./shapes/pieces";
import {
  chestPocketAnchors,
  crewNeckband,
  fittedBodiceOutline,
  hemAnchor,
  hemStitch,
  insideBackNeck,
  mandarinCollar,
  neckBow,
  peterPanCollar,
  princessSeams,
  relaxedBodyOutline,
  ribCuff,
  ruffleCuff,
  shirtCollar,
  shirtCuff,
  sleeve,
  type SleeveStyle,
  upperBodyAnchors,
  vNeckband,
} from "./shapes/tops";
import { fill } from "./shapes/pieces";
import type {
  AttachPoint,
  Drawing,
  PartAsset,
  PartCategory,
  RegionDefinition,
} from "./types";

const region = (id: string, label: string, color: string): RegionDefinition => ({
  id,
  label,
  color,
});

function part(
  category: PartCategory,
  id: string,
  name: string,
  regions: RegionDefinition[],
  partDrawing: Drawing,
  options: { attach?: AttachPoint; handed?: boolean; paired?: boolean } = {},
): PartAsset {
  return { type: "part", category, id, name, regions, drawing: partDrawing, ...options };
}

// -----------------------------------------------------------------------------
// Bodices
// -----------------------------------------------------------------------------

function fittedBodice(
  id: string,
  name: string,
  neck: NecklineStyle,
  color: string,
): PartAsset {
  return part(
    "bodices",
    id,
    name,
    [region("bodice", "Bodice", color), region("inside", "Inside", C.inside)],
    drawing(
      [insideBackNeck(neck), fill("bodice", fittedBodiceOutline(neck)), princessSeams()],
      [
        ...upperBodyAnchors(),
        { type: "bodice-waist", x: 0, y: 404 },
        { type: "waistband", x: 0, y: 404, width: 300 },
        { type: "placket", x: 0, y: NECK_DEPTH[neck] },
      ],
    ),
  );
}

const bodices: PartAsset[] = [
  fittedBodice("fitted-bodice", "Fitted bodice", "crew", C.ivory),
  fittedBodice("v-neck-bodice", "V-neck bodice", "v", C.blush),
  fittedBodice("square-neck-bodice", "Square-neck bodice", "square", C.sage),
  part(
    "bodices",
    "relaxed-body",
    "Relaxed top",
    [region("body", "Body", C.oat), region("inside", "Inside", C.inside)],
    drawing(
      [
        insideBackNeck("crew"),
        fill("body", relaxedBodyOutline("crew", 646)),
        hemStitch(646, 202),
      ],
      [
        ...upperBodyAnchors(),
        { type: "placket", x: 0, y: NECK_DEPTH.crew },
        ...chestPocketAnchors(),
        hemAnchor(652, 404),
      ],
    ),
  ),
];

// -----------------------------------------------------------------------------
// Sleeves (drawn for the left armhole, mirrored on the right)
// -----------------------------------------------------------------------------

const SLEEVE_ATTACH: AttachPoint = { type: "armhole", x: -188, y: 34 };

function sleevePart(id: string, name: string, style: SleeveStyle): PartAsset {
  const { pieces, cuff } = sleeve(style);
  const regions = [region("sleeve", "Sleeve", C.ivory)];
  if (style === "puff") regions.push(region("band", "Band", C.ivory));
  return part("sleeves", id, name, regions, drawing(pieces, cuff ? [cuff] : []), {
    attach: SLEEVE_ATTACH,
    handed: true,
    paired: true,
  });
}

const sleeves: PartAsset[] = [
  sleevePart("short-sleeve", "Short sleeve", "short"),
  sleevePart("cap-sleeve", "Cap sleeve", "cap"),
  sleevePart("puff-sleeve", "Puff sleeve", "puff"),
  sleevePart("three-quarter-sleeve", "Three-quarter sleeve", "three-quarter"),
  sleevePart("long-sleeve", "Long sleeve", "long"),
  sleevePart("bell-sleeve", "Bell sleeve", "bell"),
  sleevePart("bishop-sleeve", "Bishop sleeve", "bishop"),
];

// -----------------------------------------------------------------------------
// Collars and necklines
// -----------------------------------------------------------------------------

const NECKLINE_ATTACH: AttachPoint = { type: "neckline", x: 0, y: 0 };

const collars: PartAsset[] = [
  part(
    "collars",
    "crew-neckband",
    "Crew neckband",
    [region("neckband", "Neckband", C.ivory)],
    drawing(crewNeckband()),
    { attach: NECKLINE_ATTACH },
  ),
  part(
    "collars",
    "v-neckband",
    "V-neckband",
    [region("neckband", "Neckband", C.ivory)],
    drawing(vNeckband()),
    { attach: NECKLINE_ATTACH },
  ),
  part(
    "collars",
    "shirt-collar",
    "Shirt collar",
    [region("collar", "Collar", C.ivory)],
    drawing(shirtCollar()),
    { attach: NECKLINE_ATTACH },
  ),
  part(
    "collars",
    "peter-pan-collar",
    "Peter Pan collar",
    [region("collar", "Collar", C.ivory)],
    drawing(peterPanCollar()),
    { attach: NECKLINE_ATTACH },
  ),
  part(
    "collars",
    "mandarin-collar",
    "Mandarin collar",
    [region("collar", "Collar", C.ivory)],
    drawing(mandarinCollar()),
    { attach: NECKLINE_ATTACH },
  ),
  part(
    "collars",
    "neck-bow",
    "Neck bow",
    [region("bow", "Bow", C.rose)],
    drawing(neckBow()),
    { attach: NECKLINE_ATTACH },
  ),
];

// -----------------------------------------------------------------------------
// Cuffs (snap onto long and three-quarter sleeve hems)
// -----------------------------------------------------------------------------

const CUFF_ATTACH: AttachPoint = { type: "cuff", x: 0, y: 0, angle: 0, width: 100 };

const cuffs: PartAsset[] = [
  part(
    "cuffs",
    "rib-cuff",
    "Rib cuff",
    [region("cuff", "Cuff", C.ivory)],
    drawing(ribCuff()),
    { attach: CUFF_ATTACH, paired: true },
  ),
  part(
    "cuffs",
    "shirt-cuff",
    "Button cuff",
    [region("cuff", "Cuff", C.ivory), region("buttons", "Button", C.button)],
    drawing(shirtCuff()),
    { attach: CUFF_ATTACH, paired: true },
  ),
  part(
    "cuffs",
    "ruffle-cuff",
    "Ruffle cuff",
    [region("cuff", "Ruffle", C.ivory)],
    drawing(ruffleCuff()),
    { attach: CUFF_ATTACH, paired: true },
  ),
];

// -----------------------------------------------------------------------------
// Pockets
// -----------------------------------------------------------------------------

const POCKET_ATTACH: AttachPoint = { type: "pocket", x: 0, y: 0 };

const pockets: PartAsset[] = [
  part(
    "pockets",
    "patch-pocket",
    "Patch pocket",
    [region("pocket", "Pocket", C.ivory)],
    drawing(patchPocket()),
    { attach: POCKET_ATTACH },
  ),
  part(
    "pockets",
    "flap-pocket",
    "Flap pocket",
    [
      region("pocket", "Pocket", C.ivory),
      region("flap", "Flap", C.ivory),
      region("buttons", "Button", C.button),
    ],
    drawing(flapPocket()),
    { attach: POCKET_ATTACH },
  ),
  part(
    "pockets",
    "welt-pocket",
    "Welt pocket",
    [region("welt", "Welt", C.ivory)],
    drawing(weltPocket()),
    { attach: POCKET_ATTACH },
  ),
  part(
    "pockets",
    "rounded-pocket",
    "Rounded pocket",
    [region("pocket", "Pocket", C.ivory)],
    drawing(roundedPocket()),
    { attach: POCKET_ATTACH },
  ),
  part(
    "pockets",
    "kangaroo-pocket",
    "Kangaroo pocket",
    [region("pocket", "Pocket", C.ivory)],
    drawing(kangarooPocket()),
    { attach: POCKET_ATTACH },
  ),
  part(
    "pockets",
    "jeans-pocket",
    "Jeans back pocket",
    [region("pocket", "Pocket", C.denim)],
    drawing(jeansBackPocket()),
    { attach: POCKET_ATTACH },
  ),
];

// -----------------------------------------------------------------------------
// Closures
// -----------------------------------------------------------------------------

const PLACKET_ATTACH: AttachPoint = { type: "placket", x: 0, y: 0 };

const closures: PartAsset[] = [
  part(
    "closures",
    "button",
    "Button",
    [region("buttons", "Button", C.button)],
    drawing(button()),
  ),
  part(
    "closures",
    "button-placket",
    "Button placket",
    [region("placket", "Placket", C.ivory), region("buttons", "Buttons", C.button)],
    drawing(buttonPlacket()),
    { attach: PLACKET_ATTACH },
  ),
  part(
    "closures",
    "zipper",
    "Zipper",
    [region("tape", "Tape", C.charcoal), region("pull", "Pull", C.brass)],
    drawing(zipper()),
    { attach: PLACKET_ATTACH },
  ),
  part(
    "closures",
    "toggles",
    "Toggles",
    [region("toggles", "Toggles", C.camel)],
    drawing(toggles()),
    { attach: PLACKET_ATTACH },
  ),
  part("closures", "bow", "Bow", [region("bow", "Bow", C.rose)], drawing(bow())),
];

// -----------------------------------------------------------------------------
// Waist (bands stretch to the width of the waist they snap onto)
// -----------------------------------------------------------------------------

const waist: PartAsset[] = [
  part(
    "waist",
    "waistband",
    "Waistband",
    [region("waistband", "Waistband", C.ivory)],
    drawing(waistband()),
    {
      attach: { type: "waistband", x: 0, y: 0, width: 340 },
    },
  ),
  part(
    "waist",
    "belt",
    "Belt",
    [region("belt", "Belt", C.camel), region("buckle", "Buckle", C.brass)],
    drawing(belt()),
    { attach: { type: "waistband", x: 0, y: 0, width: 352 } },
  ),
  part(
    "waist",
    "drawstring",
    "Drawstring waist",
    [region("band", "Band", C.ivory)],
    drawing(drawstringWaist()),
    {
      attach: { type: "waistband", x: 0, y: 0, width: 340 },
    },
  ),
  part(
    "waist",
    "peplum",
    "Peplum",
    [region("peplum", "Peplum", C.ivory)],
    drawing(peplum()),
    {
      attach: { type: "bodice-waist", x: 0, y: 0, width: 300 },
    },
  ),
];

// -----------------------------------------------------------------------------
// Trims (snap under a hem and stretch to its width)
// -----------------------------------------------------------------------------

const HEM_ATTACH: AttachPoint = { type: "hem", x: 0, y: 0, width: 400 };

const trims: PartAsset[] = [
  part(
    "trims",
    "ruffle-trim",
    "Ruffle hem",
    [region("trim", "Ruffle", C.ivory)],
    drawing(ruffleTrim()),
    { attach: HEM_ATTACH },
  ),
  part(
    "trims",
    "rib-hem",
    "Rib hem band",
    [region("ribbing", "Ribbing", C.ivory)],
    drawing(ribBand(400, { top: -4 })),
    { attach: HEM_ATTACH },
  ),
  part(
    "trims",
    "fringe-trim",
    "Fringe",
    [region("trim", "Fringe", C.camel)],
    drawing(fringeTrim()),
    { attach: HEM_ATTACH },
  ),
  part(
    "trims",
    "scallop-trim",
    "Scalloped lace",
    [region("lace", "Lace", C.ivory)],
    drawing(scallopTrim()),
    { attach: HEM_ATTACH },
  ),
];

/** The starter parts, in catalog order. */
export const PARTS: PartAsset[] = [
  ...bodices,
  ...sleeves,
  ...collars,
  ...cuffs,
  ...pockets,
  ...closures,
  ...waist,
  ...trims,
];
