"use client";

import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  BringToFront,
  ChevronDown,
  ChevronUp,
  Copy,
  Group,
  Lock,
  LockOpen,
  RotateCw,
  SendToBack,
  Trash2,
  Ungroup,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";

import { FONT_OPTIONS, FONT_WEIGHT_OPTIONS } from "../constants";
import type { SelectionState, SelectionUpdate } from "../lib/editor-controller";
import { getKindLabel } from "../lib/fabric/elements";
import {
  formatShortcut,
  getShortcut,
  SHORTCUTS,
  type ShortcutAction,
} from "../lib/shortcuts";
import { useEditorStore } from "../store/editor-store";
import { AssetSections, FillControls } from "./fabric-controls";
import { DesignPaletteEditor } from "./palette-controls";
import { hasToolSettings, ToolSettingsPanel } from "./tool-settings";
import { ColorField, NumberField } from "./fields";
import { IconButton } from "./icon-button";
import { LayerIcon } from "./layer-icon";
import { PanelHeader, PanelSection } from "./panel-section";

export function PropertiesPanel() {
  const selection = useEditorStore((s) => s.selection);
  const tool = useEditorStore((s) => s.tool);
  if (hasToolSettings(tool)) return <ToolSettingsPanel tool={tool} />;
  return selection ? <SelectionProperties selection={selection} /> : <DesignOverview />;
}

function SelectionProperties({ selection }: { selection: SelectionState }) {
  const controller = useEditorStore((s) => s.controller);
  const layers = useEditorStore((s) => s.layers);
  const update = (patch: SelectionUpdate, options?: { transient: boolean }) =>
    controller?.updateSelection(patch, options);
  const disabled = selection.locked;

  const isMultiple = selection.kind === "multiple";
  const name = isMultiple
    ? `${selection.ids.length} elements`
    : (layers.find((layer) => layer.id === selection.ids[0])?.name ??
      getKindLabel(selection.kind as Exclude<SelectionState["kind"], "multiple">));
  const isText = selection.kind === "text";

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Properties">
        <div className="flex items-center gap-0.5">
          <IconButton
            icon={Copy}
            label="Duplicate"
            shortcut="edit.duplicate"
            size="icon-sm"
            disabled={disabled}
            onClick={() => void controller?.duplicateSelection()}
          />
          <IconButton
            icon={Trash2}
            label="Delete"
            shortcut="edit.delete"
            size="icon-sm"
            disabled={disabled}
            onClick={() => controller?.deleteSelection()}
            className="hover:bg-destructive/10 hover:text-destructive"
          />
        </div>
      </PanelHeader>

      <div className="flex-1 overflow-y-auto">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <LayerIcon
            kind={selection.kind}
            className="size-4 text-muted-foreground"
            strokeWidth={1.75}
          />
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
          {!isMultiple && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() =>
                controller?.setLayerLocked(selection.ids[0], !selection.locked)
              }
            >
              {selection.locked ? <LockOpen /> : <Lock />}
              {selection.locked ? "Unlock" : "Lock"}
            </Button>
          )}
        </div>

        {selection.locked && (
          <p className="mx-4 mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
            This layer is locked. Unlock it to move or edit it.
          </p>
        )}

        {selection.asset && <AssetSections asset={selection.asset} disabled={disabled} />}

        <PanelSection title="Align to artboard">
          <div className="grid grid-cols-6 gap-1">
            <IconButton
              icon={AlignStartVertical}
              label="Align left"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.alignToArtboard("left")}
            />
            <IconButton
              icon={AlignCenterVertical}
              label="Align horizontal centers"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.alignToArtboard("center")}
            />
            <IconButton
              icon={AlignEndVertical}
              label="Align right"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.alignToArtboard("right")}
            />
            <IconButton
              icon={AlignStartHorizontal}
              label="Align top"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.alignToArtboard("top")}
            />
            <IconButton
              icon={AlignCenterHorizontal}
              label="Align vertical centers"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.alignToArtboard("middle")}
            />
            <IconButton
              icon={AlignEndHorizontal}
              label="Align bottom"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.alignToArtboard("bottom")}
            />
          </div>
        </PanelSection>

        <PanelSection title="Layer order">
          <div className="grid grid-cols-4 gap-1">
            <IconButton
              icon={BringToFront}
              label="Bring to front"
              shortcut="arrange.front"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.arrange("front")}
            />
            <IconButton
              icon={ChevronUp}
              label="Bring forward"
              shortcut="arrange.forward"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.arrange("forward")}
            />
            <IconButton
              icon={ChevronDown}
              label="Send backward"
              shortcut="arrange.backward"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.arrange("backward")}
            />
            <IconButton
              icon={SendToBack}
              label="Send to back"
              shortcut="arrange.back"
              size="icon-sm"
              disabled={disabled}
              onClick={() => controller?.arrange("back")}
            />
          </div>
          {(selection.canGroup || selection.canUngroup) && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={() =>
                selection.canGroup
                  ? controller?.groupSelection()
                  : controller?.ungroupSelection()
              }
            >
              {selection.canGroup ? <Group /> : <Ungroup />}
              {selection.canGroup ? "Group selection" : "Ungroup"}
              <ShortcutKeys action={selection.canGroup ? "edit.group" : "edit.ungroup"} />
            </Button>
          )}
        </PanelSection>

        <PanelSection title="Position & size">
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="X position"
              prefix="X"
              value={selection.x}
              disabled={disabled}
              onCommit={(x) => update({ x })}
            />
            <NumberField
              label="Y position"
              prefix="Y"
              value={selection.y}
              disabled={disabled}
              onCommit={(y) => update({ y })}
            />
            <NumberField
              label="Width"
              prefix="W"
              value={selection.width}
              min={1}
              disabled={disabled}
              onCommit={(width) => update({ width })}
            />
            <NumberField
              label="Height"
              prefix="H"
              value={selection.height}
              min={1}
              disabled={disabled || isText}
              onCommit={(height) => update({ height })}
            />
            <NumberField
              label="Rotation"
              prefix={<RotateCw className="size-3" />}
              value={selection.angle}
              min={-360}
              max={360}
              suffix="°"
              disabled={disabled}
              onCommit={(angle) => update({ angle })}
            />
          </div>
        </PanelSection>

        <PanelSection title="Appearance">
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span id="opacity-label">Opacity</span>
                <span className="tabular-nums">{selection.opacity}%</span>
              </div>
              <Slider
                aria-labelledby="opacity-label"
                value={[selection.opacity]}
                min={0}
                max={100}
                step={1}
                disabled={disabled}
                onValueChange={([opacity]) => update({ opacity }, { transient: true })}
                onValueCommit={() => controller?.flushPendingCommit()}
              />
            </div>

            {selection.hasFill && selection.canUseTextile && !selection.hasAssets && (
              <FillControls
                label="Fill"
                color={selection.fill}
                textile={selection.fillTextile}
                disabled={disabled}
              />
            )}

            {selection.hasFill && !(selection.canUseTextile && !selection.hasAssets) && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">
                  {isText ? "Text color" : "Fill"}
                </p>
                <ColorField
                  label={isText ? "Text color" : "Fill"}
                  value={selection.fill}
                  allowNone={!isText}
                  disabled={disabled}
                  onChange={(fill, options) => update({ fill }, options)}
                />
              </div>
            )}

            {selection.hasStroke && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">Outline</p>
                <ColorField
                  label="Outline"
                  value={selection.stroke}
                  allowNone={selection.kind !== "line"}
                  disabled={disabled}
                  onChange={(stroke, options) => update({ stroke }, options)}
                />
                <NumberField
                  label="Outline width"
                  prefix="Width"
                  value={selection.strokeWidth}
                  min={0}
                  max={200}
                  step={0.5}
                  suffix="px"
                  disabled={disabled || !selection.stroke}
                  className="mt-2"
                  onCommit={(strokeWidth) => update({ strokeWidth })}
                />
              </div>
            )}
          </div>
        </PanelSection>

        {selection.text && (
          <TextSection text={selection.text} disabled={disabled} onUpdate={update} />
        )}
      </div>
    </div>
  );
}

function ShortcutKeys({ action }: { action: ShortcutAction }) {
  const shortcut = getShortcut(action);
  if (!shortcut) return null;
  return (
    <KbdGroup className="ml-auto">
      {formatShortcut(shortcut).map((part) => (
        <Kbd key={part}>{part}</Kbd>
      ))}
    </KbdGroup>
  );
}

function TextSection({
  text,
  disabled,
  onUpdate,
}: {
  text: NonNullable<SelectionState["text"]>;
  disabled: boolean;
  onUpdate: (patch: SelectionUpdate) => void;
}) {
  const alignments = [
    { value: "left", label: "Align text left", icon: AlignLeft },
    { value: "center", label: "Center text", icon: AlignCenter },
    { value: "right", label: "Align text right", icon: AlignRight },
  ] as const;

  return (
    <PanelSection title="Text">
      <div className="space-y-2">
        <Select
          value={text.fontFamily}
          disabled={disabled}
          onValueChange={(fontFamily) => onUpdate({ fontFamily })}
        >
          <SelectTrigger aria-label="Font" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FONT_OPTIONS.map((font) => (
              <SelectItem key={font.value} value={font.value}>
                <span style={{ fontFamily: `var(--font-${font.value.toLowerCase()})` }}>
                  {font.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Select
            value={String(text.fontWeight)}
            disabled={disabled}
            onValueChange={(weight) => onUpdate({ fontWeight: Number(weight) })}
          >
            <SelectTrigger aria-label="Font weight" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FONT_WEIGHT_OPTIONS.map((weight) => (
                <SelectItem key={weight.value} value={String(weight.value)}>
                  {weight.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <NumberField
            label="Font size"
            prefix="Size"
            value={text.fontSize}
            min={4}
            max={1000}
            disabled={disabled}
            onCommit={(fontSize) => onUpdate({ fontSize })}
          />
        </div>
        <div className="flex gap-1" role="group" aria-label="Text alignment">
          {alignments.map(({ value, label, icon }) => (
            <IconButton
              key={value}
              icon={icon}
              label={label}
              size="icon-sm"
              active={text.textAlign === value}
              disabled={disabled}
              onClick={() => onUpdate({ textAlign: value })}
            />
          ))}
        </div>
      </div>
    </PanelSection>
  );
}

/** Shown when nothing is selected: artboard info and the shortcut reference. */
function DesignOverview() {
  const layerCount = useEditorStore((s) => s.layers.length);
  const artboard = useEditorStore((s) => s.artboard);
  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Design" />
      <div className="flex-1 overflow-y-auto">
        <PanelSection title="Artboard">
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Size</dt>
            <dd className="text-right tabular-nums">
              {artboard.width} × {artboard.height} px
            </dd>
            <dt className="text-muted-foreground">Layers</dt>
            <dd className="text-right tabular-nums">{layerCount}</dd>
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Add a garment from Templates, snap on parts, then select it to change colors
            and fabrics.
          </p>
        </PanelSection>
        <PanelSection title="Design palette">
          <DesignPaletteEditor />
        </PanelSection>
        <PanelSection title="Keyboard shortcuts">
          <ul className="space-y-1.5">
            {SHORTCUTS.map((shortcut) => (
              <li
                key={shortcut.action}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-muted-foreground">{shortcut.label}</span>
                <KbdGroup>
                  {formatShortcut(shortcut).map((part) => (
                    <Kbd key={part}>{part}</Kbd>
                  ))}
                </KbdGroup>
              </li>
            ))}
            <li className="flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">Nudge (Shift ×10)</span>
              <KbdGroup>
                <Kbd>←</Kbd>
                <Kbd>→</Kbd>
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
              </KbdGroup>
            </li>
          </ul>
        </PanelSection>
      </div>
    </div>
  );
}
