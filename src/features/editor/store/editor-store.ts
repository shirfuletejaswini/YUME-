import { create } from "zustand";

import { DEFAULT_ARTBOARD } from "../lib/document";
import type { EditorController, EditorState } from "../lib/editor-controller";
import type { Size } from "../lib/fabric/viewport";

export type SaveStatus = "saved" | "unsaved" | "saving" | "error";
export type LeftPanel = "templates" | "parts" | "fabrics" | "elements" | "layers";

interface EditorStore extends EditorState {
  controller: EditorController | null;
  /** Increments on every committed document change; drives autosave. */
  revision: number;
  title: string;
  artboard: Size;
  saveStatus: SaveStatus;
  leftPanel: LeftPanel | null;
  rightPanelOpen: boolean;

  attachController: (controller: EditorController | null) => void;
  syncFromController: (state: EditorState) => void;
  markDocumentChanged: () => void;
  setTitle: (title: string) => void;
  setSaveStatus: (status: SaveStatus) => void;
  toggleLeftPanel: (panel: LeftPanel) => void;
  setRightPanelOpen: (open: boolean) => void;
  reset: (project: { title: string; artboard: Size }) => void;
}

const initialEditorState: EditorState = {
  tool: "select",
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
export const useEditorStore = create<EditorStore>()((set) => ({
  ...initialEditorState,
  controller: null,
  revision: 0,
  title: "",
  artboard: { ...DEFAULT_ARTBOARD },
  saveStatus: "saved",
  leftPanel: "templates",
  rightPanelOpen: true,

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
  reset: ({ title, artboard }) =>
    set({
      ...initialEditorState,
      controller: null,
      revision: 0,
      title,
      artboard,
      saveStatus: "saved",
    }),
}));
