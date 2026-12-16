"use client";

import { MonitorSmartphone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Logo } from "@/components/common/logo";
import { Button } from "@/components/ui/button";
import type { Project } from "@/features/projects/project-schema";

import { useAutosave } from "../hooks/use-autosave";
import { useEditorShortcuts } from "../hooks/use-editor-shortcuts";
import { useEditorStore } from "../store/editor-store";
import { CanvasStage } from "./canvas-stage";
import { ElementsPanel } from "./elements-panel";
import { LayersPanel } from "./layers-panel";
import { LeftRail } from "./left-rail";
import { PropertiesPanel } from "./properties-panel";
import { TopBar } from "./top-bar";

/** Below these widths panels start closed to give the canvas room (tablets). */
const LEFT_PANEL_MIN_WIDTH = 1180;
const RIGHT_PANEL_MIN_WIDTH = 1024;

export function Studio({ project }: { project: Project }) {
  // Reset synchronously on first render so panels never show a previous project.
  const reset = useEditorStore((s) => s.reset);
  useState(() => reset({ title: project.title, artboard: project.document.artboard }));

  const controller = useEditorStore((s) => s.controller);
  const leftPanel = useEditorStore((s) => s.leftPanel);
  const rightPanelOpen = useEditorStore((s) => s.rightPanelOpen);
  const saveNow = useAutosave(project);
  useEditorShortcuts(controller);

  useEffect(() => {
    const width = window.innerWidth;
    useEditorStore.setState({
      leftPanel: width < LEFT_PANEL_MIN_WIDTH ? null : "elements",
      rightPanelOpen: width >= RIGHT_PANEL_MIN_WIDTH,
    });
  }, []);

  return (
    <>
      <SmallScreenNotice />
      <div className="hidden h-dvh flex-col overflow-hidden bg-background md:flex">
        <TopBar />
        <div className="flex min-h-0 flex-1">
          <LeftRail />
          {leftPanel && (
            <aside
              id={`panel-${leftPanel}`}
              aria-label={leftPanel === "elements" ? "Elements" : "Layers"}
              className="w-64 shrink-0 animate-in border-r bg-card duration-200 fade-in slide-in-from-left-2"
            >
              {leftPanel === "elements" ? <ElementsPanel /> : <LayersPanel />}
            </aside>
          )}
          <main className="relative min-w-0 flex-1 bg-canvas-surround">
            <CanvasStage project={project} onBeforeDispose={saveNow} />
          </main>
          {rightPanelOpen && (
            <aside
              aria-label="Properties"
              className="w-72 shrink-0 animate-in border-l bg-card duration-200 fade-in slide-in-from-right-2"
            >
              <PropertiesPanel />
            </aside>
          )}
        </div>
      </div>
    </>
  );
}

function SmallScreenNotice() {
  return (
    <div className="flex min-h-dvh flex-col px-6 py-6 md:hidden">
      <Link href="/" aria-label="YUME home">
        <Logo />
      </Link>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-plum-soft text-plum">
          <MonitorSmartphone className="size-6" />
        </span>
        <h1 className="mt-4 font-heading text-2xl font-medium">
          The studio needs more room
        </h1>
        <p className="mt-2 max-w-xs text-sm text-muted-foreground">
          Open this design on a tablet, laptop or desktop to edit it. Your work is saved
          in this browser.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/">Back home</Link>
        </Button>
      </div>
    </div>
  );
}
