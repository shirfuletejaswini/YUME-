"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

import { getTextile, type TextileColors } from "../textiles";

/**
 * A small square showing a fabric or print. `zoom` sets how large the
 * pattern is drawn relative to its size on the artboard.
 */
export function TextileSwatch({
  textileId,
  colors,
  zoom = 0.75,
  className,
}: {
  textileId: string;
  colors?: TextileColors;
  zoom?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const textile = getTextile(textileId);
  const base = colors?.base ?? textile?.colors.base;
  const ink = colors?.ink ?? textile?.colors.ink;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !textile || !base || !ink) return;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    canvas.width = width;
    canvas.height = height;

    const tileSize = Math.max(4, Math.round(textile.tile * ratio * zoom));
    const tile = document.createElement("canvas");
    tile.width = tileSize;
    tile.height = tileSize;
    const tileContext = tile.getContext("2d");
    const context = canvas.getContext("2d");
    if (!tileContext || !context) return;
    textile.draw(tileContext, tileSize, { base, ink });
    const pattern = context.createPattern(tile, "repeat");
    if (!pattern) return;
    context.fillStyle = pattern;
    context.fillRect(0, 0, width, height);
  }, [textile, base, ink, zoom]);

  return <canvas ref={ref} aria-hidden="true" className={cn("block", className)} />;
}
