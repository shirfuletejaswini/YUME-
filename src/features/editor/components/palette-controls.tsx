"use client";

import { Check, Pipette, Plus, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  addPaletteColor,
  addPaletteColors,
  PALETTE_MAX_COLORS,
  removePaletteColor,
} from "@/features/palettes/palette";
import { PALETTE_PRESETS } from "@/features/palettes/presets";
import { cn } from "@/lib/utils";

import { useEditorStore } from "../store/editor-store";
import { NativeColorInput } from "./native-color-input";

/** A clickable color chip. */
export function SwatchButton({
  color,
  selected,
  onClick,
  className,
}: {
  color: string;
  selected?: boolean;
  onClick: () => void;
  className?: string;
}) {
  const label = color.toUpperCase();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={selected}
      title={label}
      className={cn(
        "relative flex size-6 items-center justify-center rounded-md border shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] transition-transform hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        selected && "ring-2 ring-plum ring-offset-1 ring-offset-background",
        className,
      )}
      style={{ backgroundColor: color }}
    >
      {selected && (
        <Check
          aria-hidden="true"
          className="size-3.5 mix-blend-difference"
          style={{ color: "#ffffff" }}
        />
      )}
    </button>
  );
}

function SwatchGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">{title}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

/**
 * Palette, recent colors, presets and the eyedropper; the content of every
 * color field's popover. `onPick` receives the chosen "#rrggbb".
 */
export function ColorLibrary({
  value,
  onPick,
  onClose,
}: {
  value: string | null;
  onPick: (color: string) => void;
  onClose: () => void;
}) {
  const palette = useEditorStore((s) => s.palette);
  const recentColors = useEditorStore((s) => s.recentColors);
  const setPalette = useEditorStore((s) => s.setPalette);
  const startColorPick = useEditorStore((s) => s.startColorPick);
  const rememberColor = useEditorStore((s) => s.rememberColor);

  const choose = (color: string) => {
    onPick(color);
    rememberColor(color);
    onClose();
  };
  const canAdd =
    value !== null && !palette.includes(value) && palette.length < PALETTE_MAX_COLORS;

  return (
    <div className="space-y-3">
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        onClick={() => {
          onClose();
          startColorPick(onPick);
        }}
      >
        <Pipette />
        Pick from canvas
      </Button>

      <SwatchGroup title="This design">
        {palette.map((color) => (
          <SwatchButton
            key={color}
            color={color}
            selected={color === value}
            onClick={() => choose(color)}
          />
        ))}
        <button
          type="button"
          disabled={!canAdd}
          onClick={() => value && setPalette(addPaletteColor(palette, value))}
          aria-label="Add current color to this design's palette"
          title="Add current color to this design's palette"
          className="flex size-6 items-center justify-center rounded-md border border-dashed text-muted-foreground transition-colors hover:border-plum/40 hover:text-plum focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
        >
          <Plus className="size-3.5" />
        </button>
      </SwatchGroup>

      {recentColors.length > 0 && (
        <SwatchGroup title="Recent">
          {recentColors.map((color) => (
            <SwatchButton
              key={color}
              color={color}
              selected={color === value}
              onClick={() => choose(color)}
            />
          ))}
        </SwatchGroup>
      )}

      <div className="max-h-48 space-y-2.5 overflow-y-auto border-t pt-3">
        {PALETTE_PRESETS.map((preset) => (
          <SwatchGroup key={preset.id} title={preset.name}>
            {preset.colors.map((color) => (
              <SwatchButton
                key={color}
                color={color}
                selected={color === value}
                onClick={() => choose(color)}
              />
            ))}
          </SwatchGroup>
        ))}
      </div>
    </div>
  );
}

/** The design's own palette: shown when nothing is selected. */
export function DesignPaletteEditor() {
  const palette = useEditorStore((s) => s.palette);
  const setPalette = useEditorStore((s) => s.setPalette);
  const full = palette.length >= PALETTE_MAX_COLORS;
  const [draftColor, setDraftColor] = useState("#c8893b");

  return (
    <div className="space-y-3">
      {palette.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Design palette">
          {palette.map((color) => (
            <li key={color} className="group relative">
              <span
                className="block size-7 rounded-md border shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]"
                style={{ backgroundColor: color }}
                title={color.toUpperCase()}
              />
              <button
                type="button"
                onClick={() => setPalette(removePaletteColor(palette, color))}
                aria-label={`Remove ${color.toUpperCase()} from the palette`}
                className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full border bg-background text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100"
              >
                <X className="size-2.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Keep this design&apos;s colors together. They appear in every color picker.
        </p>
      )}
      <div className="flex gap-2">
        <label
          className={cn(
            "relative inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border bg-background px-2.5 text-xs font-medium transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted",
            full && "pointer-events-none opacity-50",
          )}
        >
          <Plus className="size-3.5" />
          Add color
          <NativeColorInput
            label="Add a color to the palette"
            value={draftColor}
            disabled={full}
            onInput={setDraftColor}
            onCommit={(color) => setPalette(addPaletteColor(palette, color))}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-7 flex-1 text-xs"
              disabled={full}
            >
              Add preset
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {PALETTE_PRESETS.map((preset) => (
              <DropdownMenuItem
                key={preset.id}
                onSelect={() => setPalette(addPaletteColors(palette, preset.colors))}
                className="flex-col items-start gap-1.5"
              >
                <span className="text-xs">{preset.name}</span>
                <span className="flex gap-1">
                  {preset.colors.map((color) => (
                    <span
                      key={color}
                      className="size-3.5 rounded-sm border"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
