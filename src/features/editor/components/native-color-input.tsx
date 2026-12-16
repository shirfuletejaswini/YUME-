"use client";

import { useEffect, useRef } from "react";

type NativeColorInputProps = {
  label: string;
  value: string;
  /** Fires continuously while the system picker is dragged. */
  onInput: (value: string) => void;
  /** Fires once when the system picker closes with a new color. */
  onCommit: (value: string) => void;
  disabled?: boolean;
  className?: string;
};

/**
 * The browser's color picker. React merges its `input` and `change` events, so
 * the final pick is read from the native `change` event.
 */
export function NativeColorInput({
  label,
  value,
  onInput,
  onCommit,
  disabled,
  className,
}: NativeColorInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const commitRef = useRef(onCommit);
  useEffect(() => {
    commitRef.current = onCommit;
  });
  useEffect(() => {
    const input = ref.current;
    if (!input) return;
    const handleChange = () => commitRef.current(input.value);
    input.addEventListener("change", handleChange);
    return () => input.removeEventListener("change", handleChange);
  }, []);

  return (
    <input
      ref={ref}
      type="color"
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onInput(event.target.value)}
      className={className}
    />
  );
}
