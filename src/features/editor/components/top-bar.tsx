"use client";

import {
  AlertCircle,
  Brush,
  Check,
  ChevronDown,
  Eraser,
  Hand,
  Loader2,
  MousePointer2,
  PanelRight,
  PenTool,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useState } from "react";

import { Logo } from "@/components/common/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  PROJECT_TITLE_MAX_LENGTH,
  projectTitleSchema,
} from "@/features/projects/project-schema";
import { ExportMenu } from "@/features/export/components/export-menu";
import { ShareButton } from "@/features/sharing/components/share-dialog";
import { cn } from "@/lib/utils";

import { VIEW_NAMES, VIEW_ORDER } from "../lib/document";
import { formatShortcut, getShortcut, type ShortcutAction } from "../lib/shortcuts";
import { useEditorStore } from "../store/editor-store";
import { IconButton } from "./icon-button";

export function TopBar() {
  const controller = useEditorStore((s) => s.controller);
  const tool = useEditorStore((s) => s.tool);
  const canUndo = useEditorStore((s) => s.canUndo);
  const canRedo = useEditorStore((s) => s.canRedo);
  const rightPanelOpen = useEditorStore((s) => s.rightPanelOpen);
  const setRightPanelOpen = useEditorStore((s) => s.setRightPanelOpen);
  const inAccount = useEditorStore((s) => s.workspace?.kind === "cloud");
  const projectId = useEditorStore((s) => s.projectId);
  const title = useEditorStore((s) => s.title);

  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-card px-3">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href={inAccount ? "/dashboard" : "/"}
              aria-label={inAccount ? "Your designs" : "YUME home"}
              className="rounded-lg p-1 transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <Logo markOnly />
            </Link>
          </TooltipTrigger>
          <TooltipContent>{inAccount ? "Your designs" : "Home"}</TooltipContent>
        </Tooltip>
        <Separator orientation="vertical" className="mx-1 h-6!" />
        <ProjectTitle />
        <SaveIndicator />
      </div>

      <div className="flex items-center gap-1 rounded-xl bg-muted/70 p-1">
        <IconButton
          icon={MousePointer2}
          label="Select"
          shortcut="tool.select"
          active={tool === "select"}
          onClick={() => controller?.setTool("select")}
          disabled={!controller}
        />
        <IconButton
          icon={Hand}
          label="Hand"
          shortcut="tool.hand"
          active={tool === "hand"}
          onClick={() => controller?.setTool("hand")}
          disabled={!controller}
        />
        <Separator orientation="vertical" className="mx-0.5 h-5!" />
        <IconButton
          icon={Brush}
          label="Brush"
          shortcut="tool.brush"
          active={tool === "brush"}
          onClick={() => controller?.setTool("brush")}
          disabled={!controller}
        />
        <IconButton
          icon={PenTool}
          label="Pen"
          shortcut="tool.pen"
          active={tool === "pen"}
          onClick={() => controller?.setTool("pen")}
          disabled={!controller}
        />
        <IconButton
          icon={Eraser}
          label="Eraser"
          shortcut="tool.eraser"
          active={tool === "eraser"}
          onClick={() => controller?.setTool("eraser")}
          disabled={!controller}
        />
      </div>
      <ViewToggle />

      <div className="flex flex-1 items-center justify-end gap-1">
        <IconButton
          icon={Undo2}
          label="Undo"
          shortcut="edit.undo"
          disabled={!canUndo}
          onClick={() => void controller?.undo()}
        />
        <IconButton
          icon={Redo2}
          label="Redo"
          shortcut="edit.redo"
          disabled={!canRedo}
          onClick={() => void controller?.redo()}
        />
        <Separator orientation="vertical" className="mx-1 h-6!" />
        <ZoomControls />
        <Separator orientation="vertical" className="mx-1 h-6!" />
        <ExportMenu />
        {projectId && (
          <ShareButton projectId={projectId} title={title} inAccount={inAccount} />
        )}
        <Separator orientation="vertical" className="mx-1 h-6!" />
        <IconButton
          icon={PanelRight}
          label={rightPanelOpen ? "Hide properties" : "Show properties"}
          active={rightPanelOpen}
          onClick={() => setRightPanelOpen(!rightPanelOpen)}
        />
      </div>
    </header>
  );
}

/** Switches between the front and back flats of the design. */
function ViewToggle() {
  const controller = useEditorStore((s) => s.controller);
  const activeViewId = useEditorStore((s) => s.activeViewId);
  return (
    <div
      role="radiogroup"
      aria-label="Design view"
      className="flex items-center gap-0.5 rounded-xl bg-muted/70 p-1"
    >
      {VIEW_ORDER.map((viewId) => {
        const active = viewId === activeViewId;
        return (
          <button
            key={viewId}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={!controller}
            onClick={() => void controller?.switchView(viewId)}
            className={cn(
              "h-8 rounded-lg px-3 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50",
              active
                ? "bg-background text-foreground shadow-panel"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {VIEW_NAMES[viewId]}
          </button>
        );
      })}
    </div>
  );
}

function ProjectTitle() {
  const title = useEditorStore((s) => s.title);
  const setTitle = useEditorStore((s) => s.setTitle);
  const [draft, setDraft] = useState(title);
  const [invalid, setInvalid] = useState(false);
  const [syncedTitle, setSyncedTitle] = useState(title);

  if (title !== syncedTitle) {
    setSyncedTitle(title);
    setDraft(title);
  }
  useEffect(() => {
    document.title = `${title} · YUME`;
  }, [title]);

  const commit = () => {
    const parsed = projectTitleSchema.safeParse(draft);
    if (!parsed.success) {
      setDraft(title);
      setInvalid(false);
      return;
    }
    setInvalid(false);
    if (parsed.data !== title) setTitle(parsed.data);
    else setDraft(title);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key === "Escape") {
      setDraft(title);
      setInvalid(false);
      requestAnimationFrame(() => (event.target as HTMLInputElement).blur());
    }
  };

  return (
    <input
      value={draft}
      maxLength={PROJECT_TITLE_MAX_LENGTH}
      aria-label="Design name"
      aria-invalid={invalid}
      spellCheck={false}
      onChange={(event) => {
        setDraft(event.target.value);
        setInvalid(!projectTitleSchema.safeParse(event.target.value).success);
      }}
      onBlur={commit}
      onKeyDown={onKeyDown}
      className={cn(
        "h-8 w-[clamp(8rem,22vw,18rem)] min-w-0 truncate rounded-lg border border-transparent bg-transparent px-2 text-sm font-medium transition-colors outline-none",
        "hover:border-border focus:border-ring focus:bg-background focus:ring-3 focus:ring-ring/30",
        "aria-invalid:border-destructive",
      )}
    />
  );
}

const SAVE_LABELS = {
  saved: { label: "Saved", icon: Check, className: "text-muted-foreground" },
  unsaved: { label: "Unsaved", icon: null, className: "text-muted-foreground" },
  saving: { label: "Saving…", icon: Loader2, className: "text-muted-foreground" },
  error: { label: "Not saved", icon: AlertCircle, className: "text-destructive" },
} as const;

function SaveIndicator() {
  const status = useEditorStore((s) => s.saveStatus);
  const inAccount = useEditorStore((s) => s.workspace?.kind === "cloud");
  const { label, icon: Icon, className } = SAVE_LABELS[status];
  const description = inAccount
    ? status === "error"
      ? "Saving to your account failed. Keep this tab open; YUME tries again with your next change."
      : "Saved automatically to your account."
    : status === "error"
      ? "Saving to this browser failed. Keep this tab open and check that site data is allowed."
      : "Guest designs are saved automatically in this browser. Sign in to keep them in an account.";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="status"
          tabIndex={0}
          className={cn(
            "hidden shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:inline-flex",
            className,
          )}
        >
          {Icon ? (
            <Icon className={cn("size-3.5", status === "saving" && "animate-spin")} />
          ) : (
            <span className="size-1.5 rounded-full bg-warning" aria-hidden="true" />
          )}
          {label}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-60">{description}</TooltipContent>
    </Tooltip>
  );
}

function MenuShortcut({ action }: { action: ShortcutAction }) {
  const shortcut = getShortcut(action);
  if (!shortcut) return null;
  return (
    <DropdownMenuShortcut>{formatShortcut(shortcut).join(" ")}</DropdownMenuShortcut>
  );
}

function ZoomControls() {
  const controller = useEditorStore((s) => s.controller);
  const zoom = useEditorStore((s) => s.zoom);

  return (
    <div className="flex items-center">
      <IconButton
        icon={ZoomOut}
        label="Zoom out"
        shortcut="view.zoomOut"
        disabled={!controller}
        onClick={() => controller?.zoomOut()}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="w-[4.5rem] justify-center gap-0.5 font-mono text-xs tabular-nums"
            disabled={!controller}
            aria-label={`Zoom level ${Math.round(zoom * 100)}%`}
          >
            {Math.round(zoom * 100)}%
            <ChevronDown className="size-3 opacity-60" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onSelect={() => controller?.zoomIn()}>
            Zoom in
            <MenuShortcut action="view.zoomIn" />
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => controller?.zoomOut()}>
            Zoom out
            <MenuShortcut action="view.zoomOut" />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => controller?.fitToScreen()}>
            Zoom to fit
            <MenuShortcut action="view.fit" />
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => controller?.zoomTo(0.5)}>
            50%
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => controller?.zoomTo(1)}>
            100%
            <MenuShortcut action="view.actualSize" />
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => controller?.zoomTo(2)}>200%</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <IconButton
        icon={ZoomIn}
        label="Zoom in"
        shortcut="view.zoomIn"
        disabled={!controller}
        onClick={() => controller?.zoomIn()}
      />
    </div>
  );
}
