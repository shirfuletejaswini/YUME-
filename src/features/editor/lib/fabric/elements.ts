import {
  ActiveSelection,
  Ellipse,
  FabricImage,
  FabricObject,
  Group,
  Line,
  Path,
  Point,
  Rect,
  Textbox,
  Triangle,
} from "fabric";

import { ELEMENT_DEFAULTS } from "../../constants";
import {
  getKindLabel,
  type InsertableKind,
  type LayerKind,
  nextLayerName,
  nextNumberedName,
  sanitizeLayerName,
} from "../layer-names";

export { getKindLabel, nextLayerName, nextNumberedName, sanitizeLayerName };
export type { InsertableKind, LayerKind };

export function getLayerKind(object: FabricObject): LayerKind {
  if (object instanceof Textbox) return "text";
  if (object instanceof Rect) return "rect";
  if (object instanceof Ellipse) return "ellipse";
  if (object instanceof Triangle) return "triangle";
  if (object instanceof Line) return "line";
  if (object instanceof Group && object.asset) return object.asset.kind;
  // ActiveSelection extends Group, but it is never a layer.
  if (object instanceof Group && !(object instanceof ActiveSelection)) return "group";
  if (object instanceof FabricImage) return "image";
  if (object instanceof Path) return object.brush ? "drawing" : "path";
  return "other";
}

/** Assigns fresh ids to an object and all of its descendants. */
export function assignNewIds(object: FabricObject): void {
  object.id = crypto.randomUUID();
  if (object instanceof Group) object.getObjects().forEach(assignNewIds);
}

/** Ensures every object has an id and a name (e.g. after loading old data). */
export function ensureIdentity(object: FabricObject, existingNames: Set<string>): void {
  object.id ??= crypto.randomUUID();
  if (!object.name) {
    object.name = nextLayerName(getLayerKind(object), existingNames);
    existingNames.add(object.name);
  }
  if (object instanceof Group) {
    object.getObjects().forEach((child) => ensureIdentity(child, existingNames));
  }
}

/**
 * Applies interaction flags for the `locked` property. Locked objects can't be
 * picked or transformed on the canvas, but can still be selected from the
 * layers panel to inspect or unlock them.
 */
export function applyLockState(object: FabricObject): void {
  const locked = Boolean(object.locked);
  object.set({
    selectable: !locked,
    evented: !locked,
    hasControls: !locked,
    lockMovementX: locked,
    lockMovementY: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    lockRotation: locked,
    hoverCursor: locked ? "default" : null,
  });
  if (object instanceof Textbox) object.editable = !locked;
}

/**
 * Leaf objects (groups flattened), used for generic style edits. Garments and
 * parts are left out: they are styled per region and line role instead.
 */
export function getStyleLeaves(objects: FabricObject[]): FabricObject[] {
  return objects.flatMap((object) => {
    if (object instanceof Group && object.asset) return [];
    return object instanceof Group ? getStyleLeaves(object.getObjects()) : [object];
  });
}

/** Garment and part groups among the objects, including inside plain groups. */
export function getAssetGroups(objects: FabricObject[]): Group[] {
  return objects.flatMap((object) => {
    if (object instanceof Group && object.asset) return [object];
    return object instanceof Group ? getAssetGroups(object.getObjects()) : [];
  });
}

/** Whether an object has a fill the user can edit (not lines, images or sketches). */
export function canHaveFill(object: FabricObject): boolean {
  return !(object instanceof Line) && !(object instanceof FabricImage) && !object.brush;
}

/** Whether an object has an outline the user can edit (not text or images). */
export function canHaveStroke(object: FabricObject): boolean {
  return !(object instanceof Textbox) && !(object instanceof FabricImage);
}

/** Whether an object can take a fabric or print fill (shapes and paths only). */
export function acceptsTextile(object: FabricObject): boolean {
  return canHaveFill(object) && !(object instanceof Textbox);
}

const SHAPE_STYLE = {
  fill: ELEMENT_DEFAULTS.fill,
  stroke: ELEMENT_DEFAULTS.stroke,
  strokeWidth: ELEMENT_DEFAULTS.strokeWidth,
  strokeUniform: true,
  strokeLineJoin: "round",
} as const;

/** Creates a new element centered at `center` (scene coordinates). */
export function createElement(kind: InsertableKind, center: Point): FabricObject {
  const position = { left: center.x, top: center.y };
  switch (kind) {
    case "rect":
      return new Rect({ ...SHAPE_STYLE, ...position, width: 280, height: 200 });
    case "ellipse":
      return new Ellipse({ ...SHAPE_STYLE, ...position, rx: 140, ry: 110 });
    case "triangle":
      return new Triangle({ ...SHAPE_STYLE, ...position, width: 260, height: 220 });
    case "line": {
      const line = new Line([0, 0, 320, 0], {
        stroke: ELEMENT_DEFAULTS.stroke,
        strokeWidth: 3,
        strokeUniform: true,
        strokeLineCap: "round",
      });
      line.setPositionByOrigin(center, "center", "center");
      return line;
    }
    case "text":
      return new Textbox("Add a note", {
        ...position,
        width: 360,
        fontSize: ELEMENT_DEFAULTS.fontSize,
        fontFamily: ELEMENT_DEFAULTS.fontFamily,
        fontWeight: 400,
        fill: ELEMENT_DEFAULTS.textColor,
        textAlign: "left",
        splitByGrapheme: false,
      });
  }
}
