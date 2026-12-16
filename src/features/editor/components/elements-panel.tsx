"use client";

import {
  Circle,
  Eraser,
  type LucideIcon,
  Minus,
  PenTool,
  Square,
  Triangle,
  Type,
} from "lucide-react";
import type { DragEvent } from "react";

import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

import { DRAG_TYPES } from "../lib/drag-types";
import type { InsertableKind } from "../lib/fabric/elements";
import { formatShortcut, getShortcut, type ShortcutAction } from "../lib/shortcuts";
import { BRUSH_STYLES } from "../lib/tools/brush-settings";
import { useEditorStore } from "../store/editor-store";
import { PanelHeader, PanelSection } from "./panel-section";
import { BRUSH_ICONS } from "./tool-settings";

const drawTileClass = cn(
  "flex flex-col items-center gap-1.5 rounded-xl border bg-background px-1 py-2.5 text-[11px] text-muted-foreground transition-all duration-150",
  "hover:-translate-y-px hover:border-plum/30 hover:text-foreground hover:shadow-panel",
  "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50",
);

/** Brushes, the pen and the eraser, as quick-start tiles. */
function DrawSection() {
  const controller = useEditorStore((s) => s.controller);
  const tool = useEditorStore((s) => s.tool);
  const brushStyle = useEditorStore((s) => s.brush.style);
  const activeClass = "border-plum/40 bg-plum-soft text-plum";

  return (
    <PanelSection title="Draw">
      <div className="grid grid-cols-3 gap-1.5">
        {BRUSH_STYLES.map((style) => {
          const Icon = BRUSH_ICONS[style.id];
          return (
            <button
              key={style.id}
              type="button"
              disabled={!controller}
              aria-pressed={tool === "brush" && brushStyle === style.id}
              onClick={() => {
                controller?.setBrush({ style: style.id, size: style.defaultSize });
                controller?.setTool("brush");
              }}
              className={cn(
                drawTileClass,
                tool === "brush" && brushStyle === style.id && activeClass,
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} />
              {style.label}
            </button>
          );
        })}
        <button
          type="button"
          disabled={!controller}
          aria-pressed={tool === "pen"}
          onClick={() => controller?.setTool("pen")}
          className={cn(drawTileClass, tool === "pen" && activeClass)}
        >
          <PenTool className="size-5" strokeWidth={1.75} />
          Pen
        </button>
        <button
          type="button"
          disabled={!controller}
          aria-pressed={tool === "eraser"}
          onClick={() => controller?.setTool("eraser")}
          className={cn(drawTileClass, tool === "eraser" && activeClass)}
        >
          <Eraser className="size-5" strokeWidth={1.75} />
          Eraser
        </button>
      </div>
    </PanelSection>
  );
}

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
    event.dataTransfer.setData(DRAG_TYPES.element, kind);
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

        <DrawSection />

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
