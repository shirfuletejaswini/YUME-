import { memo, useMemo } from "react";

import { cn } from "@/lib/utils";

import {
  getDrawing,
  getDrawingBounds,
  getLibraryAsset,
  type LibraryView,
} from "../catalog";
import { LIBRARY_COLORS } from "../colors";
import { toSvgPath } from "../geometry/path";
import type { Drawing, LibraryAsset } from "../types";

/** Parts that sit on the body are shown on a faint bodice for context. */
const CONTEXT_BODICE_ID = "fitted-bodice";

function getContext(asset: LibraryAsset): Drawing | null {
  if (asset.type !== "part") return null;
  const type = asset.attach?.type;
  if (type !== "armhole" && type !== "neckline") return null;
  const bodice = getLibraryAsset(CONTEXT_BODICE_ID);
  return bodice ? getDrawing(bodice, "front") : null;
}

const LINE_STYLES = {
  seam: { strokeWidth: 0.8 },
  fold: { strokeWidth: 0.7, strokeOpacity: 0.6 },
  stitch: { strokeWidth: 0.8, strokeDasharray: "2 1.6" },
} as const;

/** A garment or part drawn as an SVG flat, for library panels. */
export const AssetThumbnail = memo(function AssetThumbnail({
  asset,
  view = "front",
  className,
}: {
  asset: LibraryAsset;
  view?: LibraryView;
  className?: string;
}) {
  const { pieces, context, viewBox } = useMemo(() => {
    const drawing = getDrawing(asset, view);
    const contextDrawing = getContext(asset);
    const bounds = getDrawingBounds({
      pieces: [...(contextDrawing?.pieces ?? []), ...drawing.pieces],
      anchors: [],
    });
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const pad = Math.max(width, height) * 0.05;
    const colors = new Map(asset.regions.map((region) => [region.id, region.color]));
    return {
      viewBox: `${bounds.minX - pad} ${bounds.minY - pad} ${width + pad * 2} ${height + pad * 2}`,
      context: (contextDrawing?.pieces ?? [])
        .filter((piece) => piece.kind === "fill")
        .map((piece) => toSvgPath(piece.path)),
      pieces: drawing.pieces.map((piece) => ({
        d: toSvgPath(piece.path),
        fill: piece.kind === "fill" ? (colors.get(piece.region) ?? "#ffffff") : "none",
        style: piece.kind === "fill" ? { strokeWidth: 1.1 } : LINE_STYLES[piece.role],
        stitch: piece.kind === "line" && piece.role === "stitch",
      })),
    };
  }, [asset, view]);

  return (
    <svg
      viewBox={viewBox}
      aria-hidden="true"
      className={cn("size-full", className)}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {context.map((d, index) => (
        <path
          key={`context-${index}`}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.22}
          strokeWidth={1}
          strokeDasharray="3 2"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {pieces.map((piece, index) => (
        <path
          key={index}
          d={piece.d}
          fill={piece.fill}
          stroke={
            piece.stitch
              ? (asset.stitchColor ?? LIBRARY_COLORS.stitch)
              : LIBRARY_COLORS.line
          }
          vectorEffect="non-scaling-stroke"
          {...piece.style}
        />
      ))}
    </svg>
  );
});
