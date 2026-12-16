import { placePath, type PlaceOptions } from "../geometry/body";
import { mirrorPath, type PathData } from "../geometry/path";
import type { Anchor, Drawing, Piece } from "../types";

export const fill = (region: string, path: PathData): Piece => ({
  kind: "fill",
  region,
  path,
});
export const seam = (path: PathData): Piece => ({ kind: "line", role: "seam", path });
export const fold = (path: PathData): Piece => ({ kind: "line", role: "fold", path });
export const stitch = (path: PathData): Piece => ({ kind: "line", role: "stitch", path });

const mapPieces = (pieces: Piece[], fn: (path: PathData) => PathData): Piece[] =>
  pieces.map((piece) => ({ ...piece, path: fn(piece.path) }));

/** Mirrors pieces across center front (x = 0). */
export function mirrorPieces(pieces: Piece[]): Piece[] {
  return mapPieces(pieces, (path) => mirrorPath(path));
}

/** Pieces plus their mirror image (left and right sleeve, pocket pairs…). */
export function bothSides(pieces: Piece[]): Piece[] {
  return [...pieces, ...mirrorPieces(pieces)];
}

/** Rotates, mirrors and moves pieces (e.g. a cuff onto a sleeve hem). */
export function placePieces(pieces: Piece[], options: Partial<PlaceOptions>): Piece[] {
  return mapPieces(pieces, (path) => placePath(path, options));
}

export function mirrorAnchor(anchor: Anchor): Anchor {
  return {
    ...anchor,
    x: -anchor.x,
    side:
      anchor.side === "left" ? "right" : anchor.side === "right" ? "left" : anchor.side,
    angle: anchor.angle === undefined ? undefined : -anchor.angle,
  };
}

/** An anchor and its mirror image. */
export function anchorPair(anchor: Anchor): Anchor[] {
  return [anchor, mirrorAnchor(anchor)];
}

export const drawing = (pieces: Piece[], anchors: Anchor[] = []): Drawing => ({
  pieces,
  anchors,
});
