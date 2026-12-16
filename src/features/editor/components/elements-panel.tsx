"use client";

import { Circle, type LucideIcon, Minus, Square, Triangle, Type } from "lucide-react";
import type { DragEvent } from "react";

import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

import type { InsertableKind } from "../lib/fabric/elements";
import { formatShortcut, getShortcut, type ShortcutAction } from "../lib/shortcuts";
import { useEditorStore } from "../store/editor-store";
import { PanelHeader, PanelSection } from "./panel-section";

/** MIME type used when dragging an element from the panel onto the canvas. */
export const ELEMENT_DRAG_TYPE = "application/x-yume-element";

const SHAPES: Array<{
  kind: InsertableKind;
  label: string;
  icon: LucideIcon;
  shortcut?: ShortcutAction;
}> = [
  { kind: "rect", label: "Rectangle", icon: Square, shortcut: "insert.rect" },
  { kind: "ellipse", label: "Ellipse", icon: Circle, shortcut: "insert.ellipse" },
  { kind: "triangle", label: "Triangle", icon: Triangle },
  { kind: "line", label: "Line", icon: Minus, shortcut: "insert.line" },
];

export function ElementsPanel() {
  const controller = useEditorStore((s) => s.controller);

  const onDragStart = (event: DragEvent, kind: InsertableKind) => {
    event.dataTransfer.setData(ELEMENT_DRAG_TYPE, kind);
    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Elements" />
      <div className="flex-1 overflow-y-auto">
        <PanelSection title="Shapes">
          <div className="grid grid-cols-2 gap-2">
            {SHAPES.map(({ kind, label, icon: Icon, shortcut }) => {
              const definition = shortcut ? getShortcut(shortcut) : undefined;
              return (
                <button
                  key={kind}
                  type="button"
                  draggable
                  disabled={!controller}
                  onDragStart={(event) => onDragStart(event, kind)}
                  onClick={() => controller?.insertElement(kind)}
                  className={cn(
                    "group relative flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border bg-background text-xs text-muted-foreground transition-all duration-150",
                    "hover:-translate-y-px hover:border-plum/30 hover:text-foreground hover:shadow-panel",
                    "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-0 disabled:opacity-50",
                  )}
                >
                  <Icon className="size-7 text-foreground/80" strokeWidth={1.5} />
                  {label}
                  {definition && (
                    <Kbd className="absolute top-1.5 right-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                      {formatShortcut(definition).join("")}
                    </Kbd>
                  )}
                </button>
              );
            })}
          </div>
        </PanelSection>

        <PanelSection title="Text">
          <button
            type="button"
            draggable
            disabled={!controller}
            onDragStart={(event) => onDragStart(event, "text")}
            onClick={() => controller?.insertElement("text")}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl border bg-background px-3 py-3 text-left transition-all duration-150",
              "hover:-translate-y-px hover:border-plum/30 hover:shadow-panel focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50",
            )}
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
              <Type className="size-4" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-medium">Add a text note</span>
              <span className="block text-xs text-muted-foreground">
                Labels, measurements, details
              </span>
            </span>
            <Kbd>T</Kbd>
          </button>
        </PanelSection>

        <p className="px-4 py-4 text-xs leading-relaxed text-muted-foreground">
          Click to add an element to the center of your view, or drag it onto the canvas.
        </p>
      </div>
    </div>
  );
}
