/**
 * Geometry for the vector pen tool. Pure, so it can be unit-tested.
 *
 * A pen path is a list of nodes. Each node may have Bézier handles (absolute
 * positions): `handleOut` shapes the curve leaving the node, `handleIn` the
 * curve arriving at it. Nodes without handles are corners.
 */

export interface Vec {
  x: number;
  y: number;
}

export interface PenNode extends Vec {
  handleIn?: Vec;
  handleOut?: Vec;
}

const format = (value: number) => {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? "0" : String(rounded);
};
const point = ({ x, y }: Vec) => `${format(x)} ${format(y)}`;

function segment(from: PenNode, to: PenNode): string {
  if (!from.handleOut && !to.handleIn) return `L ${point(to)}`;
  return `C ${point(from.handleOut ?? from)} ${point(to.handleIn ?? to)} ${point(to)}`;
}

/** SVG path data for the nodes; null when there are too few to draw. */
export function buildPenPathData(
  nodes: readonly PenNode[],
  closed: boolean,
): string | null {
  if (nodes.length < 2) return null;
  const parts = [`M ${point(nodes[0])}`];
  for (let index = 1; index < nodes.length; index++) {
    parts.push(segment(nodes[index - 1], nodes[index]));
  }
  if (closed) {
    parts.push(segment(nodes[nodes.length - 1], nodes[0]), "Z");
  }
  return parts.join(" ");
}

/** The handle opposite `handle` across `anchor`, for smooth nodes. */
export function mirrorHandle(anchor: Vec, handle: Vec): Vec {
  return { x: 2 * anchor.x - handle.x, y: 2 * anchor.y - handle.y };
}

/** Snaps `to` so the line from `from` runs at a multiple of `stepDegrees`. */
export function constrainAngle(from: Vec, to: Vec, stepDegrees = 45): Vec {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return { ...to };
  const step = (stepDegrees * Math.PI) / 180;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
}

/**
 * Sets a node's handles from a drag: the pointer pulls the outgoing handle and
 * the incoming one mirrors it. Tiny drags leave a corner.
 */
export function dragHandles(node: PenNode, pointer: Vec, minLength: number): PenNode {
  const { x, y } = node;
  if (Math.hypot(pointer.x - x, pointer.y - y) < minLength) return { x, y };
  return { x, y, handleOut: { ...pointer }, handleIn: mirrorHandle(node, pointer) };
}
