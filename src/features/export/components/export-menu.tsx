"use client";

import { ChevronDown, Download, FileText, ImageIcon, Loader2 } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useEditorStore } from "@/features/editor/store/editor-store";
import { useAuth } from "@/features/auth/use-auth";
import { cn } from "@/lib/utils";

import {
  EXPORT_SCALES,
  type ExportScale,
  type ExportViewChoice,
  exportPng,
  exportSize,
  exportSpecSheet,
  exportViewChoices,
  exportViewLabel,
} from "../export-design";
import { ExportTooLargeError } from "../render-view";

/** The open design as export needs it, read from the editor right now. */
function useCurrentDesign() {
  const controller = useEditorStore((s) => s.controller);
  const artboard = useEditorStore((s) => s.artboard);
  const palette = useEditorStore((s) => s.palette);
  const title = useEditorStore((s) => s.title);
  const workspace = useEditorStore((s) => s.workspace);

  const read = () => {
    if (!controller || !workspace) return null;
    controller.flushPendingCommit();
    return {
      document: { artboard, palette, views: controller.serializeViews() },
      title,
      getImageUrls: (ids: readonly string[]) => workspace.images.getUrls(ids),
    };
  };
  return { ready: Boolean(controller && workspace), read };
}

type CurrentDesign = NonNullable<ReturnType<ReturnType<typeof useCurrentDesign>["read"]>>;

export function ExportMenu() {
  const { ready, read } = useCurrentDesign();
  const auth = useAuth();
  const inAccount = useEditorStore((s) => s.workspace?.kind === "cloud");
  const showNotice = useEditorStore((s) => s.showNotice);
  // The design is read once when the PNG dialog opens; null while it is closed.
  const [pngDesign, setPngDesign] = useState<CurrentDesign | null>(null);
  const [specPending, setSpecPending] = useState(false);

  const exportSpec = async () => {
    const design = read();
    if (!design) return;
    setSpecPending(true);
    try {
      await exportSpecSheet({
        ...design,
        designer: inAccount && auth.status === "signed-in" ? auth.user.displayName : null,
      });
    } catch (reason) {
      console.error("Spec sheet export failed", reason);
      showNotice("The spec sheet couldn't be created. Please try again.", "error");
    } finally {
      setSpecPending(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5"
            disabled={!ready}
            aria-label="Export"
          >
            {specPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Download aria-hidden="true" />
            )}
            {/* Icon-only on tablets, where the top bar is tight. */}
            <span className="hidden xl:inline">Export</span>
            <ChevronDown
              className="hidden size-3 opacity-60 xl:block"
              aria-hidden="true"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem onSelect={() => setPngDesign(read())}>
            <ImageIcon />
            <div className="flex flex-col">
              <span>PNG image…</span>
              <span className="text-xs text-muted-foreground">Up to 4× resolution</span>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={specPending} onSelect={() => void exportSpec()}>
            <FileText />
            <div className="flex flex-col">
              <span>Spec sheet (PDF)</span>
              <span className="text-xs text-muted-foreground">
                Flats, colors and fabrics
              </span>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {pngDesign && (
        <ExportPngDialog design={pngDesign} onClose={() => setPngDesign(null)} />
      )}
    </>
  );
}

function ExportPngDialog({
  design,
  onClose,
}: {
  design: CurrentDesign;
  onClose: () => void;
}) {
  const activeViewId = useEditorStore((s) => s.activeViewId);
  const choices = exportViewChoices(design.document);
  const [choice, setChoice] = useState<ExportViewChoice>(
    choices.includes(activeViewId) ? activeViewId : choices[0],
  );
  const [scale, setScale] = useState<ExportScale>(2);
  const [transparent, setTransparent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const transparentId = useId();
  const size = exportSize(design.document, choice, scale);

  const onExport = async () => {
    setPending(true);
    setError(null);
    try {
      await exportPng({ ...design, choice, scale, transparent });
      onClose();
    } catch (reason) {
      console.error("PNG export failed", reason);
      setError(
        reason instanceof ExportTooLargeError
          ? "That size is too large for this browser. Choose a smaller size."
          : "The image couldn't be created. Please try again.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export as PNG</DialogTitle>
          <DialogDescription>
            Download the artboard as an image, without guides or selection.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 py-1">
          <Choice
            label="View"
            value={choice}
            onChange={setChoice}
            options={choices.map((value) => ({ value, label: exportViewLabel(value) }))}
          />
          <Choice
            label="Size"
            value={scale}
            onChange={setScale}
            options={EXPORT_SCALES.map((value) => ({ value, label: `${value}×` }))}
            hint={`${size.width.toLocaleString()} × ${size.height.toLocaleString()} px`}
          />
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor={transparentId}>Transparent background</Label>
              <span className="text-xs text-muted-foreground">
                Leaves out the white paper behind the design.
              </span>
            </div>
            <Switch
              id={transparentId}
              checked={transparent}
              onCheckedChange={setTransparent}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={() => void onExport()} disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {pending ? "Exporting…" : "Download PNG"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Choice<T extends string | number>({
  label,
  value,
  onChange,
  options,
  hint,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  hint?: string;
}) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
        {hint && (
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {hint}
          </span>
        )}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="flex gap-1 rounded-xl bg-muted/70 p-1"
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={cn(
                "h-8 flex-1 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                active
                  ? "bg-background text-foreground shadow-panel"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
