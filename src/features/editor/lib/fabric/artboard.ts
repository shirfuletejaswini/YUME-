import type { TMat2D } from "fabric";

import { CANVAS_COLORS } from "../../constants";
import type { Size } from "./viewport";

/**
 * Draws the white "paper" artboard in screen space, beneath all objects.
 * Called from Fabric's `before:render`, so it also appears in exports.
 */
export function drawArtboard(
  ctx: CanvasRenderingContext2D,
  viewportTransform: TMat2D,
  artboard: Size,
): void {
  const [zoom, , , , x, y] = viewportTransform;
  const width = artboard.width * zoom;
  const height = artboard.height * zoom;

  ctx.save();
  ctx.shadowColor = CANVAS_COLORS.artboardShadow;
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = CANVAS_COLORS.artboard;
  ctx.fillRect(x, y, width, height);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = CANVAS_COLORS.artboardBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  ctx.restore();
}
