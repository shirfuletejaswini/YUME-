import { FabricObject, InteractiveFabricObject } from "fabric";

import { CANVAS_COLORS } from "../../constants";

/** Custom properties YUME stores on every canvas object. */
declare module "fabric" {
  interface FabricObject {
    id?: string;
    name?: string;
    locked?: boolean;
  }
  interface SerializedObjectProps {
    id?: string;
    name?: string;
    locked?: boolean;
  }
}

let configured = false;

/** One-time global Fabric configuration: serialization and control styling. */
export function configureFabric(): void {
  if (configured) return;
  configured = true;

  FabricObject.customProperties = ["id", "name", "locked"];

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
