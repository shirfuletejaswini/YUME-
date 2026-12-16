/**
 * Snapshot-based undo/redo stack (docs/PLAN.md §2, decision 4).
 *
 * Stores serialized snapshots (strings) so equality checks are cheap and
 * snapshots are immutable. Consecutive identical snapshots are ignored, so
 * callers can safely commit after any action.
 */
export class SnapshotHistory {
  private past: string[] = [];
  private future: string[] = [];
  private current: string | null = null;

  constructor(private readonly limit = 100) {
    if (limit < 1) throw new RangeError("History limit must be at least 1");
  }

  /** Clears history and sets the baseline state (e.g. after loading). */
  reset(snapshot: string): void {
    this.past = [];
    this.future = [];
    this.current = snapshot;
  }

  /** Records a new state. Returns false when it equals the current state. */
  commit(snapshot: string): boolean {
    if (snapshot === this.current) return false;
    if (this.current !== null) {
      this.past.push(this.current);
      if (this.past.length > this.limit) this.past.shift();
    }
    this.current = snapshot;
    this.future = [];
    return true;
  }

  /**
   * Updates the current state without adding an undo step, for changes that
   * should be remembered but not undone on their own (e.g. switching views).
   */
  replaceCurrent(snapshot: string): void {
    this.current = snapshot;
  }

  undo(): string | null {
    const previous = this.past.pop();
    if (previous === undefined || this.current === null) return null;
    this.future.push(this.current);
    this.current = previous;
    return previous;
  }

  redo(): string | null {
    const next = this.future.pop();
    if (next === undefined || this.current === null) return null;
    this.past.push(this.current);
    this.current = next;
    return next;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }
}
