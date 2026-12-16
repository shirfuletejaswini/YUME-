import {
  ActiveSelection,
  Canvas,
  Color,
  type FabricObject,
  Group,
  Line,
  Point,
  type TMat2D,
  type TPointerEventInfo,
  Textbox,
  util,
} from "fabric";

import {
  CANVAS_COLORS,
  COMMIT_DELAY_MS,
  FONT_OPTIONS,
  FONT_WEIGHT_OPTIONS,
  HISTORY_LIMIT,
  PASTE_OFFSET,
} from "../constants";
import type { FabricCanvasJson } from "./document";
import { SnapshotHistory } from "./history";
import { drawArtboard } from "./fabric/artboard";
import {
  applyLockState,
  assignNewIds,
  createElement,
  ensureIdentity,
  getLayerKind,
  getLeafObjects,
  type InsertableKind,
  type LayerKind,
  nextLayerName,
  sanitizeLayerName,
} from "./fabric/elements";
import { configureFabric } from "./fabric/setup";
import {
  clampZoom,
  fitArtboardTransform,
  type Size,
  stepZoom,
  wheelDeltaToPixels,
} from "./fabric/viewport";

export type Tool = "select" | "hand";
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
  /** False when nothing selected has an outline (e.g. only text). */
  hasStroke: boolean;
  stroke: string | null;
  strokeWidth: number;
  text: TextProperties | null;
  locked: boolean;
  canGroup: boolean;
  canUngroup: boolean;
}

export interface EditorState {
  tool: Tool;
  zoom: number;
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

export interface EditorControllerOptions {
  host: HTMLElement;
  artboard: Size;
  initialCanvas: FabricCanvasJson;
  /** Called whenever UI-relevant state changes. */
  onStateChange: (state: EditorState) => void;
  /** Called after every committed document change (drives autosave). */
  onDocumentChange: () => void;
}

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
 * Canvas text can't wait for web fonts the way CSS does: text measured with a
 * fallback font stays mis-sized. Load every editor font before rendering.
 */
async function preloadFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const loads = FONT_OPTIONS.flatMap((font) =>
    FONT_WEIGHT_OPTIONS.map((weight) =>
      document.fonts.load(`${weight.value} 40px "${font.value}"`),
    ),
  );
  // A missing font must not block the editor; text falls back to system fonts.
  await Promise.allSettled(loads);
}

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
  private readonly resizeObserver: ResizeObserver;

  private tool: Tool = "select";
  private temporaryHand = false;
  private panStart: Point | null = null;
  private clipboard: FabricObject | null = null;
  private busy = false;
  private disposed = false;
  private hasFitted = false;
  private commitTimer: ReturnType<typeof setTimeout> | null = null;
  private syncFrame: number | null = null;

  private constructor(options: EditorControllerOptions) {
    configureFabric();
    this.host = options.host;
    this.artboard = options.artboard;
    this.onStateChange = options.onStateChange;
    this.onDocumentChange = options.onDocumentChange;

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

    this.bindCanvasEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.host);
  }

  /** Creates the controller and loads the initial canvas content. */
  static async create(options: EditorControllerOptions): Promise<EditorController> {
    await preloadFonts();
    const controller = new EditorController(options);
    await controller.loadCanvas(options.initialCanvas);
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

  serialize(): FabricCanvasJson {
    return this.canvas.toObject() as FabricCanvasJson;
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
    return JSON.stringify(this.serialize());
  }

  private async loadCanvas(json: FabricCanvasJson): Promise<void> {
    await this.canvas.loadFromJSON(json);
    const names = new Set<string>();
    this.canvas.getObjects().forEach((object) => {
      if (object.name) names.add(object.name);
    });
    this.canvas.getObjects().forEach((object) => {
      ensureIdentity(object, names);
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
    this.flushPendingCommit();
    await this.restore(this.history.undo());
  }

  async redo(): Promise<void> {
    this.flushPendingCommit();
    await this.restore(this.history.redo());
  }

  private async restore(snapshot: string | null): Promise<void> {
    if (snapshot === null || this.busy || this.disposed) return;
    this.busy = true;
    try {
      this.canvas.discardActiveObject();
      await this.loadCanvas(JSON.parse(snapshot) as FabricCanvasJson);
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
    const center = viewportPoint
      ? new Point(viewportPoint.x, viewportPoint.y).transform(
          util.invertTransform(this.canvas.viewportTransform),
        )
      : this.getVisibleArtboardCenter();
    if (this.isHandActive()) this.setTool("select");
    const object = createElement(kind, center);
    object.id = crypto.randomUUID();
    object.name = nextLayerName(getLayerKind(object), this.getLayerNames());
    object.locked = false;
    this.canvas.add(object);
    this.canvas.setActiveObject(object);
    this.canvas.requestRenderAll();
    this.commit();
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

  selectAll(): void {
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
    this.canvas.requestRenderAll();
    this.commit();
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
        names.add(object.name);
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
    if (!(group instanceof Group) || group instanceof ActiveSelection || group.locked) {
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

    const leaves = getLeafObjects(objects);
    if (update.fill !== undefined) {
      leaves
        .filter((object) => !(object instanceof Line))
        .forEach((object) => object.set({ fill: update.fill ?? null }));
    }
    if (update.stroke !== undefined) {
      leaves
        .filter((object) => !(object instanceof Textbox))
        .forEach((object) => object.set({ stroke: update.stroke ?? null }));
    }
    if (update.strokeWidth !== undefined) {
      const strokeWidth = Math.min(200, Math.max(0, update.strokeWidth));
      leaves
        .filter((object) => !(object instanceof Textbox))
        .forEach((object) => object.set({ strokeWidth }));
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
    this.canvas.requestRenderAll();
    if (transient) {
      this.emitState();
      this.commitSoon();
    } else {
      this.commit();
    }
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
    this.tool = tool;
    this.applyInteractionMode();
    this.emitState();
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
    if (hand) this.canvas.discardActiveObject();
    this.canvas.selection = !hand;
    this.canvas.skipTargetFind = hand;
    this.canvas.defaultCursor = hand ? "grab" : "default";
    this.canvas.setCursor(this.canvas.defaultCursor);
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

    canvas.on("selection:created", () => this.emitState());
    canvas.on("selection:updated", () => this.emitState());
    canvas.on("selection:cleared", () => this.emitState());

    // Live geometry while transforming; committed on `object:modified`.
    const scheduleSync = () => this.scheduleEmit();
    canvas.on("object:moving", scheduleSync);
    canvas.on("object:scaling", scheduleSync);
    canvas.on("object:rotating", scheduleSync);
    canvas.on("object:resizing", scheduleSync);
    canvas.on("object:modified", () => this.commit());

    canvas.on("text:changed", scheduleSync);
    canvas.on("text:editing:exited", ({ target }) => {
      if (target instanceof Textbox && target.text.trim() === "") {
        canvas.remove(target);
        canvas.requestRenderAll();
      }
      this.commit();
    });

    canvas.on("mouse:wheel", (event) => this.handleWheel(event));
    canvas.on("mouse:down", (event) => this.handlePanStart(event));
    canvas.on("mouse:move", (event) => this.handlePanMove(event));
    canvas.on("mouse:up", () => this.handlePanEnd());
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
      zoom: this.canvas.getZoom(),
      layers,
      selection: this.getSelectionState(),
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
      hasClipboard: this.clipboard !== null,
    };
  }

  private getSelectionState(): SelectionState | null {
    const active = this.canvas.getActiveObject();
    const objects = this.getSelectedObjects();
    if (!active || objects.length === 0) return null;

    const leaves = getLeafObjects(objects);
    const fillable = leaves.find((object) => !(object instanceof Line));
    const stroked = leaves.find((object) => !(object instanceof Textbox));
    const firstText = leaves.find(
      (object): object is Textbox => object instanceof Textbox,
    );
    const topLeft = active.getPointByOrigin("left", "top");
    const isMultiple = active instanceof ActiveSelection;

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
      fill: fillable ? toHexColor(fillable.fill) : null,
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
      locked: objects.every((object) => object.locked),
      canGroup: isMultiple && objects.filter((object) => !object.locked).length > 1,
      canUngroup: !isMultiple && active instanceof Group && !active.locked,
    };
  }
}
