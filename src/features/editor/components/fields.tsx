"use client";

import { Ban } from "lucide-react";
import { type FocusEvent, type KeyboardEvent, type ReactNode, useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { normalizeHex } from "@/features/palettes/palette";
import { cn } from "@/lib/utils";

import { useEditorStore } from "../store/editor-store";
import { NativeColorInput } from "./native-color-input";
import { ColorLibrary } from "./palette-controls";

type NumberFieldProps = {
  label: string;
  /** Short visible prefix such as "X" or an icon. */
  prefix?: ReactNode;
  value: number;
  onCommit: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  className?: string;
};

/**
 * Numeric input that commits on Enter/blur, supports ↑/↓ (Shift ×10) and
 * reverts invalid input instead of applying it.
 */
export function NumberField({
  label,
  prefix,
  value,
  onCommit,
  min = -100000,
  max = 100000,
  step = 1,
  suffix,
  disabled,
  className,
}: NumberFieldProps) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const [syncedValue, setSyncedValue] = useState(value);

  // Follow external changes (e.g. dragging on the canvas) unless the user is typing.
  if (!focused && value !== syncedValue) {
    setSyncedValue(value);
    setDraft(String(value));
  }

  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  const commit = (raw: string) => {
    const parsed = Number.parseFloat(raw.replace(",", "."));
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clamp(parsed);
    setDraft(String(next));
    if (next !== value) onCommit(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      commit(draft);
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      setDraft(String(value));
      event.currentTarget.blur();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const base = Number.parseFloat(draft);
      const delta = (event.key === "ArrowUp" ? 1 : -1) * step * (event.shiftKey ? 10 : 1);
      const next = clamp((Number.isFinite(base) ? base : value) + delta);
      setDraft(String(next));
      onCommit(next);
    }
  };

  return (
    <label
      className={cn(
        "flex h-8 min-w-0 items-center gap-1.5 rounded-lg border border-transparent bg-muted/70 px-2 text-sm transition-colors",
        "focus-within:border-ring focus-within:bg-background focus-within:ring-3 focus-within:ring-ring/30 hover:border-border",
        disabled && "pointer-events-none opacity-50",
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      {prefix && (
        <span aria-hidden="true" className="shrink-0 text-xs text-muted-foreground">
          {prefix}
        </span>
      )}
      <input
        type="text"
        inputMode="decimal"
        value={draft}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event: FocusEvent<HTMLInputElement>) => {
          setFocused(true);
          event.target.select();
        }}
        onBlur={() => {
          setFocused(false);
          commit(draft);
        }}
        onKeyDown={onKeyDown}
        className="w-full min-w-0 bg-transparent tabular-nums outline-none"
      />
      {suffix && (
        <span aria-hidden="true" className="shrink-0 text-xs text-muted-foreground">
          {suffix}
        </span>
      )}
    </label>
  );
}

type ColorFieldProps = {
  label: string;
  /** "#rrggbb", or null for none. */
  value: string | null;
  /** `transient` is true while the system picker is being dragged. */
  onChange: (value: string | null, options: { transient: boolean }) => void;
  allowNone?: boolean;
  disabled?: boolean;
};

/**
 * Color swatch + hex input, with an optional "none" toggle. The swatch opens
 * the color library: system picker, eyedropper, palettes and recent colors.
 */
export function ColorField({
  label,
  value,
  onChange,
  allowNone,
  disabled,
}: ColorFieldProps) {
  const rememberColor = useEditorStore((s) => s.rememberColor);
  const display = value ? value.replace("#", "").toUpperCase() : "";
  const [draft, setDraft] = useState(display);
  const [focused, setFocused] = useState(false);
  const [syncedDisplay, setSyncedDisplay] = useState(display);
  const [open, setOpen] = useState(false);

  if (!focused && display !== syncedDisplay) {
    setSyncedDisplay(display);
    setDraft(display);
  }

  const commitDraft = () => {
    const hex = normalizeHex(draft);
    if (hex && hex !== value) {
      onChange(hex, { transient: false });
      rememberColor(hex);
    } else setDraft(display);
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            aria-label={`${label}: open colors`}
            title="Colors, palettes and eyedropper"
            className="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-lg border shadow-[inset_0_0_0_1px_rgb(0_0_0/0.04)] transition-shadow hover:ring-3 hover:ring-ring/20 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            style={{ backgroundColor: value ?? "transparent" }}
          >
            {!value && (
              <span className="absolute inset-0 flex items-center justify-center bg-background text-muted-foreground">
                <Ban className="size-4" />
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" side="left" className="w-64 p-3">
          <label className="relative mb-3 flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-2 text-xs font-medium transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted">
            <span
              aria-hidden="true"
              className="size-4 rounded-sm border"
              style={{ backgroundColor: value ?? "#ffffff" }}
            />
            Custom color…
            <NativeColorInput
              label={`${label} custom color`}
              value={value ?? "#ffffff"}
              onInput={(next) => onChange(next, { transient: true })}
              onCommit={(next) => {
                onChange(next, { transient: false });
                rememberColor(next);
              }}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
          <ColorLibrary
            value={value}
            onPick={(color) => onChange(color, { transient: false })}
            onClose={() => setOpen(false)}
          />
        </PopoverContent>
      </Popover>
      <label className="flex h-8 min-w-0 flex-1 items-center gap-1 rounded-lg border border-transparent bg-muted/70 px-2 text-sm transition-colors focus-within:border-ring focus-within:bg-background focus-within:ring-3 focus-within:ring-ring/30 hover:border-border">
        <span className="sr-only">{`${label} hex value`}</span>
        <span aria-hidden="true" className="text-xs text-muted-foreground">
          #
        </span>
        <input
          type="text"
          value={draft}
          placeholder={allowNone ? "None" : ""}
          maxLength={7}
          spellCheck={false}
          disabled={disabled}
          onChange={(event) => setDraft(event.target.value)}
          onFocus={(event) => {
            setFocused(true);
            event.target.select();
          }}
          onBlur={() => {
            setFocused(false);
            commitDraft();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          className="w-full min-w-0 bg-transparent font-mono text-xs uppercase outline-none placeholder:font-sans placeholder:normal-case"
        />
      </label>
      {allowNone && (
        <button
          type="button"
          aria-label={
            value ? `Remove ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`
          }
          title={value ? `Remove ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}
          aria-pressed={!value}
          onClick={() => onChange(value ? null : "#1c1a17", { transient: false })}
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
            !value && "bg-muted text-foreground",
          )}
        >
          <Ban className="size-4" />
        </button>
      )}
    </div>
  );
}
