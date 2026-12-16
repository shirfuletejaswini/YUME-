"use client";

import { Info } from "lucide-react";
import { type DragEvent, useState } from "react";

import { AssetThumbnail } from "@/features/library/components/asset-thumbnail";
import { TextileSwatch } from "@/features/library/components/textile-swatch";
import {
  GARMENT_CATEGORIES,
  getGarmentsByCategory,
  getPartsByCategory,
  PART_CATEGORIES,
} from "@/features/library/catalog";
import {
  TEXTILE_CATEGORIES,
  TEXTILES,
  type TextileDefinition,
} from "@/features/library/textiles";
import type { LibraryAsset } from "@/features/library/types";
import { cn } from "@/lib/utils";

import { DRAG_TYPES } from "../lib/drag-types";
import { useEditorStore } from "../store/editor-store";
import { PanelHeader, PanelSection } from "./panel-section";

const tileClass = cn(
  "group flex flex-col items-stretch gap-1.5 rounded-xl border bg-background p-2 text-left transition-all duration-150",
  "hover:-translate-y-px hover:border-plum/30 hover:shadow-panel",
  "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:translate-y-0 disabled:pointer-events-none disabled:opacity-50",
);

function startDrag(event: DragEvent, type: string, value: string) {
  event.dataTransfer.setData(type, value);
  event.dataTransfer.effectAllowed = "copy";
}

function AssetTile({ asset, compact }: { asset: LibraryAsset; compact?: boolean }) {
  const controller = useEditorStore((s) => s.controller);
  return (
    <button
      type="button"
      draggable
      disabled={!controller}
      onDragStart={(event) => startDrag(event, DRAG_TYPES.asset, asset.id)}
      onClick={() => controller?.insertAsset(asset.id)}
      title={`Add ${asset.name.toLowerCase()}`}
      className={tileClass}
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-lg bg-muted/50 p-1.5 text-foreground",
          compact ? "aspect-square" : "aspect-[4/5]",
        )}
      >
        <AssetThumbnail asset={asset} />
      </span>
      <span
        className={cn(
          "truncate text-center text-muted-foreground group-hover:text-foreground",
          compact ? "text-[11px]" : "text-xs",
        )}
      >
        {asset.name}
      </span>
    </button>
  );
}

/** Garment templates: complete front and back flats. */
export function TemplatesPanel() {
  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Templates" />
      <div className="flex-1 overflow-y-auto">
        <p className="px-4 pt-4 text-xs leading-relaxed text-muted-foreground">
          Each template adds its front and back flats. Switch views from the top bar.
        </p>
        {GARMENT_CATEGORIES.map((category) => (
          <PanelSection key={category.id} title={category.label}>
            <div className="grid grid-cols-2 gap-2">
              {getGarmentsByCategory(category.id).map((garment) => (
                <AssetTile key={garment.id} asset={garment} />
              ))}
            </div>
          </PanelSection>
        ))}
      </div>
    </div>
  );
}

/** Garment parts that snap together. */
export function PartsPanel() {
  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Parts" />
      <div className="flex-1 overflow-y-auto">
        <p className="px-4 pt-4 text-xs leading-relaxed text-muted-foreground">
          Click a part to snap it onto the selected garment, or drag it close to a garment
          to snap it into place.
        </p>
        {PART_CATEGORIES.map((category) => (
          <PanelSection key={category.id} title={category.label}>
            <p className="-mt-1.5 mb-2.5 text-[11px] text-muted-foreground">
              {category.hint}
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {getPartsByCategory(category.id).map((part) => (
                <AssetTile key={part.id} asset={part} compact />
              ))}
            </div>
          </PanelSection>
        ))}
      </div>
    </div>
  );
}

/** Where a clicked fabric will go, in words. */
function useFabricTarget(): string | null {
  return useEditorStore((s) => {
    const selection = s.selection;
    if (!selection || selection.locked) return null;
    if (selection.asset) {
      const region = selection.asset.regions.find(
        (item) => item.id === selection.asset?.activeRegionId,
      );
      const name = s.layers.find((layer) => layer.id === selection.ids[0])?.name;
      return region ? `${region.label} · ${name ?? "garment"}` : null;
    }
    return selection.canUseTextile ? "Selected shapes" : null;
  });
}

function TextileTile({
  textile,
  onApply,
}: {
  textile: TextileDefinition;
  onApply: () => void;
}) {
  return (
    <button
      type="button"
      draggable
      onDragStart={(event) => startDrag(event, DRAG_TYPES.textile, textile.id)}
      onClick={onApply}
      title={`Apply ${textile.name.toLowerCase()}`}
      className={cn(tileClass, "p-1.5")}
    >
      <TextileSwatch
        textileId={textile.id}
        className="aspect-square w-full rounded-lg border"
      />
      <span className="truncate text-center text-[11px] text-muted-foreground group-hover:text-foreground">
        {textile.name}
      </span>
    </button>
  );
}

/** Fabrics and prints: click to apply to the selection, or drop onto a region. */
export function FabricsPanel() {
  const controller = useEditorStore((s) => s.controller);
  const target = useFabricTarget();
  const [showHint, setShowHint] = useState(false);

  const apply = (textileId: string) => {
    const applied = controller?.applyTextile(textileId) ?? false;
    setShowHint(!applied);
  };

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Fabrics & prints" />
      <div className="flex-1 overflow-y-auto">
        <div className="px-4 pt-4">
          {target ? (
            <p className="rounded-lg bg-plum-soft px-3 py-2 text-xs text-plum">
              Applies to <span className="font-medium">{target}</span>
            </p>
          ) : (
            <p
              className={cn(
                "flex gap-2 rounded-lg px-3 py-2 text-xs leading-relaxed transition-colors",
                showHint
                  ? "bg-warning/15 text-foreground"
                  : "bg-muted text-muted-foreground",
              )}
              role={showHint ? "status" : undefined}
            >
              <Info className="mt-0.5 size-3.5 shrink-0" />
              Select a garment region or a shape, or drag a fabric straight onto it.
            </p>
          )}
        </div>
        {TEXTILE_CATEGORIES.map((category) => (
          <PanelSection key={category.id} title={category.label}>
            <div className="grid grid-cols-3 gap-1.5">
              {TEXTILES.filter((textile) => textile.category === category.id).map(
                (textile) => (
                  <TextileTile
                    key={textile.id}
                    textile={textile}
                    onApply={() => apply(textile.id)}
                  />
                ),
              )}
            </div>
          </PanelSection>
        ))}
        <p className="px-4 py-4 text-xs leading-relaxed text-muted-foreground">
          Recolor a fabric and change its scale or angle in the properties panel.
        </p>
      </div>
    </div>
  );
}
