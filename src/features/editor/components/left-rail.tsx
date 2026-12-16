"use client";

import { ImageUp, Layers, Puzzle, Shapes, Shirt, SwatchBook } from "lucide-react";

import { cn } from "@/lib/utils";

import { type LeftPanel, useEditorStore } from "../store/editor-store";

export const PANEL_TABS: Array<{ id: LeftPanel; label: string; icon: typeof Shapes }> = [
  { id: "templates", label: "Templates", icon: Shirt },
  { id: "parts", label: "Parts", icon: Puzzle },
  { id: "fabrics", label: "Fabrics", icon: SwatchBook },
  { id: "elements", label: "Elements", icon: Shapes },
  { id: "uploads", label: "Uploads", icon: ImageUp },
  { id: "layers", label: "Layers", icon: Layers },
];

/** Vertical tab rail that opens the left flyout panels. */
export function LeftRail() {
  const leftPanel = useEditorStore((s) => s.leftPanel);
  const toggleLeftPanel = useEditorStore((s) => s.toggleLeftPanel);

  return (
    <nav
      aria-label="Studio panels"
      className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1 border-r bg-card py-3"
    >
      {PANEL_TABS.map(({ id, label, icon: Icon }) => {
        const active = leftPanel === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            // Only the open panel is on the page.
            aria-controls={active ? `panel-${id}` : undefined}
            onClick={() => toggleLeftPanel(id)}
            className={cn(
              "flex w-14 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium text-muted-foreground transition-colors duration-150",
              "hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              active && "bg-plum-soft text-plum hover:bg-plum-soft hover:text-plum",
            )}
          >
            <Icon className="size-5" strokeWidth={1.75} />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
