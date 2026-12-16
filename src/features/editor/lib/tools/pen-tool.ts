import { type Canvas, Point, type TMat2D } from "fabric";

import { CANVAS_COLORS } from "../../constants";
import {
  buildPenPathData,
  constrainAngle,
  dragHandles,
  type PenNode,
  type Vec,
} from "./pen-path";

/** Screen distance (px) within which a click on the first point closes the path. */
const CLOSE_DISTANCE_PX = 9;
/** Screen distance (px) a drag must travel before it makes a curve. */
const DRAG_THRESHOLD_PX = 3;

export interface PenStrokeStyle {
  stroke: string;
  strokeWidth: number;
}

/**
 * The vector pen: click for corners, drag for smooth curves, click the first
 * point to close. Keeps the path being drawn and its on-canvas preview; the
 * finished path is handed to `onFinish`.
 */
export class PenTool {
  private nodes: PenNode[] = [];
  private dragging = false;
  private pointer: Vec | null = null;

  constructor(
    private readonly canvas: Canvas,
    private readonly getStyle: () => PenStrokeStyle,
    private readonly onFinish: (pathData: string, closed: boolean) => void,
  ) {}

  /** True while a path is being drawn. */
  get drawing(): boolean {
    return this.nodes.length > 0;
  }

  pointerDown(scene: Point, shift: boolean): void {
    if (this.isNearFirstNode(scene)) {
      this.finish(true);
      return;
    }
    const last = this.nodes[this.nodes.length - 1];
    const position =
      shift && last ? constrainAngle(last, scene) : { x: scene.x, y: scene.y };
    this.nodes.push(position);
    this.dragging = true;
    this.pointer = position;
    this.canvas.requestRenderAll();
  }

  pointerMove(scene: Point, shift: boolean): void {
    if (this.dragging) {
      const index = this.nodes.length - 1;
      const node = this.nodes[index];
      const handle = shift ? constrainAngle(node, scene) : scene;
      this.nodes[index] = dragHandles(
        node,
        handle,
        DRAG_THRESHOLD_PX / this.canvas.getZoom(),
      );
    }
    const last = this.nodes[this.nodes.length - 1];
    this.pointer = shift && last && !this.dragging ? constrainAngle(last, scene) : scene;
    if (this.drawing) this.canvas.requestRenderAll();
  }

  pointerUp(): void {
    this.dragging = false;
  }

  /** Removes the last point; returns false when there was none. */
  removeLastNode(): boolean {
    if (!this.drawing) return false;
    this.nodes.pop();
    this.dragging = false;
    this.canvas.requestRenderAll();
    return true;
  }

  /** Ends the path, keeping it when it has at least two points. */
  finish(closed = false): void {
    const pathData = buildPenPathData(this.nodes, closed);
    this.reset();
    if (pathData) this.onFinish(pathData, closed);
  }

  cancel(): void {
    this.reset();
  }

  private reset(): void {
    this.nodes = [];
    this.dragging = false;
    this.pointer = null;
    this.canvas.requestRenderAll();
  }

  private isNearFirstNode(scene: Vec): boolean {
    if (this.nodes.length < 2) return false;
    const first = this.nodes[0];
    const distance = Math.hypot(scene.x - first.x, scene.y - first.y);
    return distance <= CLOSE_DISTANCE_PX / this.canvas.getZoom();
  }

  /** Draws the path so far, the segment to the pointer, points and handles. */
  draw(ctx: CanvasRenderingContext2D, vpt: TMat2D): void {
    if (!this.drawing) return;
    const style = this.getStyle();
    const toScreen = (p: Vec) => new Point(p.x, p.y).transform(vpt);

    ctx.save();
    // The path as it will look.
    const committed = buildPenPathData(this.nodes, false);
    if (committed) {
      ctx.save();
      ctx.transform(...vpt);
      ctx.lineWidth = style.strokeWidth;
      ctx.strokeStyle = style.stroke;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke(new Path2D(committed));
      ctx.restore();
    }

    // Rubber band from the last point to the pointer.
    const last = this.nodes[this.nodes.length - 1];
    if (this.pointer && !this.dragging) {
      const preview = buildPenPathData([last, this.pointer], false);
      if (preview) {
        ctx.save();
        ctx.transform(...vpt);
        ctx.setLineDash([6 / vpt[0], 4 / vpt[0]]);
        ctx.lineWidth = 1.25 / vpt[0];
        ctx.strokeStyle = CANVAS_COLORS.plum;
        ctx.stroke(new Path2D(preview));
        ctx.restore();
      }
    }

    // Handles of the last point.
    ctx.strokeStyle = CANVAS_COLORS.plum;
    ctx.fillStyle = CANVAS_COLORS.plum;
    ctx.lineWidth = 1;
    const anchor = toScreen(last);
    for (const handle of [last.handleIn, last.handleOut]) {
      if (!handle) continue;
      const screen = toScreen(handle);
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(screen.x, screen.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Points; the first grows when a click would close the path.
    const closing = this.pointer !== null && this.isNearFirstNode(this.pointer);
    this.nodes.forEach((node, index) => {
      const screen = toScreen(node);
      const size = index === 0 && closing ? 10 : 7;
      ctx.fillStyle = index === this.nodes.length - 1 ? CANVAS_COLORS.plum : "#ffffff";
      ctx.fillRect(screen.x - size / 2, screen.y - size / 2, size, size);
      ctx.strokeRect(screen.x - size / 2, screen.y - size / 2, size, size);
    });
    ctx.restore();
  }
}
