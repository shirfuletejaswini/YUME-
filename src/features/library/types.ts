import type { PathData } from "./geometry/path";

/**
 * Snap point types. A part's attach point snaps onto an anchor of the same
 * type on another garment or part (docs/PLAN.md §2, decision 2).
 */
export type AnchorType =
  | "neckline"
  | "armhole"
  | "cuff"
  | "bodice-waist"
  | "waistband"
  | "placket"
  | "pocket"
  | "hem";

export interface Anchor {
  type: AnchorType;
  x: number;
  y: number;
  /** Which side of the body; parts drawn for the left are mirrored on the right. */
  side?: "left" | "right";
  /** Direction of the seam the part sits on, in degrees (cuffs follow the sleeve hem). */
  angle?: number;
  /** Width of the edge, for bands that stretch to fit (waistbands, hem trims). */
  width?: number;
}

export interface AttachPoint {
  type: AnchorType;
  x: number;
  y: number;
  angle?: number;
  width?: number;
}

/** Line roles; each has its own width and is styled separately from fills. */
export type LineRole = "outline" | "seam" | "fold" | "stitch";

export type Piece =
  /** A filled shape belonging to a color region, drawn with an outline. */
  | { kind: "fill"; region: string; path: PathData }
  /** A line drawn over the fills: seams, folds and stitching. */
  | { kind: "line"; role: Exclude<LineRole, "outline">; path: PathData };

export interface Drawing {
  /** Back to front. */
  pieces: Piece[];
  anchors: Anchor[];
}

export interface RegionDefinition {
  id: string;
  label: string;
  /** Default fill color. */
  color: string;
}

export type GarmentCategory = "tops" | "outerwear" | "dresses" | "skirts" | "bottoms";

export type PartCategory =
  | "bodices"
  | "sleeves"
  | "collars"
  | "cuffs"
  | "pockets"
  | "closures"
  | "waist"
  | "trims";

interface AssetBase {
  id: string;
  name: string;
  regions: RegionDefinition[];
  /** Default stitch color (topstitching on jeans is often copper). */
  stitchColor?: string;
  /** Where this asset snaps onto others. */
  attach?: AttachPoint;
}

export interface GarmentAsset extends AssetBase {
  type: "garment";
  category: GarmentCategory;
  front: Drawing;
  back: Drawing;
}

export interface PartAsset extends AssetBase {
  type: "part";
  category: PartCategory;
  drawing: Drawing;
  /**
   * Handed parts are drawn for the left side and mirrored for the right
   * (sleeves, slanted pockets). Paired parts are added to both sides at once.
   */
  handed?: boolean;
  paired?: boolean;
}

export type LibraryAsset = GarmentAsset | PartAsset;
