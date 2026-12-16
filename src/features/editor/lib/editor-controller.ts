import {
  ActiveSelection,
  Canvas,
  Color,
  FabricImage,
  type FabricObject,
  Group,
  Path,
  PencilBrush,
  Point,
  type TMat2D,
  type TPointerEventInfo,
  Textbox,
  loadSVGFromString,
  util,
} from "fabric";

import { getLibraryAsset, type LibraryView } from "@/features/library/catalog";
import {
  createTextileFill,
  sanitizeTextileFill,
  type TextileFill,
} from "@/features/library/textiles";

import {
  CANVAS_COLORS,
  COMMIT_DELAY_MS,
  HISTORY_LIMIT,
  PASTE_OFFSET,
  SNAP_DISTANCE_PX,
} from "../constants";
import {
  createEmptyCanvasJson,
  type DesignView,
  type FabricCanvasJson,
  VIEW_NAMES,
  VIEW_ORDER,
  type ViewId,
} from "./document";
import { SnapshotHistory } from "./history";
import { drawArtboard } from "./fabric/artboard";
import {
  applyAssetLineStyle,
  type AssetGroup,
  type AssetInfo,
  collectSnapTargets,
  createAssetObject,
  findRegionAt,
  findSnapTarget,
  followTarget,
  getOccupiedAnchors,
  getRegionPieces,
  isAssetGroup,
  LINE_WEIGHT_MAX,
  LINE_WEIGHT_MIN,
  shouldStackBelow,
  snapPart,
  type SnapTarget,
  strokeRegion,
} from "./fabric/assets";
import {
  acceptsTextile,
  applyLockState,
  canHaveFill,
  canHaveStroke,
  assignNewIds,
  createElement,
  ensureIdentity,
  getAssetGroups,
  getLayerKind,
  getStyleLeaves,
  type InsertableKind,
  type LayerKind,
  nextLayerName,
  nextNumberedName,
  sanitizeLayerName,
} from "./fabric/elements";
import { preloadFonts } from "./fabric/fonts";
import { configureFabric } from "./fabric/setup";
import {
  type BrushSettings,
  DEFAULT_BRUSH,
  DEFAULT_ERASER,
  DEFAULT_PEN,
  type EraserSettings,
  MARKER_OPACITY,
  type PenSettings,
  sanitizeBrush,
  sanitizeEraser,
  sanitizePen,
  stitchDashArray,
} from "./tools/brush-settings";
import { EraserTool } from "./tools/eraser-tool";
import { type GestureStep, TouchGestures } from "./tools/touch-gestures";
import { collectImageIds, resolveImageRefs, toImageRefs } from "./uploads/image-refs";
import { type ImageLibrary, MISSING_IMAGE_URL } from "./uploads/image-store";
import { UploadError } from "./uploads/validate";
import { PenTool } from "./tools/pen-tool";
import {
  getTextileFill,
  hydrateTextiles,
  setColorFill,
  setTextileFill,
} from "./fabric/textiles";
import {
  clampZoom,
  fitArtboardTransform,
  type Size,
  stepZoom,
  wheelDeltaToPixels,
} from "./fabric/viewport";

export type Tool = "select" | "hand" | "brush" | "pen" | "eraser";
export type ArrangeAction = "front" | "forward" | "backward" | "back";
export type AlignAction = "left" | "center" | "right" | "top" | "middle" | "bottom";
export type TextAlign = "left" | "center" | "right";

export interface LayerItem {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  selected: boolean;
}

export interface TextProperties {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  textAlign: TextAlign;
}

export interface RegionState {
  id: string;
  label: string;
  /** Solid color, or the textile's base color. */
  color: string | null;
  textile: TextileFill | null;
}

export interface AssetSelection {
  kind: "garment" | "part";
  regions: RegionState[];
  activeRegionId: string | null;
  lineColor: string;
  stitchColor: string;
  lineWeight: number;
  /** True when the part is snapped onto another garment or part. */
  snapped: boolean;
}

export interface SelectionState {
  ids: string[];
  /** The selected layer's kind, or "multiple" for a multi-selection. */
  kind: LayerKind | "multiple";
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  /** 0–100 */
  opacity: number;
  /** False when nothing selected can be filled (e.g. only lines). */
  hasFill: boolean;
  /** Hex color, or null for "no fill". */
  fill: string | null;
  /** A fabric or print on the selected shapes, if any. */
  fillTextile: TextileFill | null;
  /** True when the fill can take a fabric or print (not text or lines). */
  canUseTextile: boolean;
  /** False when nothing selected has an outline (e.g. only text). */
  hasStroke: boolean;
  stroke: string | null;
  strokeWidth: number;
  text: TextProperties | null;
  /** Garment or part details, when exactly one is selected. */
  asset: AssetSelection | null;
  /** True when the selection contains garments or parts. */
  hasAssets: boolean;
  locked: boolean;
  canGroup: boolean;
  canUngroup: boolean;
}

export interface EditorState {
  tool: Tool;
  brush: BrushSettings;
  pen: PenSettings;
  eraser: EraserSettings;
  /** True while the pen tool has an unfinished path. */
  penDrawing: boolean;
  zoom: number;
  activeViewId: ViewId;
  layers: LayerItem[];
  selection: SelectionState | null;
  canUndo: boolean;
  canRedo: boolean;
  hasClipboard: boolean;
}

export type SelectionUpdate = Partial<{
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  opacity: number;
  /** Hex color; null removes the fill. */
  fill: string | null;
  /** Hex color; null removes the outline. */
  stroke: string | null;
  strokeWidth: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  textAlign: TextAlign;
}>;

export type LineStyleUpdate = Partial<
  Pick<AssetInfo, "lineColor" | "stitchColor" | "lineWeight">
>;

export interface EditorControllerOptions {
  host: HTMLElement;
  artboard: Size;
  views: DesignView[];
  activeViewId: ViewId;
  /** Called whenever UI-relevant state changes. */
  onStateChange: (state: EditorState) => void;
  /** Called after every committed document change (drives autosave). */
  onDocumentChange: () => void;
  /** Where uploaded images are read from (this browser or the account). */
  images: ImageLibrary;
}

interface Snapshot {
  activeViewId: ViewId;
  views: DesignView[];
}

/** Snap anchors shown while a part is dragged. */
interface SnapGuide {
  points: Point[];
  active: Point | null;
}

/** Uploads are fitted to this share of the artboard. */
const UPLOAD_FIT = 0.6;

const round = (value: number, digits = 0) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/** Normalizes any CSS color Fabric accepts to "#rrggbb"; null for none/transparent. */
const toHexColor = (value: unknown): string | null => {
  if (typeof value !== "string" || value === "" || value === "transparent") return null;
  const color = new Color(value);
  if (color.getAlpha() === 0) return null;
  return `#${color.toHex().toLowerCase()}`;
};

/**
 * The only module that talks to Fabric.js (docs/PLAN.md §2, decision 5).
 * React components call these methods and render from `EditorState`.
 */
export class EditorController {
  readonly canvas: Canvas;
  private readonly host: HTMLElement;
  private readonly artboard: Size;
  private readonly history = new SnapshotHistory(HISTORY_LIMIT);
  private readonly onStateChange: (state: EditorState) => void;
  private readonly onDocumentChange: () => void;
  private readonly images: ImageLibrary;
  private readonly resizeObserver: ResizeObserver;
  private readonly touchGestures: TouchGestures;

  private tool: Tool = "select";
  private temporaryHand = false;
  private panStart: Point | null = null;
  private clipboard: FabricObject | null = null;
  private busy = false;
  private disposed = false;
  private hasFitted = false;
  private commitTimer: ReturnType<typeof setTimeout> | null = null;
  private syncFrame: number | null = null;

  /** The view on the canvas; other views are kept as JSON. */
  private activeViewId: ViewId;
  private readonly inactiveViews = new Map<ViewId, FabricCanvasJson>();
  /** The color region being edited on the selected garment or part. */
  private activeRegionId: string | null = null;
  private snapGuide: SnapGuide | null = null;
  /** The target the dragged part snapped to, applied on drop. */
  private pendingSnap: SnapTarget | null = null;

  private brush: BrushSettings = { ...DEFAULT_BRUSH };
  private pen: PenSettings = { ...DEFAULT_PEN };
  private eraser: EraserSettings = { ...DEFAULT_ERASER };
  private readonly penTool: PenTool;
  private readonly eraserTool: EraserTool;

  private constructor(options: EditorControllerOptions) {
    configureFabric();
    this.host = options.host;
    this.artboard = options.artboard;
    this.onStateChange = options.onStateChange;
    this.onDocumentChange = options.onDocumentChange;
    this.images = options.images;
    this.activeViewId = options.activeViewId;
    options.views.forEach((view) => {
      if (view.id !== options.activeViewId) this.inactiveViews.set(view.id, view.canvas);
    });

    const element = document.createElement("canvas");
    this.host.appendChild(element);
    this.canvas = new Canvas(element, {
      width: this.host.clientWidth,
      height: this.host.clientHeight,
      preserveObjectStacking: true,
      stopContextMenu: true,
      controlsAboveOverlay: true,
      selectionColor: CANVAS_COLORS.selectionFill,
      selectionBorderColor: CANVAS_COLORS.plum,
      selectionLineWidth: 1,
      targetFindTolerance: 4,
    });

    this.penTool = new PenTool(
      this.canvas,
      () => ({ stroke: this.pen.stroke, strokeWidth: this.pen.strokeWidth }),
      (pathData, closed) => this.addPenPath(pathData, closed),
    );
    this.eraserTool = new EraserTool(
      this.canvas,
      () => this.eraser.size / 2 / this.canvas.getZoom(),
    );
    this.bindCanvasEvents();
    // The page must not scroll or zoom under the canvas; gestures handle that.
    this.canvas.wrapperEl.style.touchAction = "none";
    this.touchGestures = new TouchGestures(this.canvas.wrapperEl, {
      forward: (event) => this.canvas._onTouchStart(event),
      onGesture: (step) => this.applyTouchGesture(step),
    });
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.host);
  }

  /** Creates the controller and loads the initial canvas content. */
  static async create(options: EditorControllerOptions): Promise<EditorController> {
    await preloadFonts();
    const controller = new EditorController(options);
    const active = options.views.find((view) => view.id === options.activeViewId);
    await controller.loadCanvas(active?.canvas ?? createEmptyCanvasJson());
    controller.history.reset(controller.snapshot());
    controller.handleResize();
    controller.emitState();
    return controller;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.flushPendingCommit();
    this.resizeObserver.disconnect();
    this.touchGestures.dispose();
    if (this.syncFrame !== null) cancelAnimationFrame(this.syncFrame);
    // Fabric's dispose() puts the original <canvas> back where its wrapper was,
    // so remove both to leave the host empty for the next editor instance.
    const wrapper = this.canvas.wrapperEl;
    const element = this.canvas.lowerCanvasEl;
    wrapper.style.display = "none";
    element.style.display = "none";
    void this.canvas.dispose().finally(() => {
      wrapper.remove();
      element.remove();
    });
  }

  // ---------------------------------------------------------------------------
  // Serialization
  // ---------------------------------------------------------------------------

  /** The active view's canvas. */
  serialize(): FabricCanvasJson {
    // Uploaded images are saved as references to the image store.
    return toImageRefs(this.canvas.toObject() as FabricCanvasJson);
  }

  /** Every view of the design, in display order. */
  serializeViews(): DesignView[] {
    return VIEW_ORDER.flatMap((id) => {
      const canvas =
        id === this.activeViewId ? this.serialize() : this.inactiveViews.get(id);
      return canvas ? [{ id, name: VIEW_NAMES[id], canvas }] : [];
    });
  }

  getActiveViewId(): ViewId {
    return this.activeViewId;
  }

  /** Small PNG of the artboard for project lists. */
  createThumbnail(maxWidth = 360): string {
    const [zoom, , , , x, y] = this.canvas.viewportTransform;
    const width = this.artboard.width * zoom;
    const height = this.artboard.height * zoom;
    return this.canvas.toDataURL({
      format: "png",
      left: x,
      top: y,
      width,
      height,
      multiplier: maxWidth / width,
    });
  }

  private snapshot(): string {
    const snapshot: Snapshot = {
      activeViewId: this.activeViewId,
      views: this.serializeViews(),
    };
    return JSON.stringify(snapshot);
  }

  private async loadCanvas(json: FabricCanvasJson): Promise<void> {
    const urls = await this.images.getUrls(collectImageIds(json));
    await this.canvas.loadFromJSON(resolveImageRefs(json, urls, MISSING_IMAGE_URL));
    const names = new Set<string>();
    this.canvas.getObjects().forEach((object) => {
      if (object.name) names.add(object.name);
    });
    this.canvas.getObjects().forEach((object) => {
      ensureIdentity(object, names);
      hydrateTextiles(object);
      applyLockState(object);
    });
    this.canvas.requestRenderAll();
  }

  // ---------------------------------------------------------------------------
  // History
  // ---------------------------------------------------------------------------

  /** Records the current state as an undo step. */
  commit(): void {
    if (this.disposed) return;
    if (this.commitTimer) {
      clearTimeout(this.commitTimer);
      this.commitTimer = null;
    }
    if (this.history.commit(this.snapshot())) this.onDocumentChange();
    this.emitState();
  }

  /** Commits after a short pause; for continuous input such as color drags. */
  private commitSoon(): void {
    if (this.commitTimer) clearTimeout(this.commitTimer);
    this.commitTimer = setTimeout(() => this.commit(), COMMIT_DELAY_MS);
  }

  /** Commits any pending debounced change immediately. */
  flushPendingCommit(): void {
    if (this.commitTimer) this.commit();
  }

  async undo(): Promise<void> {
    // While drawing with the pen, undo steps back one point at a time.
    if (this.penTool.drawing) {
      this.penTool.removeLastNode();
      this.emitState();
      return;
    }
    this.flushPendingCommit();
    await this.restore(this.history.undo());
  }

  async redo(): Promise<void> {
    this.finishPenPath();
    this.flushPendingCommit();
    await this.restore(this.history.redo());
  }

  private async restore(serialized: string | null): Promise<void> {
    if (serialized === null || this.busy || this.disposed) return;
    this.penTool.cancel();
    this.busy = true;
    try {
      const snapshot = JSON.parse(serialized) as Snapshot;
      this.canvas.discardActiveObject();
      this.inactiveViews.clear();
      snapshot.views.forEach((view) => {
        if (view.id !== snapshot.activeViewId)
          this.inactiveViews.set(view.id, view.canvas);
      });
      this.activeViewId = snapshot.activeViewId;
      const active = snapshot.views.find((view) => view.id === snapshot.activeViewId);
      await this.loadCanvas(active?.canvas ?? createEmptyCanvasJson());
      this.onDocumentChange();
    } finally {
      this.busy = false;
      this.emitState();
    }
  }

  // ---------------------------------------------------------------------------
  // Views (front / back)
  // ---------------------------------------------------------------------------

  async switchView(viewId: ViewId): Promise<void> {
    if (viewId === this.activeViewId || this.busy || this.disposed) return;
    this.finishPenPath();
    this.flushPendingCommit();
    this.busy = true;
    try {
      const active = this.canvas.getActiveObject();
      if (active instanceof Textbox && active.isEditing) active.exitEditing();
      this.canvas.discardActiveObject();
      this.inactiveViews.set(this.activeViewId, this.serialize());
      const next = this.inactiveViews.get(viewId) ?? createEmptyCanvasJson();
      this.inactiveViews.delete(viewId);
      this.activeViewId = viewId;
      await this.loadCanvas(next);
      // Remember the view without making "switch view" an undo step.
      this.history.replaceCurrent(this.snapshot());
      this.onDocumentChange();
    } finally {
      this.busy = false;
      this.emitState();
    }
  }

  // ---------------------------------------------------------------------------
  // Creating elements
  // ---------------------------------------------------------------------------

  /**
   * Inserts an element at a viewport point (e.g. a drop position) or, by
   * default, at the center of the visible part of the artboard.
   */
  insertElement(kind: InsertableKind, viewportPoint?: { x: number; y: number }): void {
    if (this.busy) return;
    const center = this.toScenePoint(viewportPoint);
    this.ensureSelectTool();
    const object = createElement(kind, center);
    object.id = crypto.randomUUID();
    object.name = nextLayerName(getLayerKind(object), this.getLayerNames());
    object.locked = false;
    this.canvas.add(object);
    this.canvas.setActiveObject(object);
    this.canvas.requestRenderAll();
    this.commit();
  }

  /**
   * Inserts a garment template or part from the library.
   *
   * - Garments are added to both the front and back views, at the same place.
   * - Parts snap onto a free matching anchor (preferring the selected garment);
   *   paired parts such as sleeves are added to both sides at once.
   * - Dropped items are placed where they were dropped and snap if close.
   */
  insertAsset(libraryId: string, viewportPoint?: { x: number; y: number }): void {
    const asset = getLibraryAsset(libraryId);
    if (!asset || this.busy) return;
    this.ensureSelectTool();

    const view: LibraryView = this.activeViewId;
    const center = this.toScenePoint(viewportPoint);
    const names = this.getLayerNames();
    const create = (assetView: LibraryView) => {
      const object = createAssetObject(asset, assetView);
      assignNewIds(object);
      object.name = nextNumberedName(asset.name, names);
      object.locked = false;
      return object;
    };

    const placed: AssetGroup[] = [];
    const targets = viewportPoint ? [] : this.chooseSnapTargets(create(view));

    if (targets.length === 0) {
      const object = create(view);
      object.setPositionByOrigin(center, "center", "center");
      object.setCoords();
      this.canvas.add(object);
      placed.push(object);
      if (viewportPoint) {
        const target = findSnapTarget(
          this.canvas.getObjects(),
          object,
          SNAP_DISTANCE_PX / this.canvas.getZoom(),
        );
        if (target) this.attachPart(object, target);
      }
    } else {
      targets.forEach((target) => {
        const object = create(view);
        names.add(object.name ?? "");
        this.canvas.add(object);
        this.attachPart(object, target);
        placed.push(object);
      });
    }

    if (asset.type === "garment") {
      // The matching flat goes into the other view at the same position.
      const otherView: ViewId = view === "front" ? "back" : "front";
      const counterpart = create(otherView);
      const source = placed[0];
      counterpart.set({
        left: source.left,
        top: source.top,
        scaleX: source.scaleX,
        scaleY: source.scaleY,
        angle: source.angle,
      });
      // Linked both ways so deleting one side removes the other.
      counterpart.asset = {
        ...counterpart.asset,
        snap: undefined,
        counterpartId: source.id,
      };
      source.asset = { ...source.asset, counterpartId: counterpart.id };
      const other = this.inactiveViews.get(otherView) ?? createEmptyCanvasJson();
      this.inactiveViews.set(otherView, {
        ...other,
        objects: [
          ...other.objects,
          counterpart.toObject() as unknown as Record<string, unknown>,
        ],
      });
    }

    this.canvas.discardActiveObject();
    this.canvas.setActiveObject(
      placed.length === 1
        ? placed[0]
        : new ActiveSelection(placed, { canvas: this.canvas }),
    );
    this.activeRegionId = null;
    this.canvas.requestRenderAll();
    this.commit();
  }

  /** Places an image from the image library. */
  async insertImage(
    image: { imageId: string; name: string },
    viewportPoint?: { x: number; y: number },
  ): Promise<void> {
    const url = await this.images.getUrl(image.imageId);
    if (!url || this.disposed)
      throw new UploadError("That image is no longer available.");
    const object = await FabricImage.fromURL(url);
    object.imageId = image.imageId;
    this.placeUpload(object, image.name, viewportPoint);
  }

  /** Places sanitized SVG markup as editable vector art. */
  async insertSvg(
    markup: string,
    name: string,
    viewportPoint?: { x: number; y: number },
  ): Promise<void> {
    const { objects, options } = await loadSVGFromString(markup);
    const shapes = objects.filter((object): object is FabricObject => object !== null);
    if (shapes.length === 0)
      throw new UploadError(`${name} has no shapes YUME can draw.`);
    if (this.disposed) return;
    const art = util.groupSVGElements(shapes, options);
    if (art instanceof Group) art.getObjects().forEach(assignNewIds);
    this.placeUpload(art, name, viewportPoint);
  }

  /** Fits an upload inside the artboard, centers it on the target and selects it. */
  private placeUpload(
    object: FabricObject,
    name: string,
    viewportPoint?: { x: number; y: number },
  ): void {
    this.ensureSelectTool();
    const fit = Math.min(
      1,
      (this.artboard.width * UPLOAD_FIT) / Math.max(1, object.width),
      (this.artboard.height * UPLOAD_FIT) / Math.max(1, object.height),
    );
    object.scale(fit);
    object.setPositionByOrigin(this.toScenePoint(viewportPoint), "center", "center");
    object.setCoords();
    object.id = crypto.randomUUID();
    // "Moodboard", then "Moodboard 1", "Moodboard 2"… for repeats.
    const names = this.getLayerNames();
    object.name = names.has(name) ? nextNumberedName(name, names) : name;
    object.locked = false;
    this.canvas.add(object);
    this.canvas.discardActiveObject();
    this.canvas.setActiveObject(object);
    this.canvas.requestRenderAll();
    this.commit();
  }

  /**
   * Free anchors a newly inserted part should snap to: on the selected asset
   * first, otherwise the topmost asset with a free anchor. Paired parts get
   * the anchor and its mirror image.
   */
  private chooseSnapTargets(probe: AssetGroup): SnapTarget[] {
    if (!probe.asset.attach) return [];
    const objects = this.canvas.getObjects();
    const occupied = getOccupiedAnchors(objects);
    const free = collectSnapTargets(objects, probe).filter(
      ({ target, anchorIndex }) => !occupied.has(`${target.id}:${anchorIndex}`),
    );
    if (free.length === 0) return [];

    const selected = this.canvas.getActiveObject();
    const order = [...objects].reverse();
    const ranked = [...free].sort((a, b) => {
      const aSelected = a.target === selected ? 0 : 1;
      const bSelected = b.target === selected ? 0 : 1;
      if (aSelected !== bSelected) return aSelected - bSelected;
      return order.indexOf(a.target) - order.indexOf(b.target);
    });
    const first = ranked[0];
    // Garments only snap when the user picked a target (a skirt onto a bodice).
    if (probe.asset.kind === "garment" && first.target !== selected) return [];
    if (!probe.asset.paired) return [first];

    // The mirror anchor may sit on another part (each sleeve has its own
    // cuff), so pair by the garment the parts hang off and the side of it.
    const root = this.getSnapRoot(first.target);
    const side = this.getSideOf(root, first.point);
    const mirror = ranked.find(
      (candidate) =>
        candidate !== first &&
        this.getSnapRoot(candidate.target) === root &&
        this.getSideOf(root, candidate.point) !== side,
    );
    return mirror ? [first, mirror] : [first];
  }

  /** The garment or part at the bottom of a chain of snapped parts. */
  private getSnapRoot(object: AssetGroup): AssetGroup {
    let current = object;
    for (let depth = 0; depth < 8 && current.asset.snap; depth++) {
      const parent = this.findById(current.asset.snap.targetId);
      if (!isAssetGroup(parent)) break;
      current = parent;
    }
    return current;
  }

  /** Which side of a garment's center line a scene point is on. */
  private getSideOf(garment: AssetGroup, point: Point): "left" | "right" {
    const local = point.transform(util.invertTransform(garment.calcTransformMatrix()));
    const left = local.x < 0;
    return left !== garment.flipX ? "left" : "right";
  }

  /** Snaps a part onto a target and puts it above or below in the stack. */
  private attachPart(part: AssetGroup, target: SnapTarget): void {
    snapPart(part, target);
    const objects = this.canvas.getObjects();
    const partIndex = objects.indexOf(part);
    const targetIndex = objects.indexOf(target.target);
    if (partIndex < 0 || targetIndex < 0) return;
    if (shouldStackBelow(part)) {
      if (partIndex > targetIndex) this.canvas.moveObjectTo(part, targetIndex);
    } else if (partIndex < targetIndex) {
      this.canvas.moveObjectTo(part, targetIndex);
    }
  }

  private toScenePoint(viewportPoint?: { x: number; y: number }): Point {
    return viewportPoint
      ? new Point(viewportPoint.x, viewportPoint.y).transform(
          util.invertTransform(this.canvas.viewportTransform),
        )
      : this.getVisibleArtboardCenter();
  }

  /** Center of the part of the artboard currently in view (or of the artboard). */
  private getVisibleArtboardCenter(): Point {
    const inverse = util.invertTransform(this.canvas.viewportTransform);
    const viewCenter = new Point(this.canvas.width / 2, this.canvas.height / 2).transform(
      inverse,
    );
    return new Point(
      Math.min(Math.max(viewCenter.x, 0), this.artboard.width),
      Math.min(Math.max(viewCenter.y, 0), this.artboard.height),
    );
  }

  private getLayerNames(): Set<string> {
    return new Set(this.canvas.getObjects().map((object) => object.name ?? ""));
  }

  // ---------------------------------------------------------------------------
  // Selection-based commands
  // ---------------------------------------------------------------------------

  private getSelectedObjects(): FabricObject[] {
    return this.canvas.getActiveObjects();
  }

  private getEditableSelection(): FabricObject[] {
    return this.getSelectedObjects().filter((object) => !object.locked);
  }

  /** The single selected, unlocked garment or part. */
  private getSelectedAsset(): AssetGroup | null {
    const objects = this.getEditableSelection();
    return objects.length === 1 && isAssetGroup(objects[0]) ? objects[0] : null;
  }

  selectAll(): void {
    this.ensureSelectTool();
    const objects = this.canvas
      .getObjects()
      .filter((object) => object.visible && !object.locked);
    this.canvas.discardActiveObject();
    if (objects.length === 1) {
      this.canvas.setActiveObject(objects[0]);
    } else if (objects.length > 1) {
      this.canvas.setActiveObject(new ActiveSelection(objects, { canvas: this.canvas }));
    }
    this.canvas.requestRenderAll();
    this.emitState();
  }

  clearSelection(): void {
    const active = this.canvas.getActiveObject();
    if (active instanceof Textbox && active.isEditing) active.exitEditing();
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.emitState();
  }

  deleteSelection(): void {
    const objects = this.getEditableSelection();
    if (objects.length === 0) return;
    this.canvas.discardActiveObject();
    this.canvas.remove(...objects);
    this.removeCounterparts(objects);
    this.canvas.requestRenderAll();
    this.commit();
  }

  /** Removes the other-view flats of deleted garments. */
  private removeCounterparts(deleted: FabricObject[]): void {
    const ids = new Set(
      getAssetGroups(deleted)
        .map((group) => (group as AssetGroup).asset.counterpartId)
        .filter((id): id is string => Boolean(id)),
    );
    if (ids.size === 0) return;
    this.inactiveViews.forEach((json, viewId) => {
      const objects = json.objects.filter(
        (object) => !(typeof object.id === "string" && ids.has(object.id)),
      );
      if (objects.length !== json.objects.length) {
        this.inactiveViews.set(viewId, { ...json, objects });
      }
    });
  }

  async copySelection(): Promise<void> {
    const active = this.canvas.getActiveObject();
    if (!active || this.isEditingText()) return;
    this.clipboard = await active.clone();
    this.emitState();
  }

  async paste(): Promise<void> {
    if (!this.clipboard) return;
    await this.pasteObject(this.clipboard);
    // Shift the stored copy so repeated pastes cascade instead of stacking.
    this.clipboard.set({
      left: this.clipboard.left + PASTE_OFFSET,
      top: this.clipboard.top + PASTE_OFFSET,
    });
  }

  async duplicateSelection(): Promise<void> {
    const active = this.canvas.getActiveObject();
    if (!active || this.isEditingText() || this.busy) return;
    // Place duplicates directly above the originals, like design tools do.
    const all = this.canvas.getObjects();
    const topIndex = Math.max(...this.getSelectedObjects().map((o) => all.indexOf(o)));
    await this.pasteObject(active, topIndex + 1);
  }

  /** Clones `source` onto the canvas, at `stackIndex` or on top by default. */
  private async pasteObject(source: FabricObject, stackIndex?: number): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const clone = await source.clone();
      this.canvas.discardActiveObject();
      clone.set({ left: clone.left + PASTE_OFFSET, top: clone.top + PASTE_OFFSET });

      const pasted = clone instanceof ActiveSelection ? clone.getObjects() : [clone];
      const names = this.getLayerNames();
      for (const object of pasted) {
        assignNewIds(object);
        object.locked = false;
        object.name = nextLayerName(getLayerKind(object), names);
        if (isAssetGroup(object)) {
          // A copy is a new garment or part: keep its name, drop the snap link.
          object.name = nextNumberedName(this.getAssetName(object), names);
          object.asset = { ...object.asset, snap: undefined, counterpartId: undefined };
        }
        names.add(object.name);
        hydrateTextiles(object);
        applyLockState(object);
      }

      if (stackIndex === undefined) this.canvas.add(...pasted);
      else this.canvas.insertAt(stackIndex, ...pasted);
      if (clone instanceof ActiveSelection) {
        clone.canvas = this.canvas;
        clone.setCoords();
      }
      this.canvas.setActiveObject(clone);
      this.canvas.requestRenderAll();
    } finally {
      this.busy = false;
    }
    this.commit();
  }

  private getAssetName(object: AssetGroup): string {
    return getLibraryAsset(object.asset.libraryId)?.name ?? getLayerKind(object);
  }

  groupSelection(): void {
    const active = this.canvas.getActiveObject();
    if (!(active instanceof ActiveSelection)) return;
    const all = this.canvas.getObjects();
    const objects = active
      .getObjects()
      .filter((object) => !object.locked)
      .sort((a, b) => all.indexOf(a) - all.indexOf(b));
    if (objects.length < 2) return;

    const topIndex = all.indexOf(objects[objects.length - 1]);
    this.canvas.discardActiveObject();
    this.canvas.remove(...objects);

    const group = new Group(objects);
    group.id = crypto.randomUUID();
    group.name = nextLayerName("group", this.getLayerNames());
    group.locked = false;
    this.canvas.insertAt(topIndex - objects.length + 1, group);
    this.canvas.setActiveObject(group);
    this.canvas.requestRenderAll();
    this.commit();
  }

  ungroupSelection(): void {
    const group = this.canvas.getActiveObject();
    if (
      !(group instanceof Group) ||
      group instanceof ActiveSelection ||
      group.locked ||
      // Garments and parts are kept whole so their regions keep working.
      isAssetGroup(group)
    ) {
      return;
    }
    const index = this.canvas.getObjects().indexOf(group);
    this.canvas.discardActiveObject();
    const items = group.removeAll();
    this.canvas.remove(group);
    this.canvas.insertAt(index, ...items);
    items.forEach(applyLockState);
    if (items.length > 0) {
      this.canvas.setActiveObject(
        items.length === 1
          ? items[0]
          : new ActiveSelection(items, { canvas: this.canvas }),
      );
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  arrange(action: ArrangeAction): void {
    const all = this.canvas.getObjects();
    const objects = this.getEditableSelection().sort(
      (a, b) => all.indexOf(a) - all.indexOf(b),
    );
    if (objects.length === 0) return;

    switch (action) {
      case "front":
        objects.forEach((object) => this.canvas.bringObjectToFront(object));
        break;
      case "back":
        [...objects].reverse().forEach((object) => this.canvas.sendObjectToBack(object));
        break;
      case "forward":
        [...objects]
          .reverse()
          .forEach((object) => this.canvas.bringObjectForward(object));
        break;
      case "backward":
        objects.forEach((object) => this.canvas.sendObjectBackwards(object));
        break;
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  /** Aligns the selection (as one block) to the artboard. */
  alignToArtboard(action: AlignAction): void {
    const active = this.canvas.getActiveObject();
    if (!active || this.getEditableSelection().length === 0) return;
    const box = active.getBoundingRect();
    const { width, height } = this.artboard;
    let dx = 0;
    let dy = 0;
    switch (action) {
      case "left":
        dx = -box.left;
        break;
      case "center":
        dx = width / 2 - (box.left + box.width / 2);
        break;
      case "right":
        dx = width - (box.left + box.width);
        break;
      case "top":
        dy = -box.top;
        break;
      case "middle":
        dy = height / 2 - (box.top + box.height / 2);
        break;
      case "bottom":
        dy = height - (box.top + box.height);
        break;
    }
    this.moveActiveBy(dx, dy);
    this.commit();
  }

  nudge(dx: number, dy: number): void {
    if (this.getEditableSelection().length === 0) return;
    this.moveActiveBy(dx, dy);
    this.commitSoon();
  }

  private moveActiveBy(dx: number, dy: number): void {
    const active = this.canvas.getActiveObject();
    if (!active) return;
    active.set({ left: active.left + dx, top: active.top + dy });
    active.setCoords();
    this.detachIfMovedAway(active);
    this.followMoved(active);
    this.canvas.requestRenderAll();
    this.emitState();
  }

  /**
   * Applies property edits from the properties panel. `transient` edits come
   * from continuous input (color-picker drags, sliders) and are merged into one
   * undo step; others are recorded immediately.
   */
  updateSelection(update: SelectionUpdate, { transient = false } = {}): void {
    const active = this.canvas.getActiveObject();
    const objects = this.getEditableSelection();
    if (!active || objects.length === 0) return;

    this.applyGeometry(active, update);

    if (update.opacity !== undefined) {
      const opacity = Math.min(100, Math.max(0, update.opacity)) / 100;
      objects.forEach((object) => object.set({ opacity }));
    }

    const leaves = getStyleLeaves(objects);
    if (update.fill !== undefined) {
      leaves
        .filter(canHaveFill)
        .forEach((object) => setColorFill(object, update.fill ?? null));
    }
    if (update.stroke !== undefined) {
      leaves
        .filter(canHaveStroke)
        .forEach((object) => object.set({ stroke: update.stroke ?? null }));
    }
    if (update.strokeWidth !== undefined) {
      const strokeWidth = Math.min(200, Math.max(0, update.strokeWidth));
      leaves.filter(canHaveStroke).forEach((object) => {
        object.set({ strokeWidth });
        // Stitch lines keep their dash proportions at any width.
        if (object.brush === "stitch")
          object.set({ strokeDashArray: stitchDashArray(strokeWidth) });
      });
    }

    const texts = leaves.filter((object): object is Textbox => object instanceof Textbox);
    if (texts.length > 0) {
      const textUpdate: Partial<
        Pick<Textbox, "fontFamily" | "fontSize" | "fontWeight" | "textAlign">
      > = {};
      if (update.fontFamily !== undefined) textUpdate.fontFamily = update.fontFamily;
      if (update.fontSize !== undefined) {
        textUpdate.fontSize = Math.min(1000, Math.max(4, update.fontSize));
      }
      if (update.fontWeight !== undefined) textUpdate.fontWeight = update.fontWeight;
      if (update.textAlign !== undefined) textUpdate.textAlign = update.textAlign;
      if (Object.keys(textUpdate).length > 0) {
        texts.forEach((text) => {
          text.set(textUpdate);
          text.initDimensions();
        });
      }
    }

    objects.forEach((object) => object.setCoords());
    active.setCoords();
    this.markGroupsDirty(objects);
    this.finishEdit(transient);
  }

  private finishEdit(transient: boolean): void {
    this.canvas.requestRenderAll();
    if (transient) {
      this.emitState();
      this.commitSoon();
    } else {
      this.commit();
    }
  }

  /** Groups cache their rendering; style changes inside them must redraw it. */
  private markGroupsDirty(objects: FabricObject[]): void {
    objects.forEach((object) => {
      if (object instanceof Group) {
        object.dirty = true;
        this.markGroupsDirty(object.getObjects());
      }
    });
  }

  private applyGeometry(active: FabricObject, update: SelectionUpdate): void {
    const hasSize = update.width !== undefined || update.height !== undefined;
    const hasPosition = update.x !== undefined || update.y !== undefined;
    if (!hasSize && !hasPosition && update.angle === undefined) return;

    if (update.angle !== undefined) {
      active.rotate(((update.angle % 360) + 360) % 360);
    }

    const topLeft = active.getPointByOrigin("left", "top");
    if (hasSize) {
      if (update.width !== undefined && update.width >= 1) {
        if (active instanceof Textbox)
          active.set({ width: update.width / active.scaleX });
        else if (active.width > 0) active.set({ scaleX: update.width / active.width });
      }
      if (
        update.height !== undefined &&
        update.height >= 1 &&
        active.height > 0 &&
        !(active instanceof Textbox)
      ) {
        active.set({ scaleY: update.height / active.height });
      }
      if (active instanceof Textbox) active.initDimensions();
    }
    const target = new Point(update.x ?? topLeft.x, update.y ?? topLeft.y);
    active.setPositionByOrigin(target, "left", "top");
    active.setCoords();
    // Moving or resizing a snapped part by number detaches it; its own parts follow.
    if (hasPosition || hasSize || update.angle !== undefined) {
      this.detachIfMovedAway(active);
      this.followMoved(active);
    }
  }

  // ---------------------------------------------------------------------------
  // Garment regions, fabrics and lines
  // ---------------------------------------------------------------------------

  /** Chooses which color region of the selected garment or part is edited. */
  setActiveRegion(regionId: string): void {
    const asset = this.getSelectedAsset() ?? this.getSelectedAssetAnyLock();
    if (!asset?.asset.regions.some((region) => region.id === regionId)) return;
    this.activeRegionId = regionId;
    this.canvas.requestRenderAll();
    this.emitState();
  }

  private getSelectedAssetAnyLock(): AssetGroup | null {
    const objects = this.getSelectedObjects();
    return objects.length === 1 && isAssetGroup(objects[0]) ? objects[0] : null;
  }

  private getActiveRegionId(group: AssetGroup): string | null {
    const regions = group.asset.regions;
    if (
      this.activeRegionId &&
      regions.some((region) => region.id === this.activeRegionId)
    ) {
      return this.activeRegionId;
    }
    return regions[0]?.id ?? null;
  }

  /**
   * What a fill edit applies to: a region of the selected garment or part, or
   * the fillable shapes in the selection.
   */
  private getFillTargets(regionId?: string): FabricObject[] {
    const group = this.getSelectedAsset();
    if (group) {
      const id = regionId ?? this.getActiveRegionId(group);
      return id ? getRegionPieces(group, id) : [];
    }
    return getStyleLeaves(this.getEditableSelection()).filter(acceptsTextile);
  }

  /** Sets a region (or the selected shapes) to a solid color. */
  setRegionColor(
    regionId: string | undefined,
    color: string | null,
    { transient = false } = {},
  ): void {
    const targets = this.getFillTargets(regionId);
    if (targets.length === 0) return;
    targets.forEach((target) => setColorFill(target, color));
    this.markGroupsDirty(this.getEditableSelection());
    this.finishEdit(transient);
  }

  /**
   * Sets a fabric or print on a region (or the selected shapes); null returns
   * to a solid fill in the textile's base color.
   */
  setRegionTextile(
    regionId: string | undefined,
    fill: TextileFill | null,
    { transient = false } = {},
  ): void {
    const targets = this.getFillTargets(regionId);
    if (targets.length === 0) return;
    const clean = fill ? sanitizeTextileFill(fill) : null;
    targets.forEach((target) => {
      if (clean) setTextileFill(target, clean);
      else setColorFill(target, getTextileFill(target)?.base ?? toHexColor(target.fill));
    });
    this.markGroupsDirty(this.getEditableSelection());
    this.finishEdit(transient);
  }

  /**
   * Applies a textile from the library. With a drop point, it applies to the
   * region or shape under the pointer (and selects it); otherwise to the active
   * region or the selected shapes. Returns false when there was nothing to apply to.
   */
  applyTextile(textileId: string, viewportPoint?: { x: number; y: number }): boolean {
    if (this.busy) return false;
    if (viewportPoint) this.ensureSelectTool();
    if (viewportPoint && !this.selectFillTargetAt(this.toScenePoint(viewportPoint))) {
      return false;
    }
    const targets = this.getFillTargets();
    const fill = createTextileFill(textileId);
    if (!fill || targets.length === 0) return false;
    // Keep the scale and rotation the user already chose for this spot.
    const current = getTextileFill(targets[0]);
    const next = current ? { ...fill, scale: current.scale, angle: current.angle } : fill;
    this.setRegionTextile(undefined, next);
    return true;
  }

  /** Selects the garment region or shape at a scene point. */
  private selectFillTargetAt(point: Point): boolean {
    const objects = this.canvas.getObjects();
    for (let index = objects.length - 1; index >= 0; index--) {
      const object = objects[index];
      if (!object.visible || object.locked) continue;
      if (isAssetGroup(object)) {
        const region = findRegionAt(object, point);
        if (!region) continue;
        this.canvas.discardActiveObject();
        this.canvas.setActiveObject(object);
        this.activeRegionId = region;
        return true;
      }
      if (
        acceptsTextile(object) &&
        !(object instanceof Group) &&
        object.containsPoint(point)
      ) {
        this.canvas.discardActiveObject();
        this.canvas.setActiveObject(object);
        return true;
      }
    }
    return false;
  }

  /** Line color, stitch color and line weight of the selected garments and parts. */
  setLineStyle(update: LineStyleUpdate, { transient = false } = {}): void {
    const groups = getAssetGroups(this.getEditableSelection()) as AssetGroup[];
    if (groups.length === 0) return;
    const clean: LineStyleUpdate = { ...update };
    if (clean.lineWeight !== undefined) {
      clean.lineWeight = Math.min(
        LINE_WEIGHT_MAX,
        Math.max(LINE_WEIGHT_MIN, clean.lineWeight),
      );
    }
    groups.forEach((group) => {
      group.asset = { ...group.asset, ...clean };
      applyAssetLineStyle(group);
    });
    this.markGroupsDirty(this.getEditableSelection());
    this.finishEdit(transient);
  }

  /** Clears the snap link of a part that was moved off its anchor. */
  private detachIfMovedAway(object: FabricObject): void {
    if (!isAssetGroup(object) || !object.asset.snap) return;
    const target = this.findById(object.asset.snap.targetId);
    const anchor = isAssetGroup(target)
      ? target.asset.anchors[object.asset.snap.anchorIndex]
      : undefined;
    if (!target || !anchor) {
      object.asset = { ...object.asset, snap: undefined };
      return;
    }
    const near = findSnapTarget([target], object, 1 / this.canvas.getZoom());
    if (!near) object.asset = { ...object.asset, snap: undefined };
  }

  /** Moves parts snapped to `object` along with it. */
  private followMoved(object: FabricObject): void {
    if (object instanceof ActiveSelection) return;
    followTarget(this.canvas.getObjects(), object);
  }

  // ---------------------------------------------------------------------------
  // Layers
  // ---------------------------------------------------------------------------

  private findById(id: string): FabricObject | undefined {
    return this.canvas.getObjects().find((object) => object.id === id);
  }

  selectLayer(id: string, additive = false): void {
    const object = this.findById(id);
    if (!object || !object.visible) return;
    this.ensureSelectTool();
    const current = this.getSelectedObjects();

    if (additive && current.length > 0 && !object.locked) {
      const next = current.includes(object)
        ? current.filter((item) => item !== object)
        : [...current, object];
      const unlocked = next.filter((item) => !item.locked);
      this.canvas.discardActiveObject();
      if (unlocked.length === 1) this.canvas.setActiveObject(unlocked[0]);
      else if (unlocked.length > 1) {
        this.canvas.setActiveObject(
          new ActiveSelection(unlocked, { canvas: this.canvas }),
        );
      }
    } else {
      this.canvas.discardActiveObject();
      this.canvas.setActiveObject(object);
    }
    this.canvas.requestRenderAll();
    this.emitState();
  }

  setLayerVisibility(id: string, visible: boolean): void {
    const object = this.findById(id);
    if (!object) return;
    if (!visible && this.getSelectedObjects().includes(object)) {
      this.canvas.discardActiveObject();
    }
    object.set({ visible });
    this.canvas.requestRenderAll();
    this.commit();
  }

  setLayerLocked(id: string, locked: boolean): void {
    const object = this.findById(id);
    if (!object) return;
    const wasSelected = this.getSelectedObjects().includes(object);
    if (wasSelected) this.canvas.discardActiveObject();
    object.locked = locked;
    applyLockState(object);
    if (wasSelected) this.canvas.setActiveObject(object);
    this.canvas.requestRenderAll();
    this.commit();
  }

  renameLayer(id: string, name: string): boolean {
    const object = this.findById(id);
    const clean = sanitizeLayerName(name);
    if (!object || !clean) return false;
    object.name = clean;
    this.commit();
    return true;
  }

  /** Moves a layer to a stacking index (0 = bottom). */
  moveLayer(id: string, index: number): void {
    const object = this.findById(id);
    if (!object) return;
    const max = this.canvas.getObjects().length - 1;
    this.canvas.moveObjectTo(object, Math.min(max, Math.max(0, index)));
    this.canvas.requestRenderAll();
    this.commit();
  }

  // ---------------------------------------------------------------------------
  // Tools & viewport
  // ---------------------------------------------------------------------------

  setTool(tool: Tool): void {
    if (tool !== "pen") this.finishPenPath();
    this.tool = tool;
    this.applyInteractionMode();
    this.emitState();
  }

  /** Back to the select tool (e.g. before inserting or selecting something). */
  private ensureSelectTool(): void {
    if (this.tool !== "select") this.setTool("select");
  }

  setBrush(update: Partial<BrushSettings>): void {
    this.brush = sanitizeBrush(update, this.brush);
    if (this.tool === "brush") this.configureBrush();
    this.emitState();
  }

  setPen(update: Partial<PenSettings>): void {
    this.pen = sanitizePen(update, this.pen);
    this.canvas.requestRenderAll();
    this.emitState();
  }

  setEraser(update: Partial<EraserSettings>): void {
    this.eraser = sanitizeEraser(update, this.eraser);
    if (this.tool === "eraser") this.applyInteractionMode();
    this.emitState();
  }

  /**
   * Keys for the active drawing tool, checked before the global shortcuts.
   * Returns true when the key was used.
   */
  handleToolKey(event: KeyboardEvent): boolean {
    if (this.tool === "pen" && this.penTool.drawing) {
      if (event.key === "Enter" || event.key === "Escape") {
        this.finishPenPath();
        return true;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        this.penTool.removeLastNode();
        this.emitState();
        return true;
      }
    }
    if (event.key === "Escape" && this.tool !== "select" && this.tool !== "hand") {
      this.setTool("select");
      return true;
    }
    return false;
  }

  private finishPenPath(): void {
    if (this.penTool.drawing) this.penTool.finish(false);
  }

  private addPenPath(pathData: string, closed: boolean): void {
    const path = new Path(pathData, {
      stroke: this.pen.stroke,
      strokeWidth: this.pen.strokeWidth,
      fill: closed ? this.pen.fill : null,
      strokeLineCap: "round",
      strokeLineJoin: "round",
      strokeUniform: true,
    });
    path.id = crypto.randomUUID();
    path.name = nextLayerName("path", this.getLayerNames());
    path.locked = false;
    this.canvas.add(path);
    this.canvas.requestRenderAll();
    this.commit();
  }

  private configureBrush(): void {
    const { style, color, size } = this.brush;
    const brush = new PencilBrush(this.canvas);
    brush.width = size;
    brush.color =
      style === "marker" ? new Color(color).setAlpha(MARKER_OPACITY).toRgba() : color;
    brush.strokeLineCap = "round";
    brush.strokeLineJoin = "round";
    brush.strokeDashArray = style === "stitch" ? stitchDashArray(size) : null;
    brush.decimate = 1.5;
    this.canvas.freeDrawingBrush = brush;
  }

  /** Turns a finished brush stroke into a named, erasable layer. */
  private finishBrushStroke(path: Path): void {
    const { style, color } = this.brush;
    path.set({
      stroke: color,
      opacity: style === "marker" ? MARKER_OPACITY : 1,
    });
    path.brush = style;
    path.id = crypto.randomUUID();
    path.name = nextLayerName("drawing", this.getLayerNames());
    path.locked = false;
    this.commit();
  }

  private getEraserCursor(): string {
    const size = Math.round(this.eraser.size);
    const r = size / 2;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size + 2}" height="${size + 2}">` +
      `<circle cx="${r + 1}" cy="${r + 1}" r="${r}" fill="rgba(255,255,255,0.35)" ` +
      `stroke="${CANVAS_COLORS.plum}" stroke-width="1.5"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${r + 1} ${r + 1}, crosshair`;
  }

  /** Space-bar panning: temporary hand tool while the key is held. */
  setTemporaryHand(active: boolean): void {
    if (this.temporaryHand === active) return;
    this.temporaryHand = active;
    if (!active) this.panStart = null;
    this.applyInteractionMode();
  }

  private isHandActive(): boolean {
    return this.tool === "hand" || this.temporaryHand;
  }

  private applyInteractionMode(): void {
    const hand = this.isHandActive();
    const selecting = !hand && this.tool === "select";
    if (!selecting) this.canvas.discardActiveObject();

    this.canvas.isDrawingMode = !hand && this.tool === "brush";
    if (this.canvas.isDrawingMode) this.configureBrush();
    this.canvas.selection = selecting;
    this.canvas.skipTargetFind = !selecting;

    let cursor = "default";
    if (hand) cursor = "grab";
    else if (this.tool === "pen") cursor = "crosshair";
    else if (this.tool === "eraser") cursor = this.getEraserCursor();
    this.canvas.defaultCursor = cursor;
    this.canvas.freeDrawingCursor = "crosshair";
    this.canvas.setCursor(cursor);
    this.canvas.requestRenderAll();
  }

  zoomIn(): void {
    this.zoomTo(stepZoom(this.canvas.getZoom(), "in"));
  }

  zoomOut(): void {
    this.zoomTo(stepZoom(this.canvas.getZoom(), "out"));
  }

  /** Zooms around a viewport point (defaults to the viewport center). */
  zoomTo(zoom: number, point?: Point): void {
    const center = point ?? new Point(this.canvas.width / 2, this.canvas.height / 2);
    this.canvas.zoomToPoint(center, clampZoom(zoom));
    this.canvas.requestRenderAll();
    this.emitState();
  }

  fitToScreen(): void {
    const transform = fitArtboardTransform(
      { width: this.canvas.width, height: this.canvas.height },
      this.artboard,
    );
    this.canvas.setViewportTransform(transform as TMat2D);
    this.canvas.requestRenderAll();
    this.emitState();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (width === 0 || height === 0) return;

    const dx = (width - this.canvas.width) / 2;
    const dy = (height - this.canvas.height) / 2;
    this.canvas.setDimensions({ width, height });

    if (!this.hasFitted) {
      this.hasFitted = true;
      this.fitToScreen();
      return;
    }
    // Keep the content centered while panels open/close.
    this.canvas.relativePan(new Point(dx, dy));
    this.canvas.requestRenderAll();
  }

  // ---------------------------------------------------------------------------
  // Fabric events
  // ---------------------------------------------------------------------------

  private bindCanvasEvents(): void {
    const canvas = this.canvas;

    canvas.on("before:render", ({ ctx }) => {
      drawArtboard(ctx, canvas.viewportTransform, this.artboard);
    });
    canvas.on("after:render", ({ ctx }) => this.drawOverlays(ctx));

    const onSelectionChange = () => {
      this.activeRegionId = null;
      this.emitState();
    };
    canvas.on("selection:created", onSelectionChange);
    canvas.on("selection:updated", onSelectionChange);
    canvas.on("selection:cleared", onSelectionChange);

    // Live geometry while transforming; committed on `object:modified`.
    canvas.on("object:moving", ({ target }) => {
      this.snapWhileDragging(target);
      this.followMoved(target);
      this.scheduleEmit();
    });
    const onTransform = ({ target }: { target: FabricObject }) => {
      // Resizing or rotating a snapped part on its own detaches it.
      if (isAssetGroup(target) && target.asset.snap) {
        target.asset = { ...target.asset, snap: undefined };
      }
      this.followMoved(target);
      this.scheduleEmit();
    };
    canvas.on("object:scaling", onTransform);
    canvas.on("object:rotating", onTransform);
    canvas.on("object:resizing", () => this.scheduleEmit());
    canvas.on("object:modified", ({ target }) => {
      this.finishDrag(target);
      this.commit();
    });

    canvas.on("text:changed", () => this.scheduleEmit());
    canvas.on("text:editing:exited", ({ target }) => {
      if (target instanceof Textbox && target.text.trim() === "") {
        canvas.remove(target);
        canvas.requestRenderAll();
      }
      this.commit();
    });

    canvas.on("mouse:wheel", (event) => this.handleWheel(event));
    canvas.on("path:created", ({ path }) => {
      if (path instanceof Path) this.finishBrushStroke(path);
    });
    canvas.on("mouse:down", (event) => {
      this.handlePanStart(event);
      if (this.isHandActive()) return;
      if (this.tool === "pen") {
        this.penTool.pointerDown(event.scenePoint, event.e.shiftKey);
        this.emitState();
      } else if (this.tool === "eraser") {
        this.eraserTool.down(event.scenePoint);
      } else {
        this.pickRegion(event);
      }
    });
    canvas.on("mouse:move", (event) => {
      this.handlePanMove(event);
      if (this.isHandActive()) return;
      if (this.tool === "pen")
        this.penTool.pointerMove(event.scenePoint, event.e.shiftKey);
      else if (this.tool === "eraser") this.eraserTool.move(event.scenePoint);
    });
    canvas.on("mouse:up", () => {
      this.handlePanEnd();
      if (this.tool === "pen") this.penTool.pointerUp();
      if (this.tool === "eraser" && this.eraserTool.up() > 0) this.commit();
      if (this.snapGuide) {
        this.snapGuide = null;
        canvas.requestRenderAll();
      }
    });
  }

  /** Clicking a garment selects the region under the pointer for editing. */
  private pickRegion({ target, scenePoint }: TPointerEventInfo): void {
    if (this.isHandActive() || !isAssetGroup(target)) return;
    const region = findRegionAt(target, scenePoint);
    if (region && region !== this.activeRegionId) {
      this.activeRegionId = region;
      this.canvas.requestRenderAll();
      this.emitState();
    }
  }

  /** Snaps a dragged part onto the nearest matching anchor. */
  private snapWhileDragging(target: FabricObject): void {
    if (!isAssetGroup(target) || !target.asset.attach) return;
    const objects = this.canvas.getObjects();
    const candidates = collectSnapTargets(objects, target);
    if (candidates.length === 0) return;
    const snap = findSnapTarget(
      objects,
      target,
      SNAP_DISTANCE_PX / this.canvas.getZoom(),
    );
    if (snap) snapPart(target, snap);
    else if (target.asset.snap) target.asset = { ...target.asset, snap: undefined };
    this.pendingSnap = snap;
    this.snapGuide = {
      points: candidates.map((candidate) => candidate.point),
      active: snap?.point ?? null,
    };
  }

  private finishDrag(target: FabricObject | undefined): void {
    if (this.pendingSnap && target && isAssetGroup(target)) {
      this.attachPart(target, this.pendingSnap);
    }
    this.pendingSnap = null;
    if (target) this.followMoved(target);
    this.snapGuide = null;
  }

  /** Region highlight on the selected garment and snap guides while dragging. */
  private drawOverlays(ctx: CanvasRenderingContext2D): void {
    // Fabric fires `after:render` for its top layer and for exports too; overlays
    // belong only on the main canvas (anywhere else they go stale or get saved).
    if (ctx !== this.canvas.getContext()) return;
    const vpt = this.canvas.viewportTransform;
    if (this.tool === "pen") this.penTool.draw(ctx, vpt);
    const asset = this.getSelectedAssetAnyLock();
    if (asset && !this.snapGuide && asset.asset.regions.length > 1) {
      const regionId = this.getActiveRegionId(asset);
      if (regionId) strokeRegion(ctx, vpt, asset, regionId, CANVAS_COLORS.plum);
    }
    if (!this.snapGuide) return;
    ctx.save();
    this.snapGuide.points.forEach((point) => {
      const screen = point.transform(vpt);
      const active =
        this.snapGuide?.active !== null &&
        this.snapGuide?.active !== undefined &&
        point.eq(this.snapGuide.active);
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, active ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = active ? CANVAS_COLORS.plum : "#ffffff";
      ctx.strokeStyle = CANVAS_COLORS.plum;
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  private handleWheel({ e }: TPointerEventInfo<WheelEvent>): void {
    e.preventDefault();
    e.stopPropagation();
    const dx = wheelDeltaToPixels(e.deltaX, e.deltaMode, this.canvas.width);
    const dy = wheelDeltaToPixels(e.deltaY, e.deltaMode, this.canvas.height);

    if (e.ctrlKey || e.metaKey) {
      // Pinch-zoom on trackpads arrives as ctrl+wheel.
      const zoom = this.canvas.getZoom() * Math.pow(0.99, dy);
      this.zoomTo(zoom, new Point(e.offsetX, e.offsetY));
      return;
    }
    if (e.shiftKey && dx === 0) {
      this.canvas.relativePan(new Point(-dy, 0));
    } else {
      this.canvas.relativePan(new Point(-dx, -dy));
    }
    this.canvas.requestRenderAll();
  }

  /** Two-finger pan and pinch zoom from a touchscreen. */
  private applyTouchGesture({ scale, center, pan }: GestureStep): void {
    this.canvas.relativePan(new Point(pan.x, pan.y));
    this.zoomTo(this.canvas.getZoom() * scale, new Point(center.x, center.y));
  }

  private handlePanStart({ viewportPoint }: TPointerEventInfo): void {
    if (!this.isHandActive()) return;
    this.panStart = viewportPoint;
    this.canvas.setCursor("grabbing");
  }

  private handlePanMove({ viewportPoint }: TPointerEventInfo): void {
    if (!this.panStart) return;
    this.canvas.relativePan(viewportPoint.subtract(this.panStart));
    this.panStart = viewportPoint;
    this.canvas.setCursor("grabbing");
    this.canvas.requestRenderAll();
  }

  private handlePanEnd(): void {
    if (!this.panStart) return;
    this.panStart = null;
    this.canvas.setCursor(this.isHandActive() ? "grab" : "default");
  }

  /**
   * The color of the design at a viewport point (for the eyedropper), without
   * selection controls or overlays. Null outside the artboard and its content.
   */
  sampleColorAt(viewportPoint: { x: number; y: number }): string | null {
    const pixel = this.canvas
      .toCanvasElement(1, {
        left: Math.floor(viewportPoint.x),
        top: Math.floor(viewportPoint.y),
        width: 1,
        height: 1,
      })
      .getContext("2d")
      ?.getImageData(0, 0, 1, 1).data;
    if (!pixel || pixel[3] === 0) return null;
    // Blend see-through pixels onto white, the color of the artboard.
    const alpha = pixel[3] / 255;
    return `#${[pixel[0], pixel[1], pixel[2]]
      .map((channel) => Math.round(channel * alpha + 255 * (1 - alpha)))
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")}`;
  }

  // ---------------------------------------------------------------------------
  // State for React
  // ---------------------------------------------------------------------------

  isEditingText(): boolean {
    const active = this.canvas.getActiveObject();
    return active instanceof Textbox && active.isEditing;
  }

  private scheduleEmit(): void {
    if (this.syncFrame !== null) return;
    this.syncFrame = requestAnimationFrame(() => {
      this.syncFrame = null;
      this.emitState();
    });
  }

  private emitState(): void {
    if (this.disposed) return;
    this.onStateChange(this.getState());
  }

  getState(): EditorState {
    const selected = new Set(this.getSelectedObjects());
    const layers: LayerItem[] = this.canvas
      .getObjects()
      .map((object) => ({
        id: object.id ?? "",
        name: object.name ?? "Element",
        kind: getLayerKind(object),
        visible: object.visible,
        locked: Boolean(object.locked),
        selected: selected.has(object),
      }))
      .reverse();

    return {
      tool: this.tool,
      brush: { ...this.brush },
      pen: { ...this.pen },
      eraser: { ...this.eraser },
      penDrawing: this.penTool.drawing,
      zoom: this.canvas.getZoom(),
      activeViewId: this.activeViewId,
      layers,
      selection: this.getSelectionState(),
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      hasClipboard: this.clipboard !== null,
    };
  }

  private getAssetSelection(group: AssetGroup): AssetSelection {
    const regions = group.asset.regions.map(({ id, label }) => {
      const piece = getRegionPieces(group, id)[0];
      const textile = piece ? getTextileFill(piece) : null;
      return {
        id,
        label,
        color: textile ? textile.base : piece ? toHexColor(piece.fill) : null,
        textile,
      };
    });
    return {
      kind: group.asset.kind,
      regions,
      activeRegionId: this.getActiveRegionId(group),
      lineColor: group.asset.lineColor,
      stitchColor: group.asset.stitchColor,
      lineWeight: group.asset.lineWeight,
      snapped: Boolean(group.asset.snap),
    };
  }

  private getSelectionState(): SelectionState | null {
    const active = this.canvas.getActiveObject();
    const objects = this.getSelectedObjects();
    if (!active || objects.length === 0) return null;

    const leaves = getStyleLeaves(objects);
    const fillable = leaves.find(canHaveFill);
    const textileTarget = leaves.find(acceptsTextile);
    const stroked = leaves.find(canHaveStroke);
    const firstText = leaves.find(
      (object): object is Textbox => object instanceof Textbox,
    );
    const topLeft = active.getPointByOrigin("left", "top");
    const isMultiple = active instanceof ActiveSelection;
    const fillTextile = fillable ? getTextileFill(fillable) : null;

    return {
      ids: objects.map((object) => object.id ?? ""),
      kind: isMultiple ? "multiple" : getLayerKind(active),
      x: round(topLeft.x),
      y: round(topLeft.y),
      width: round(active.width * active.scaleX),
      height: round(active.height * active.scaleY),
      angle: round(active.angle, 1),
      opacity: round((isMultiple ? objects[0].opacity : active.opacity) * 100),
      hasFill: Boolean(fillable),
      fill: fillTextile ? fillTextile.base : fillable ? toHexColor(fillable.fill) : null,
      fillTextile,
      canUseTextile: Boolean(textileTarget),
      hasStroke: Boolean(stroked),
      stroke: stroked ? toHexColor(stroked.stroke) : null,
      strokeWidth: stroked ? round(stroked.strokeWidth, 1) : 0,
      text: firstText
        ? {
            fontFamily: firstText.fontFamily,
            fontSize: round(firstText.fontSize),
            fontWeight: Number(firstText.fontWeight) || 400,
            textAlign: (["left", "center", "right"].includes(firstText.textAlign)
              ? firstText.textAlign
              : "left") as TextAlign,
          }
        : null,
      asset: !isMultiple && isAssetGroup(active) ? this.getAssetSelection(active) : null,
      hasAssets: getAssetGroups(objects).length > 0,
      locked: objects.every((object) => object.locked),
      canGroup: isMultiple && objects.filter((object) => !object.locked).length > 1,
      canUngroup:
        !isMultiple && active instanceof Group && !active.locked && !isAssetGroup(active),
    };
  }
}
