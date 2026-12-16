"use client";

import { Brush, Highlighter, type LucideIcon, Spline } from "lucide-react";

import { Kbd } from "@/components/ui/kbd";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

import type { Tool } from "../lib/editor-controller";
import {
  BRUSH_SIZE_MAX,
  BRUSH_SIZE_MIN,
  BRUSH_STYLES,
  type BrushStyle,
  ERASER_SIZE_MAX,
  ERASER_SIZE_MIN,
  PEN_WIDTH_MAX,
} from "../lib/tools/brush-settings";
import { useEditorStore } from "../store/editor-store";
import { ColorField } from "./fields";
import { PanelHeader, PanelSection } from "./panel-section";

export const BRUSH_ICONS: Record<BrushStyle, LucideIcon> = {
  pencil: Brush,
  marker: Highlighter,
  stitch: Spline,
};

const TOOL_TITLES: Partial<Record<Tool, string>> = {
  brush: "Brush",
  pen: "Pen",
  eraser: "Eraser",
};

/** True for tools whose settings replace the properties panel. */
export function hasToolSettings(tool: Tool): boolean {
  return tool in TOOL_TITLES;
}

function SizeSlider({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
        <span id={id}>{label}</span>
        <span className="tabular-nums">{Math.round(value * 10) / 10} px</span>
      </div>
      <Slider
        aria-labelledby={id}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([next]) => onChange(next)}
      />
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
      {children}
    </ul>
  );
}

function BrushSettingsSection() {
  const controller = useEditorStore((s) => s.controller);
  const brush = useEditorStore((s) => s.brush);
  return (
    <>
      <PanelSection title="Brush">
        <div
          className="grid grid-cols-3 gap-1.5"
          role="radiogroup"
          aria-label="Brush style"
        >
          {BRUSH_STYLES.map((style) => {
            const Icon = BRUSH_ICONS[style.id];
            const active = brush.style === style.id;
            return (
              <button
                key={style.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() =>
                  controller?.setBrush({ style: style.id, size: style.defaultSize })
                }
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-[11px] transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  active
                    ? "border-plum/40 bg-plum-soft text-plum"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-5" strokeWidth={1.75} />
                {style.label}
              </button>
            );
          })}
        </div>
      </PanelSection>
      <PanelSection title="Stroke">
        <div className="space-y-4">
          <ColorField
            label="Brush color"
            value={brush.color}
            onChange={(color) => color && controller?.setBrush({ color })}
          />
          <SizeSlider
            id="brush-size"
            label="Size"
            value={brush.size}
            min={BRUSH_SIZE_MIN}
            max={BRUSH_SIZE_MAX}
            step={0.5}
            onChange={(size) => controller?.setBrush({ size })}
          />
        </div>
      </PanelSection>
      <PanelSection title="Tips">
        <Hint>
          <li>Each stroke becomes its own layer you can move, recolor or delete.</li>
          <li>Markers are see-through, so you can layer shading.</li>
          <li>
            Hold <Kbd>Space</Kbd> to pan, <Kbd>Esc</Kbd> to stop drawing.
          </li>
        </Hint>
      </PanelSection>
    </>
  );
}

function PenSettingsSection() {
  const controller = useEditorStore((s) => s.controller);
  const pen = useEditorStore((s) => s.pen);
  return (
    <>
      <PanelSection title="Stroke">
        <div className="space-y-4">
          <ColorField
            label="Pen color"
            value={pen.stroke}
            onChange={(stroke) => stroke && controller?.setPen({ stroke })}
          />
          <SizeSlider
            id="pen-width"
            label="Width"
            value={pen.strokeWidth}
            min={0.5}
            max={PEN_WIDTH_MAX}
            step={0.5}
            onChange={(strokeWidth) => controller?.setPen({ strokeWidth })}
          />
        </div>
      </PanelSection>
      <PanelSection title="Fill for closed shapes">
        <ColorField
          label="Pen fill"
          value={pen.fill}
          allowNone
          onChange={(fill) => controller?.setPen({ fill })}
        />
      </PanelSection>
      <PanelSection title="How to draw">
        <Hint>
          <li>Click to add corner points; click and drag for smooth curves.</li>
          <li>Click the first point to close the shape.</li>
          <li>
            <Kbd>Enter</Kbd> or <Kbd>Esc</Kbd> finishes an open line, <Kbd>⌫</Kbd> removes
            the last point.
          </li>
          <li>
            Hold <Kbd>Shift</Kbd> for 45° angles.
          </li>
        </Hint>
      </PanelSection>
    </>
  );
}

function EraserSettingsSection() {
  const controller = useEditorStore((s) => s.controller);
  const eraser = useEditorStore((s) => s.eraser);
  return (
    <>
      <PanelSection title="Eraser">
        <SizeSlider
          id="eraser-size"
          label="Size"
          value={eraser.size}
          min={ERASER_SIZE_MIN}
          max={ERASER_SIZE_MAX}
          step={1}
          onChange={(size) => controller?.setEraser({ size })}
        />
      </PanelSection>
      <PanelSection title="Tips">
        <Hint>
          <li>Drag over brush strokes to remove them.</li>
          <li>Shapes, pen paths, images and garments are never erased.</li>
          <li>Undo brings erased strokes back.</li>
        </Hint>
      </PanelSection>
    </>
  );
}

/** Settings for the active drawing tool, shown in place of the properties. */
export function ToolSettingsPanel({ tool }: { tool: Tool }) {
  const controller = useEditorStore((s) => s.controller);
  return (
    <div className="flex h-full flex-col">
      <PanelHeader title={TOOL_TITLES[tool] ?? "Tool"}>
        <button
          type="button"
          onClick={() => controller?.setTool("select")}
          className="rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          Done
        </button>
      </PanelHeader>
      <div className="flex-1 overflow-y-auto">
        {tool === "brush" && <BrushSettingsSection />}
        {tool === "pen" && <PenSettingsSection />}
        {tool === "eraser" && <EraserSettingsSection />}
      </div>
    </div>
  );
}
