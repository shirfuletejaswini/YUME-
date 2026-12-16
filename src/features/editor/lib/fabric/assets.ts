import { type FabricObject, Group, Path, Point, util } from "fabric";

import { LIBRARY_COLORS } from "@/features/library/colors";
import { getDrawing, type LibraryView } from "@/features/library/catalog";
import { toSvgPath } from "@/features/library/geometry/path";
import type {
  Anchor,
  AnchorType,
  AttachPoint,
  LibraryAsset,
  LineRole,
} from "@/features/library/types";

import {
  findNearest,
  normalizeHalfTurn,
  transformedAngle,
  transformPoint,
  widthRatio,
} from "../snapping";

/** Stored on every garment and part group (serialized with the design). */
export interface AssetInfo {
  kind: "garment" | "part";
  libraryId: string;
  view?: LibraryView;
  regions: Array<{ id: string; label: string }>;
  /** Snap points, relative to the group's center (unscaled). */
  anchors: Anchor[];
  /** Where this asset snaps onto others, relative to the group's center. */
  attach?: AttachPoint;
  handed?: boolean;
  paired?: boolean;
  lineColor: string;
  stitchColor: string;
  /** Multiplier for every line width. */
  lineWeight: number;
  /** The anchor this asset is snapped to; it follows that object around. */
  snap?: { targetId: string; anchorIndex: number };
  /** Garments: id of the same garment's flat in the other view. */
  counterpartId?: string;
}

export type AssetGroup = Group & { asset: AssetInfo };

export const LINE_WIDTHS: Record<LineRole, number> = {
  outline: 2.5,
  seam: 1.5,
  fold: 1.2,
  stitch: 1.4,
};
export const LINE_WEIGHT_MIN = 0.5;
export const LINE_WEIGHT_MAX = 3;

/** Snap points that sit under the object they attach to; the rest sit on top. */
const STACK_BELOW: ReadonlySet<AnchorType> = new Set(["armhole", "bodice-waist", "hem"]);

export function isAssetGroup(
  object: FabricObject | undefined | null,
): object is AssetGroup {
  return object instanceof Group && object.asset !== undefined;
}

/** Applies the asset's line color, stitch color and weight to its pieces. */
export function applyAssetLineStyle(group: AssetGroup): void {
  const { lineColor, stitchColor, lineWeight } = group.asset;
  group.getObjects().forEach((piece) => {
    const role = piece.line ?? "outline";
    piece.set({
      stroke: role === "stitch" ? stitchColor : lineColor,
      strokeWidth: LINE_WIDTHS[role] * lineWeight,
      strokeDashArray: role === "stitch" ? [6 * lineWeight, 5 * lineWeight] : null,
      opacity: role === "fold" ? 0.7 : 1,
    });
  });
  group.dirty = true;
}

/** Builds a canvas group for a library garment or part, centered on (0, 0). */
export function createAssetObject(asset: LibraryAsset, view: LibraryView): AssetGroup {
  const colors = new Map(asset.regions.map((region) => [region.id, region.color]));
  const assetDrawing = getDrawing(asset, view);

  const pieces = assetDrawing.pieces.map((piece) => {
    const path = new Path(toSvgPath(piece.path), {
      fill: piece.kind === "fill" ? (colors.get(piece.region) ?? "#ffffff") : null,
      strokeLineJoin: "round",
      strokeLineCap: "round",
      objectCaching: false,
    });
    if (piece.kind === "fill") {
      path.region = piece.region;
      path.line = "outline";
    } else {
      path.line = piece.role;
    }
    return path;
  });

  const group = new Group(pieces, { subTargetCheck: false, interactive: false });
  const center = group.getCenterPoint();
  const toLocal = <T extends { x: number; y: number }>(point: T): T => ({
    ...point,
    x: point.x - center.x,
    y: point.y - center.y,
  });

  group.asset = {
    kind: asset.type,
    libraryId: asset.id,
    view: asset.type === "garment" ? view : undefined,
    regions: asset.regions.map(({ id, label }) => ({ id, label })),
    anchors: assetDrawing.anchors.map(toLocal),
    attach: asset.attach ? toLocal(asset.attach) : undefined,
    handed: asset.type === "part" ? asset.handed : undefined,
    paired: asset.type === "part" ? asset.paired : undefined,
    lineColor: LIBRARY_COLORS.line,
    stitchColor: asset.stitchColor ?? LIBRARY_COLORS.stitch,
    lineWeight: 1,
  };
  applyAssetLineStyle(group as AssetGroup);
  group.setPositionByOrigin(new Point(0, 0), "center", "center");
  group.setCoords();
  return group as AssetGroup;
}

/** The filled pieces of one color region. */
export function getRegionPieces(group: AssetGroup, regionId: string): FabricObject[] {
  return group.getObjects().filter((piece) => piece.region === regionId);
}

// -----------------------------------------------------------------------------
// Hit testing (which region is under the pointer)
// -----------------------------------------------------------------------------

const path2dCache = new WeakMap<FabricObject, { source: unknown; path: Path2D }>();
let hitContext: CanvasRenderingContext2D | null = null;

function getPath2D(piece: Path): Path2D {
  const cached = path2dCache.get(piece);
  if (cached && cached.source === piece.path) return cached.path;
  const path = new Path2D(util.joinPath(piece.path));
  path2dCache.set(piece, { source: piece.path, path });
  return path;
}

/** Converts a scene point into a piece's own path coordinates. */
function toPathCoordinates(piece: Path, scenePoint: Point): Point {
  const local = scenePoint.transform(util.invertTransform(piece.calcTransformMatrix()));
  return local.add(piece.pathOffset);
}

/** The topmost color region under a scene point, if any. */
export function findRegionAt(group: AssetGroup, scenePoint: Point): string | null {
  hitContext ??= document.createElement("canvas").getContext("2d");
  if (!hitContext) return null;
  const pieces = group.getObjects();
  for (let index = pieces.length - 1; index >= 0; index--) {
    const piece = pieces[index];
    if (!(piece instanceof Path) || !piece.region) continue;
    const point = toPathCoordinates(piece, scenePoint);
    if (hitContext.isPointInPath(getPath2D(piece), point.x, point.y)) return piece.region;
  }
  return null;
}

/** Strokes the outline of a region's pieces on the canvas (selection highlight). */
export function strokeRegion(
  ctx: CanvasRenderingContext2D,
  viewportTransform: number[],
  group: AssetGroup,
  regionId: string,
  color: string,
): void {
  getRegionPieces(group, regionId).forEach((piece) => {
    if (!(piece instanceof Path)) return;
    const matrix = util.multiplyTransformMatrices(
      viewportTransform as [number, number, number, number, number, number],
      piece.calcTransformMatrix(),
    );
    const scale = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])) || 1;
    ctx.save();
    ctx.transform(...matrix);
    ctx.translate(-piece.pathOffset.x, -piece.pathOffset.y);
    ctx.lineWidth = 2 / scale;
    ctx.setLineDash([5 / scale, 4 / scale]);
    ctx.strokeStyle = color;
    ctx.stroke(getPath2D(piece));
    ctx.restore();
  });
}

// -----------------------------------------------------------------------------
// Snapping
// -----------------------------------------------------------------------------

export interface SnapTarget {
  target: AssetGroup;
  anchorIndex: number;
  anchor: Anchor;
  /** Anchor position in scene coordinates. */
  point: Point;
}

/** Every anchor on other assets that `part` could snap onto. */
export function collectSnapTargets(
  objects: FabricObject[],
  part: AssetGroup,
): SnapTarget[] {
  const attach = part.asset.attach;
  if (!attach) return [];
  const targets: SnapTarget[] = [];
  objects.forEach((object) => {
    if (object === part || !isAssetGroup(object) || !object.visible) return;
    const matrix = object.calcTransformMatrix();
    object.asset.anchors.forEach((anchor, anchorIndex) => {
      if (anchor.type !== attach.type) return;
      const point = transformPoint(anchor, matrix);
      targets.push({
        target: object,
        anchorIndex,
        anchor,
        point: new Point(point.x, point.y),
      });
    });
  });
  return targets;
}

/** The attach point of a part in scene coordinates. */
export function getAttachScenePoint(part: AssetGroup): Point | null {
  const attach = part.asset.attach;
  if (!attach) return null;
  const point = transformPoint(attach, part.calcTransformMatrix());
  return new Point(point.x, point.y);
}

/**
 * Moves, scales, rotates and (for handed parts on the right) mirrors a part
 * so its attach point sits on the target anchor, and records the link.
 */
export function snapPart(
  part: AssetGroup,
  { target, anchor, anchorIndex }: SnapTarget,
): void {
  const attach = part.asset.attach;
  if (!attach) return;
  const targetMatrix = target.calcTransformMatrix();
  const rightSide = anchor.side === "right";
  const flipX = Boolean(part.asset.handed) && rightSide !== Boolean(target.flipX);
  const sceneAngle =
    anchor.angle === undefined
      ? target.angle
      : transformedAngle(anchor.angle, targetMatrix);
  const stretch = widthRatio(anchor.width, attach.width);

  part.set({
    flipX,
    flipY: false,
    scaleX: Math.abs(target.scaleX) * stretch,
    scaleY: Math.abs(target.scaleY),
    skewX: 0,
    skewY: 0,
    angle:
      anchor.angle === undefined
        ? sceneAngle
        : normalizeHalfTurn(sceneAngle - (attach.angle ?? 0)),
  });

  const anchorPoint = transformPoint(anchor, targetMatrix);
  const attachPoint = getAttachScenePoint(part);
  if (attachPoint) {
    part.set({
      left: part.left + anchorPoint.x - attachPoint.x,
      top: part.top + anchorPoint.y - attachPoint.y,
    });
  }
  part.setCoords();
  part.asset = { ...part.asset, snap: { targetId: target.id ?? "", anchorIndex } };
}

/** The snap target nearest to the part's attach point, within `maxDistance`. */
export function findSnapTarget(
  objects: FabricObject[],
  part: AssetGroup,
  maxDistance: number,
): SnapTarget | null {
  const attachPoint = getAttachScenePoint(part);
  if (!attachPoint) return null;
  const targets = collectSnapTargets(objects, part);
  const index = findNearest(
    attachPoint,
    targets.map((target) => target.point),
    maxDistance,
  );
  return index >= 0 ? targets[index] : null;
}

/** Anchors already taken by snapped parts, as "targetId:anchorIndex". */
export function getOccupiedAnchors(objects: FabricObject[]): Set<string> {
  const occupied = new Set<string>();
  objects.forEach((object) => {
    if (isAssetGroup(object) && object.asset.snap) {
      occupied.add(`${object.asset.snap.targetId}:${object.asset.snap.anchorIndex}`);
    }
  });
  return occupied;
}

export function shouldStackBelow(part: AssetGroup): boolean {
  return part.asset.attach ? STACK_BELOW.has(part.asset.attach.type) : false;
}

/** Parts snapped (directly) to `target`. */
export function getSnappedParts(
  objects: FabricObject[],
  target: FabricObject,
): AssetGroup[] {
  if (!target.id) return [];
  return objects.filter(
    (object): object is AssetGroup =>
      isAssetGroup(object) && object.asset.snap?.targetId === target.id,
  );
}

/** Re-snaps every part attached to `target`, and the parts attached to those. */
export function followTarget(
  objects: FabricObject[],
  target: FabricObject,
  depth = 0,
): void {
  if (depth > 8) return; // guards against accidental cycles in edited data
  getSnappedParts(objects, target).forEach((part) => {
    if (!isAssetGroup(target)) return;
    const snap = part.asset.snap;
    const anchor = snap ? target.asset.anchors[snap.anchorIndex] : undefined;
    if (!snap || !anchor || part.locked) return;
    snapPart(part, {
      target,
      anchor,
      anchorIndex: snap.anchorIndex,
      point: new Point(0, 0),
    });
    followTarget(objects, part, depth + 1);
  });
}
