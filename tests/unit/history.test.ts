import { describe, expect, it } from "vitest";

import { SnapshotHistory } from "@/features/editor/lib/history";

describe("SnapshotHistory", () => {
  it("starts with nothing to undo or redo", () => {
    const history = new SnapshotHistory();
    history.reset("a");
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
    expect(history.undo()).toBeNull();
    expect(history.redo()).toBeNull();
  });

  it("undoes and redoes in order", () => {
    const history = new SnapshotHistory();
    history.reset("a");
    history.commit("b");
    history.commit("c");
    expect(history.undo()).toBe("b");
    expect(history.undo()).toBe("a");
    expect(history.undo()).toBeNull();
    expect(history.redo()).toBe("b");
    expect(history.redo()).toBe("c");
    expect(history.redo()).toBeNull();
  });

  it("ignores commits identical to the current state", () => {
    const history = new SnapshotHistory();
    history.reset("a");
    expect(history.commit("a")).toBe(false);
    expect(history.canUndo).toBe(false);
  });

  it("clears the redo stack when a new change is committed", () => {
    const history = new SnapshotHistory();
    history.reset("a");
    history.commit("b");
    history.undo();
    history.commit("c");
    expect(history.canRedo).toBe(false);
    expect(history.undo()).toBe("a");
  });

  it("drops the oldest steps beyond the limit", () => {
    const history = new SnapshotHistory(2);
    history.reset("a");
    history.commit("b");
    history.commit("c");
    history.commit("d");
    expect(history.undo()).toBe("c");
    expect(history.undo()).toBe("b");
    expect(history.undo()).toBeNull();
  });

  it("rejects a limit below 1", () => {
    expect(() => new SnapshotHistory(0)).toThrow(RangeError);
  });

  it("replaces the current state without adding an undo step", () => {
    const history = new SnapshotHistory();
    history.reset("a");
    history.commit("b");
    history.replaceCurrent("b2");
    expect(history.undo()).toBe("a");
    expect(history.redo()).toBe("b2");
  });
});
