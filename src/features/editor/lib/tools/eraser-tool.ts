import { type Canvas, type FabricObject, Path, Point, util } from "fabric";

import {
  flattenPath,
  interpolate,
  isNearPolylines,
  type PathCommand,
} from "./stroke-hit";
import type { Vec } from "./pen-path";

/**
 * The stroke eraser: removes whole freehand strokes the pointer passes over.
 * Shapes, pen paths, images and garments are never erased.
 */
export class EraserTool {
  private erasing = false;
  private last: Point | null = null;
  private removed = 0;
  private readonly outlines = new WeakMap<Path, Vec[][]>();

  constructor(
    private readonly canvas: Canvas,
    /** Eraser radius in scene units. */
    private readonly getRadius: () => number,
  ) {}

  down(scene: Point): void {
    this.erasing = true;
    this.last = scene;
    this.eraseAt(scene);
  }

  move(scene: Point): void {
    if (!this.erasing || !this.last) return;
    // Check points along the drag so fast moves don't skip strokes.
    interpolate(this.last, scene, this.getRadius() / 2).forEach((point) =>
      this.eraseAt(new Point(point.x, point.y)),
    );
    this.last = scene;
  }

  /** Ends the gesture; returns how many strokes were removed. */
  up(): number {
    const removed = this.removed;
    this.erasing = false;
    this.last = null;
    this.removed = 0;
    return removed;
  }

  private isErasable(object: FabricObject): object is Path {
    return (
      object instanceof Path && Boolean(object.brush) && object.visible && !object.locked
    );
  }

  private eraseAt(scene: Point): void {
    const radius = this.getRadius();
    const hits = this.canvas
      .getObjects()
      .filter((object) => this.isErasable(object) && this.hits(object, scene, radius));
    if (hits.length === 0) return;
    this.canvas.remove(...hits);
    this.removed += hits.length;
    this.canvas.requestRenderAll();
  }

  private hits(path: Path, scene: Point, radius: number): boolean {
    // Quick reject with the bounding box before the exact test.
    const box = path.getBoundingRect();
    if (
      scene.x < box.left - radius ||
      scene.x > box.left + box.width + radius ||
      scene.y < box.top - radius ||
      scene.y > box.top + box.height + radius
    ) {
      return false;
    }
    const local = scene
      .transform(util.invertTransform(path.calcTransformMatrix()))
      .add(path.pathOffset);
    const scale = (Math.abs(path.scaleX) + Math.abs(path.scaleY)) / 2 || 1;
    const tolerance = radius / scale + path.strokeWidth / 2;
    let outline = this.outlines.get(path);
    if (!outline) {
      outline = flattenPath(path.path as unknown as PathCommand[]);
      this.outlines.set(path, outline);
    }
    return isNearPolylines(local, outline, tolerance);
  }
}
