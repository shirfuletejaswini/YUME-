"use client";

import { SwatchBook, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { TextileSwatch } from "@/features/library/components/textile-swatch";
import {
  getTextile,
  TEXTILE_SCALE_MAX,
  TEXTILE_SCALE_MIN,
  type TextileFill,
} from "@/features/library/textiles";
import { cn } from "@/lib/utils";

import type { AssetSelection, RegionState } from "../lib/editor-controller";
import { LINE_WEIGHT_MAX, LINE_WEIGHT_MIN } from "../lib/fabric/assets";
import { useEditorStore } from "../store/editor-store";
import { ColorField } from "./fields";
import { PanelSection } from "./panel-section";

type EditOptions = { transient: boolean };

function LabeledSlider({
  id,
  label,
  value,
  display,
  min,
  max,
  step,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const controller = useEditorStore((s) => s.controller);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
        <span id={id}>{label}</span>
        <span className="tabular-nums">{display}</span>
      </div>
      <Slider
        aria-labelledby={id}
        value={[value]}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={([next]) => onChange(next)}
        onValueCommit={() => controller?.flushPendingCommit()}
      />
    </div>
  );
}

/**
 * Color plus optional fabric for one fill target: a garment region
 * (`regionId`) or, without one, the selected shapes.
 */
export function FillControls({
  regionId,
  label,
  color,
  textile,
  disabled,
}: {
  regionId?: string;
  label: string;
  color: string | null;
  textile: TextileFill | null;
  disabled: boolean;
}) {
  const controller = useEditorStore((s) => s.controller);
  const toggleLeftPanel = useEditorStore((s) => s.toggleLeftPanel);
  const leftPanel = useEditorStore((s) => s.leftPanel);
  const setTextile = (next: TextileFill | null, options?: EditOptions) =>
    controller?.setRegionTextile(regionId, next, options);
  const definition = textile ? getTextile(textile.id) : undefined;
  const sliderId = `${regionId ?? "shape"}-textile`;

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-2 text-xs text-muted-foreground">
          {textile ? "Background color" : label}
        </p>
        <ColorField
          label={textile ? "Background color" : label}
          value={color}
          allowNone={!regionId && !textile}
          disabled={disabled}
          onChange={(next, options) =>
            textile && next
              ? setTextile({ ...textile, base: next }, options)
              : controller?.setRegionColor(regionId, next, options)
          }
        />
      </div>

      {textile ? (
        <div className="space-y-3 rounded-xl border p-3">
          <div className="flex items-center gap-2.5">
            <TextileSwatch
              textileId={textile.id}
              colors={{ base: textile.base, ink: textile.ink }}
              className="size-9 shrink-0 rounded-lg border"
            />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {definition?.name ?? "Fabric"}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Remove fabric"
              title="Remove fabric"
              disabled={disabled}
              onClick={() => setTextile(null)}
            >
              <X />
            </Button>
          </div>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Pattern color</p>
            <ColorField
              label="Pattern color"
              value={textile.ink}
              disabled={disabled}
              onChange={(ink, options) => ink && setTextile({ ...textile, ink }, options)}
            />
          </div>
          <LabeledSlider
            id={`${sliderId}-scale`}
            label="Scale"
            value={textile.scale}
            display={`${Math.round(textile.scale * 100)}%`}
            min={TEXTILE_SCALE_MIN}
            max={TEXTILE_SCALE_MAX}
            step={0.05}
            disabled={disabled}
            onChange={(scale) => setTextile({ ...textile, scale }, { transient: true })}
          />
          <LabeledSlider
            id={`${sliderId}-angle`}
            label="Rotation"
            value={textile.angle}
            display={`${Math.round(textile.angle)}°`}
            min={0}
            max={359}
            step={1}
            disabled={disabled}
            onChange={(angle) => setTextile({ ...textile, angle }, { transient: true })}
          />
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          disabled={disabled}
          onClick={() => {
            if (leftPanel !== "fabrics") toggleLeftPanel("fabrics");
          }}
        >
          <SwatchBook />
          Add a fabric or print
        </Button>
      )}
    </div>
  );
}

function RegionChip({
  region,
  active,
  onSelect,
}: {
  region: RegionState;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-lg border px-2 text-xs transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active
          ? "border-plum/40 bg-plum-soft text-plum"
          : "text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground",
      )}
    >
      {region.textile ? (
        <TextileSwatch
          textileId={region.textile.id}
          colors={{ base: region.textile.base, ink: region.textile.ink }}
          zoom={0.4}
          className="size-4 shrink-0 rounded-sm border"
        />
      ) : (
        <span
          aria-hidden="true"
          className="size-4 shrink-0 rounded-sm border"
          style={{ backgroundColor: region.color ?? "transparent" }}
        />
      )}
      <span className="truncate">{region.label}</span>
    </button>
  );
}

/** Regions, fabrics and line style of the selected garment or part. */
export function AssetSections({
  asset,
  disabled,
}: {
  asset: AssetSelection;
  disabled: boolean;
}) {
  const controller = useEditorStore((s) => s.controller);
  const active =
    asset.regions.find((region) => region.id === asset.activeRegionId) ??
    asset.regions[0];
  const setLines = (
    update: Parameters<NonNullable<typeof controller>["setLineStyle"]>[0],
    options?: EditOptions,
  ) => controller?.setLineStyle(update, options);

  return (
    <>
      <PanelSection title="Colors & fabrics">
        {asset.regions.length > 1 && (
          <>
            <div
              role="radiogroup"
              aria-label="Garment area"
              className="mb-2 flex flex-wrap gap-1.5"
            >
              {asset.regions.map((region) => (
                <RegionChip
                  key={region.id}
                  region={region}
                  active={region.id === active?.id}
                  onSelect={() => controller?.setActiveRegion(region.id)}
                />
              ))}
            </div>
            <p className="mb-3 text-[11px] text-muted-foreground">
              Tip: click an area of the garment to pick it.
            </p>
          </>
        )}
        {active && (
          <FillControls
            key={active.id}
            regionId={active.id}
            label={asset.regions.length > 1 ? `${active.label} color` : "Color"}
            color={active.color}
            textile={active.textile}
            disabled={disabled}
          />
        )}
      </PanelSection>

      <PanelSection title="Lines">
        <div className="space-y-3">
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Outline & seams</p>
            <ColorField
              label="Line color"
              value={asset.lineColor}
              disabled={disabled}
              onChange={(lineColor, options) =>
                lineColor && setLines({ lineColor }, options)
              }
            />
          </div>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Topstitching</p>
            <ColorField
              label="Stitch color"
              value={asset.stitchColor}
              disabled={disabled}
              onChange={(stitchColor, options) =>
                stitchColor && setLines({ stitchColor }, options)
              }
            />
          </div>
          <LabeledSlider
            id="line-weight"
            label="Line weight"
            value={asset.lineWeight}
            display={`${asset.lineWeight.toFixed(2).replace(/\.?0+$/, "")}×`}
            min={LINE_WEIGHT_MIN}
            max={LINE_WEIGHT_MAX}
            step={0.05}
            disabled={disabled}
            onChange={(lineWeight) => setLines({ lineWeight }, { transient: true })}
          />
        </div>
      </PanelSection>
    </>
  );
}
