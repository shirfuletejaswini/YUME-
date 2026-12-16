import { create } from "zustand";

import { DEFAULT_BRUSH, DEFAULT_ERASER, DEFAULT_PEN } from "../lib/tools/brush-settings";
import { pushRecentColor } from "@/features/palettes/palette";
import type { Workspace } from "@/features/projects/workspace";
import {
  loadRecentColors,
  saveRecentColors,
} from "@/features/palettes/recent-colors-storage";

import { DEFAULT_ARTBOARD } from "../lib/document";
import type { EditorController, EditorState } from "../lib/editor-controller";
import type { Size } from "../lib/fabric/viewport";

export type SaveStatus = "saved" | "unsaved" | "saving" | "error";
export type LeftPanel =
  "templates" | "parts" | "fabrics" | "elements" | "uploads" | "layers";

interface EditorStore extends EditorState {
  controller: EditorController | null;
  /** The open design's id. */
  projectId: string | null;
  /** Where the open design and its uploads are saved. */
  workspace: Workspace | null;
  /** Increments on every committed document change; drives autosave. */
  revision: number;
  title: string;
  artboard: Size;
  saveStatus: SaveStatus;
  leftPanel: LeftPanel | null;
  rightPanelOpen: boolean;
  /** The design's own palette (saved with the design). */
  palette: string[];
  /** Recently used colors (saved per browser). */
  recentColors: string[];
  /** Set while the eyedropper is waiting for a click on the canvas. */
  colorPick: { onPick: (color: string) => void } | null;
  /** Bumped after uploads so the uploads panel refreshes its list. */
  uploadsVersion: number;
  /** A short message shown over the canvas (e.g. upload problems). */
  notice: { id: number; message: string; tone: "info" | "error" } | null;

  attachController: (controller: EditorController | null) => void;
  syncFromController: (state: EditorState) => void;
  markDocumentChanged: () => void;
  setTitle: (title: string) => void;
  setSaveStatus: (status: SaveStatus) => void;
  toggleLeftPanel: (panel: LeftPanel) => void;
  setRightPanelOpen: (open: boolean) => void;
  setPalette: (palette: string[]) => void;
  rememberColor: (color: string) => void;
  startColorPick: (onPick: (color: string) => void) => void;
  endColorPick: (color: string | null) => void;
  showNotice: (message: string, tone?: "info" | "error") => void;
  dismissNotice: () => void;
  markUploadsChanged: () => void;
  reset: (project: {
    id: string;
    title: string;
    artboard: Size;
    palette: string[];
    workspace: Workspace;
  }) => void;
}

const initialEditorState: EditorState = {
  tool: "select",
  brush: DEFAULT_BRUSH,
  pen: DEFAULT_PEN,
  eraser: DEFAULT_ERASER,
  penDrawing: false,
  zoom: 1,
  activeViewId: "front",
  layers: [],
  selection: null,
  canUndo: false,
  canRedo: false,
  hasClipboard: false,
};

/**
 * UI state for the studio (docs/PLAN.md §2, decision 5). Canvas objects live in
 * Fabric; this store holds a read-only projection of them plus editor chrome.
 */
export const useEditorStore = create<EditorStore>()((set, get) => ({
  ...initialEditorState,
  controller: null,
  projectId: null,
  workspace: null,
  revision: 0,
  title: "",
  artboard: { ...DEFAULT_ARTBOARD },
  saveStatus: "saved",
  leftPanel: "templates",
  rightPanelOpen: true,
  palette: [],
  recentColors: [],
  colorPick: null,
  notice: null,
  uploadsVersion: 0,

  attachController: (controller) => set({ controller }),
  syncFromController: (state) => set(state),
  markDocumentChanged: () =>
    set((s) => ({ revision: s.revision + 1, saveStatus: "unsaved" })),
  setTitle: (title) =>
    set((s) => ({ title, revision: s.revision + 1, saveStatus: "unsaved" })),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  toggleLeftPanel: (panel) =>
    set((s) => ({ leftPanel: s.leftPanel === panel ? null : panel })),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  setPalette: (palette) =>
    set((s) => ({ palette, revision: s.revision + 1, saveStatus: "unsaved" })),
  rememberColor: (color) =>
    set((s) => {
      const recentColors = pushRecentColor(s.recentColors, color);
      saveRecentColors(recentColors);
      return { recentColors };
    }),
  startColorPick: (onPick) => set({ colorPick: { onPick } }),
  endColorPick: (color) => {
    const pick = get().colorPick;
    set({ colorPick: null });
    if (pick && color) {
      pick.onPick(color);
      get().rememberColor(color);
    }
  },
  showNotice: (message, tone = "info") =>
    set((s) => ({ notice: { id: (s.notice?.id ?? 0) + 1, message, tone } })),
  dismissNotice: () => set({ notice: null }),
  markUploadsChanged: () => set((s) => ({ uploadsVersion: s.uploadsVersion + 1 })),
  reset: ({ id, title, artboard, palette, workspace }) =>
    set({
      ...initialEditorState,
      controller: null,
      projectId: id,
      workspace,
      revision: 0,
      title,
      artboard,
      palette,
      recentColors: loadRecentColors(),
      colorPick: null,
      notice: null,
      saveStatus: "saved",
    }),
}));
