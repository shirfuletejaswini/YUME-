import { FabricObject, InteractiveFabricObject } from "fabric";

import type { LineRole } from "@/features/library/types";
import type { TextileFill } from "@/features/library/textiles";

import { CANVAS_COLORS } from "../../constants";
import type { BrushStyle } from "../tools/brush-settings";
import type { AssetInfo } from "./assets";

/** Custom properties YUME stores on canvas objects. */
interface YumeObjectProps {
  id?: string;
  name?: string;
  locked?: boolean;
  /** On garment and part groups: what the group is and how it snaps. */
  asset?: AssetInfo;
  /** On filled pieces of a garment or part: the color region. */
  region?: string;
  /** On garment and part pieces: which line style the stroke uses. */
  line?: LineRole;
  /** A fabric or print fill; the pattern itself is rebuilt on load. */
  textile?: TextileFill;
  /** On freehand strokes: the brush that drew it (the eraser removes these). */
  brush?: BrushStyle;
  /** On uploaded images: the key of the image data in the local image store. */
  imageId?: string;
}

declare module "fabric" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface FabricObject extends YumeObjectProps {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface SerializedObjectProps extends YumeObjectProps {}
}

let configured = false;

/** One-time global Fabric configuration: serialization and control styling. */
export function configureFabric(): void {
  if (configured) return;
  configured = true;

  FabricObject.customProperties = [
    "id",
    "name",
    "locked",
    "asset",
    "region",
    "line",
    "textile",
    "brush",
    "imageId",
  ];

  Object.assign(InteractiveFabricObject.ownDefaults, {
    borderColor: CANVAS_COLORS.plum,
    borderScaleFactor: 1.5,
    cornerColor: "#ffffff",
    cornerStrokeColor: CANVAS_COLORS.plum,
    cornerStyle: "circle",
    cornerSize: 11,
    touchCornerSize: 32,
    transparentCorners: false,
    padding: 0,
  });
}
