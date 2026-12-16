"use client";

import { useEffect } from "react";

import { NUDGE_LARGE, NUDGE_SMALL } from "../constants";
import type { EditorController } from "../lib/editor-controller";
import { matchShortcut, type ShortcutAction } from "../lib/shortcuts";

/** True when a key press belongs to a form field, menu or dialog, not the canvas. */
function isFromInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return true;
  return Boolean(
    target.closest(
      '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]',
    ),
  );
}

function runAction(controller: EditorController, action: ShortcutAction): void {
  switch (action) {
    case "tool.select":
      return controller.setTool("select");
    case "tool.hand":
      return controller.setTool("hand");
    case "tool.brush":
      return controller.setTool("brush");
    case "tool.pen":
      return controller.setTool("pen");
    case "tool.eraser":
      return controller.setTool("eraser");
    case "insert.rect":
      return controller.insertElement("rect");
    case "insert.ellipse":
      return controller.insertElement("ellipse");
    case "insert.line":
      return controller.insertElement("line");
    case "insert.text":
      return controller.insertElement("text");
    case "edit.undo":
      return void controller.undo();
    case "edit.redo":
      return void controller.redo();
    case "edit.copy":
      return void controller.copySelection();
    case "edit.paste":
      return void controller.paste();
    case "edit.duplicate":
      return void controller.duplicateSelection();
    case "edit.delete":
      return controller.deleteSelection();
    case "edit.selectAll":
      return controller.selectAll();
    case "edit.deselect":
      return controller.clearSelection();
    case "edit.group":
      return controller.groupSelection();
    case "edit.ungroup":
      return controller.ungroupSelection();
    case "arrange.front":
      return controller.arrange("front");
    case "arrange.forward":
      return controller.arrange("forward");
    case "arrange.backward":
      return controller.arrange("backward");
    case "arrange.back":
      return controller.arrange("back");
    case "view.zoomIn":
      return controller.zoomIn();
    case "view.zoomOut":
      return controller.zoomOut();
    case "view.fit":
      return controller.fitToScreen();
    case "view.actualSize":
      return controller.zoomTo(1);
  }
}

const ARROW_DELTAS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

export function useEditorShortcuts(controller: EditorController | null): void {
  useEffect(() => {
    if (!controller) return;

    const onKeyDown = (event: KeyboardEvent) => {
      // Fabric edits text through a hidden textarea; let it handle all keys.
      if (controller.isEditingText() || isFromInteractiveElement(event.target)) return;
      if (controller.handleToolKey(event)) {
        event.preventDefault();
        return;
      }

      if (event.code === "Space") {
        if (event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        if (!event.repeat) controller.setTemporaryHand(true);
        return;
      }

      const arrow = ARROW_DELTAS[event.key];
      if (arrow && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        const step = event.shiftKey ? NUDGE_LARGE : NUDGE_SMALL;
        controller.nudge(arrow[0] * step, arrow[1] * step);
        return;
      }

      const action = matchShortcut(event);
      if (!action) return;
      event.preventDefault();
      runAction(controller, action);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") controller.setTemporaryHand(false);
    };
    const onBlur = () => controller.setTemporaryHand(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [controller]);
}

export { runAction as runShortcutAction };
