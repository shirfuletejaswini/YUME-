/**
 * Keyboard shortcut definitions. Used both to handle key presses and to show
 * shortcuts in the UI, so the two can never drift apart.
 */
export type ShortcutAction =
  | "tool.select"
  | "tool.hand"
  | "tool.brush"
  | "tool.pen"
  | "tool.eraser"
  | "insert.rect"
  | "insert.ellipse"
  | "insert.line"
  | "insert.text"
  | "edit.undo"
  | "edit.redo"
  | "edit.copy"
  | "edit.paste"
  | "edit.duplicate"
  | "edit.delete"
  | "edit.selectAll"
  | "edit.deselect"
  | "edit.group"
  | "edit.ungroup"
  | "arrange.front"
  | "arrange.forward"
  | "arrange.backward"
  | "arrange.back"
  | "view.zoomIn"
  | "view.zoomOut"
  | "view.fit"
  | "view.actualSize";

export interface Shortcut {
  action: ShortcutAction;
  label: string;
  /** Matches `KeyboardEvent.code` (layout-independent) or `key`. */
  code?: string;
  key?: string;
  mod?: boolean;
  shift?: boolean;
}

export const SHORTCUTS: Shortcut[] = [
  { action: "tool.select", label: "Select tool", key: "v" },
  { action: "tool.hand", label: "Hand tool (or hold Space)", key: "h" },
  { action: "tool.brush", label: "Brush", key: "b" },
  { action: "tool.pen", label: "Pen", key: "p" },
  { action: "tool.eraser", label: "Eraser", key: "e" },
  { action: "insert.rect", label: "Rectangle", key: "r" },
  { action: "insert.ellipse", label: "Ellipse", key: "o" },
  { action: "insert.line", label: "Line", key: "l" },
  { action: "insert.text", label: "Text", key: "t" },
  { action: "edit.undo", label: "Undo", key: "z", mod: true },
  { action: "edit.redo", label: "Redo", key: "z", mod: true, shift: true },
  { action: "edit.copy", label: "Copy", key: "c", mod: true },
  { action: "edit.paste", label: "Paste", key: "v", mod: true },
  { action: "edit.duplicate", label: "Duplicate", key: "d", mod: true },
  { action: "edit.delete", label: "Delete", key: "Backspace" },
  { action: "edit.selectAll", label: "Select all", key: "a", mod: true },
  { action: "edit.deselect", label: "Deselect", key: "Escape" },
  { action: "edit.group", label: "Group", key: "g", mod: true },
  { action: "edit.ungroup", label: "Ungroup", key: "g", mod: true, shift: true },
  { action: "arrange.front", label: "Bring to front", code: "BracketRight", mod: true },
  { action: "arrange.forward", label: "Bring forward", code: "BracketRight" },
  { action: "arrange.backward", label: "Send backward", code: "BracketLeft" },
  { action: "arrange.back", label: "Send to back", code: "BracketLeft", mod: true },
  { action: "view.zoomIn", label: "Zoom in", code: "Equal", mod: true },
  { action: "view.zoomOut", label: "Zoom out", code: "Minus", mod: true },
  { action: "view.fit", label: "Zoom to fit", code: "Digit1", shift: true },
  { action: "view.actualSize", label: "Zoom to 100%", code: "Digit0", shift: true },
];

/** Extra keys that trigger an action but aren't listed separately. */
const ALIASES: Shortcut[] = [
  { action: "edit.delete", label: "Delete", key: "Delete" },
  { action: "edit.redo", label: "Redo", key: "y", mod: true },
  { action: "view.zoomIn", label: "Zoom in", code: "NumpadAdd", mod: true },
  { action: "view.zoomOut", label: "Zoom out", code: "NumpadSubtract", mod: true },
];

export function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

export function matchShortcut(event: KeyboardEvent): ShortcutAction | null {
  const mod = isMacPlatform() ? event.metaKey : event.ctrlKey;
  if (event.altKey) return null;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const match = [...SHORTCUTS, ...ALIASES].find(
    (shortcut) =>
      Boolean(shortcut.mod) === mod &&
      Boolean(shortcut.shift) === event.shiftKey &&
      (shortcut.code ? shortcut.code === event.code : shortcut.key === key),
  );
  return match?.action ?? null;
}

const CODE_LABELS: Record<string, string> = {
  BracketRight: "]",
  BracketLeft: "[",
  Equal: "+",
  Minus: "−",
  Digit1: "1",
  Digit0: "0",
};

const KEY_LABELS: Record<string, string> = {
  Backspace: "⌫",
  Escape: "Esc",
};

/** Display keys for a shortcut, e.g. ["⌘", "⇧", "Z"]. */
export function formatShortcut(shortcut: Shortcut, mac = isMacPlatform()): string[] {
  const parts: string[] = [];
  if (shortcut.mod) parts.push(mac ? "⌘" : "Ctrl");
  if (shortcut.shift) parts.push(mac ? "⇧" : "Shift");
  const main = shortcut.code
    ? (CODE_LABELS[shortcut.code] ?? shortcut.code)
    : (KEY_LABELS[shortcut.key ?? ""] ?? (shortcut.key ?? "").toUpperCase());
  parts.push(main);
  return parts;
}

export function getShortcut(action: ShortcutAction): Shortcut | undefined {
  return SHORTCUTS.find((shortcut) => shortcut.action === action);
}
