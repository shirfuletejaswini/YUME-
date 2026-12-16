/** MIME types for dragging items from the side panels onto the canvas. */
export const DRAG_TYPES = {
  element: "application/x-yume-element",
  asset: "application/x-yume-asset",
  textile: "application/x-yume-textile",
  /** An image from the uploads panel: JSON `{ imageId, name }`. */
  image: "application/x-yume-image",
} as const;
