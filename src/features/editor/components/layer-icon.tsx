import {
  Brush,
  Circle,
  Group,
  Image,
  type LucideIcon,
  type LucideProps,
  Minus,
  PenTool,
  Puzzle,
  Shapes,
  Shirt,
  Square,
  Triangle,
  Type,
} from "lucide-react";
import { createElement } from "react";

import type { LayerKind } from "../lib/fabric/elements";

const ICONS: Record<LayerKind | "multiple", LucideIcon> = {
  rect: Square,
  ellipse: Circle,
  triangle: Triangle,
  line: Minus,
  text: Type,
  garment: Shirt,
  part: Puzzle,
  group: Group,
  image: Image,
  drawing: Brush,
  path: PenTool,
  other: Shapes,
  multiple: Shapes,
};

/** Icon for a layer kind. */
export function LayerIcon({
  kind,
  ...props
}: { kind: LayerKind | "multiple" } & LucideProps) {
  return createElement(ICONS[kind], props);
}
