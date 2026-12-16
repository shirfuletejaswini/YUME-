"use client";

import { Eye, EyeOff, Layers, Lock, LockOpen } from "lucide-react";
import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";

import { cn } from "@/lib/utils";

import { LAYER_NAME_MAX_LENGTH } from "../constants";
import type { LayerItem } from "../lib/editor-controller";
import { useEditorStore } from "../store/editor-store";
import { LayerIcon } from "./layer-icon";
import { PanelHeader } from "./panel-section";

const LAYER_DRAG_TYPE = "application/x-yume-layer";

export function LayersPanel() {
  const controller = useEditorStore((s) => s.controller);
  const layers = useEditorStore((s) => s.layers);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  // Layers are listed top-most first; the canvas stack index is reversed.
  const stackIndexOf = (displayIndex: number) => layers.length - 1 - displayIndex;

  const onDrop = (event: DragEvent, displayIndex: number) => {
    event.preventDefault();
    setDropTarget(null);
    const id = event.dataTransfer.getData(LAYER_DRAG_TYPE);
    if (id) controller?.moveLayer(id, stackIndexOf(displayIndex));
  };

  return (
    <div className="flex h-full flex-col">
      <PanelHeader title="Layers">
        <span className="text-xs text-muted-foreground tabular-nums">
          {layers.length}
        </span>
      </PanelHeader>

      {layers.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <Layers className="size-6 text-muted-foreground/60" strokeWidth={1.5} />
          <p className="text-sm font-medium">No layers yet</p>
          <p className="text-xs text-muted-foreground">
            Add a shape or text from Elements. Each one appears here as a layer.
          </p>
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto p-2" aria-label="Layers">
          {layers.map((layer, index) => (
            <LayerRow
              key={layer.id}
              layer={layer}
              isDropTarget={dropTarget === layer.id}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes(LAYER_DRAG_TYPE)) return;
                event.preventDefault();
                setDropTarget(layer.id);
              }}
              onDragLeave={() =>
                setDropTarget((current) => (current === layer.id ? null : current))
              }
              onDrop={(event) => onDrop(event, index)}
            />
          ))}
        </ul>
      )}

      {layers.length > 1 && (
        <p className="border-t px-4 py-3 text-xs text-muted-foreground">
          Drag to reorder. Double-click a name to rename.
        </p>
      )}
    </div>
  );
}

type LayerRowProps = {
  layer: LayerItem;
  isDropTarget: boolean;
  onDragOver: (event: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (event: DragEvent) => void;
};

function LayerRow({
  layer,
  isDropTarget,
  onDragOver,
  onDragLeave,
  onDrop,
}: LayerRowProps) {
  const controller = useEditorStore((s) => s.controller);
  const [renaming, setRenaming] = useState(false);

  const select = (event: MouseEvent) => {
    controller?.selectLayer(layer.id, event.shiftKey || event.metaKey || event.ctrlKey);
  };

  return (
    <li
      draggable={!renaming}
      onDragStart={(event) => {
        event.dataTransfer.setData(LAYER_DRAG_TYPE, layer.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        "group relative flex h-9 items-center gap-1 rounded-lg pr-1 text-sm transition-colors",
        layer.selected ? "bg-plum-soft text-plum" : "hover:bg-muted",
        !layer.visible && "text-muted-foreground",
        isDropTarget && "ring-2 ring-plum/40",
      )}
    >
      {renaming ? (
        <RenameInput
          initial={layer.name}
          onDone={(name) => {
            setRenaming(false);
            if (name !== null) controller?.renameLayer(layer.id, name);
          }}
        />
      ) : (
        <button
          type="button"
          onClick={select}
          onDoubleClick={() => setRenaming(true)}
          onKeyDown={(event) => {
            if (event.key === "F2") setRenaming(true);
          }}
          aria-pressed={layer.selected}
          disabled={!layer.visible}
          className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg pl-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default"
        >
          <LayerIcon
            kind={layer.kind}
            className="size-4 shrink-0 opacity-70"
            strokeWidth={1.75}
          />
          <span className="truncate">{layer.name}</span>
        </button>
      )}

      <LayerToggle
        label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
        pinned={layer.locked}
        onClick={() => controller?.setLayerLocked(layer.id, !layer.locked)}
      >
        {layer.locked ? <Lock /> : <LockOpen />}
      </LayerToggle>
      <LayerToggle
        label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
        pinned={!layer.visible}
        onClick={() => controller?.setLayerVisibility(layer.id, !layer.visible)}
      >
        {layer.visible ? <Eye /> : <EyeOff />}
      </LayerToggle>
    </li>
  );
}

function LayerToggle({
  label,
  pinned,
  onClick,
  children,
}: {
  label: string;
  pinned: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&_svg]:size-3.5",
        pinned ? "opacity-100" : "opacity-0 group-hover:opacity-100",
      )}
    >
      {children}
    </button>
  );
}

function RenameInput({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (name: string | null) => void;
}) {
  const [value, setValue] = useState(initial);
  const doneRef = useRef(false);
  // Enter/Escape unmount the input, which also fires blur: report only once.
  const finish = (name: string | null) => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(name);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") finish(value);
    if (event.key === "Escape") finish(null);
  };

  return (
    <input
      autoFocus
      value={value}
      maxLength={LAYER_NAME_MAX_LENGTH}
      aria-label="Layer name"
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={onKeyDown}
      onFocus={(event) => event.target.select()}
      className="mx-1 h-7 min-w-0 flex-1 rounded-md border border-ring bg-background px-2 text-sm text-foreground outline-none"
    />
  );
}
