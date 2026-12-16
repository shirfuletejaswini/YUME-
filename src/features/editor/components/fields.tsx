"use client";

import { Ban } from "lucide-react";
import {
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useId,
  useState,
} from "react";

import { cn } from "@/lib/utils";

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

const HEX_PATTERN = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;

export function normalizeHex(input: string): string | null {
  const match = HEX_PATTERN.exec(input.trim());
  if (!match) return null;
  let hex = match[1].toLowerCase();
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
  return `#${hex}`;
}

type ColorFieldProps = {
  label: string;
  /** "#rrggbb", or null for none. */
  value: string | null;
  /** `transient` is true while the native picker is being dragged. */
  onChange: (value: string | null, options: { transient: boolean }) => void;
  allowNone?: boolean;
  disabled?: boolean;
};

/** Color swatch (native picker) + hex input, with an optional "none" toggle. */
export function ColorField({
  label,
  value,
  onChange,
  allowNone,
  disabled,
}: ColorFieldProps) {
  const id = useId();
  const display = value ? value.replace("#", "").toUpperCase() : "";
  const [draft, setDraft] = useState(display);
  const [focused, setFocused] = useState(false);
  const [syncedDisplay, setSyncedDisplay] = useState(display);

  if (!focused && display !== syncedDisplay) {
    setSyncedDisplay(display);
    setDraft(display);
  }

  const commitDraft = () => {
    const hex = normalizeHex(draft);
    if (hex && hex !== value) onChange(hex, { transient: false });
    else setDraft(display);
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <label
        htmlFor={id}
        className="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-lg border shadow-[inset_0_0_0_1px_rgb(0_0_0/0.04)] focus-within:ring-3 focus-within:ring-ring/50"
        style={{ backgroundColor: value ?? "transparent" }}
      >
        {!value && (
          <span className="absolute inset-0 flex items-center justify-center bg-background text-muted-foreground">
            <Ban className="size-4" />
          </span>
        )}
        <span className="sr-only">{`${label} color picker`}</span>
        <input
          id={id}
          type="color"
          value={value ?? "#ffffff"}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value, { transient: true })}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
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
