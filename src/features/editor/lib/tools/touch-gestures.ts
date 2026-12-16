/**
 * Two-finger pan and pinch zoom on touchscreens (tablets).
 *
 * Fabric treats touch like a mouse and ignores extra fingers, so a pinch would
 * otherwise move objects or draw. The first finger is held back for a moment:
 * if a second finger lands within that window it is a gesture and Fabric never
 * sees it; otherwise (or as soon as the finger moves, lifts, or is a stylus)
 * the touch is handed to Fabric unchanged and editing works as before.
 */

export interface ViewportPoint {
  x: number;
  y: number;
}

export interface GestureStep {
  /** Zoom multiplier since the previous step (1 = unchanged). */
  scale: number;
  /** Where the zoom is centred, in viewport pixels (the fingers' midpoint). */
  center: ViewportPoint;
  /** How far the midpoint moved, in viewport pixels. */
  pan: ViewportPoint;
}

/** How long a lone finger waits for a second one before editing starts. */
export const GESTURE_WAIT_MS = 90;
/** A lone finger moving this far starts editing straight away. */
export const GESTURE_MOVE_TOLERANCE_PX = 6;

const midpoint = (a: ViewportPoint, b: ViewportPoint): ViewportPoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

const distance = (a: ViewportPoint, b: ViewportPoint) => Math.hypot(a.x - b.x, a.y - b.y);

/** The pan and zoom between two positions of the same two fingers. Pure. */
export function gestureStep(
  previous: [ViewportPoint, ViewportPoint],
  next: [ViewportPoint, ViewportPoint],
): GestureStep {
  const before = midpoint(...previous);
  const after = midpoint(...next);
  const spreadBefore = distance(...previous);
  const spreadAfter = distance(...next);
  return {
    // Fingers that start on top of each other can't define a zoom.
    scale: spreadBefore > 1 && spreadAfter > 1 ? spreadAfter / spreadBefore : 1,
    center: after,
    pan: { x: after.x - before.x, y: after.y - before.y },
  };
}

interface TouchGestureOptions {
  /** Hands a held touch start to Fabric. */
  forward: (event: TouchEvent) => void;
  onGesture: (step: GestureStep) => void;
  onGestureEnd?: () => void;
}

type State =
  | { kind: "idle" }
  | {
      kind: "waiting";
      event: TouchEvent;
      start: ViewportPoint;
      timer: ReturnType<typeof setTimeout>;
    }
  | { kind: "editing" }
  | { kind: "gesture"; points: [ViewportPoint, ViewportPoint] }
  /** After a gesture, until every finger is up (a leftover finger mustn't edit). */
  | { kind: "ending" };

export class TouchGestures {
  private state: State = { kind: "idle" };

  constructor(
    private readonly element: HTMLElement,
    private readonly options: TouchGestureOptions,
  ) {
    // Capture on the wrapper runs before Fabric's listeners on the canvas and
    // the document, so gesture events can be kept from it entirely.
    element.addEventListener("touchstart", this.onStart, {
      capture: true,
      passive: false,
    });
    element.addEventListener("touchmove", this.onMove, { capture: true, passive: false });
    element.addEventListener("touchend", this.onEnd, { capture: true, passive: false });
    element.addEventListener("touchcancel", this.onEnd, {
      capture: true,
      passive: false,
    });
  }

  dispose(): void {
    this.clearTimer();
    this.element.removeEventListener("touchstart", this.onStart, { capture: true });
    this.element.removeEventListener("touchmove", this.onMove, { capture: true });
    this.element.removeEventListener("touchend", this.onEnd, { capture: true });
    this.element.removeEventListener("touchcancel", this.onEnd, { capture: true });
  }

  private point(touch: Touch): ViewportPoint {
    const rect = this.element.getBoundingClientRect();
    return { x: touch.clientX - rect.left, y: touch.clientY - rect.top };
  }

  private twoPoints(event: TouchEvent): [ViewportPoint, ViewportPoint] {
    return [this.point(event.touches[0]), this.point(event.touches[1])];
  }

  private clearTimer(): void {
    if (this.state.kind === "waiting") clearTimeout(this.state.timer);
  }

  /** Lets Fabric handle the held touch, as if it had just started. */
  private release(): void {
    if (this.state.kind !== "waiting") return;
    const { event } = this.state;
    this.clearTimer();
    this.state = { kind: "editing" };
    this.options.forward(event);
  }

  private stop(event: TouchEvent): void {
    event.preventDefault();
    event.stopPropagation();
  }

  private onStart = (event: TouchEvent) => {
    const { state } = this;
    if (state.kind === "editing") return; // Fabric owns this touch.
    if (state.kind === "gesture" || state.kind === "ending") {
      this.stop(event);
      return;
    }
    if (event.touches.length >= 2) {
      this.clearTimer();
      this.state = { kind: "gesture", points: this.twoPoints(event) };
      this.stop(event);
      return;
    }
    const touch = event.touches[0];
    // A stylus never pinches: give it to Fabric without delay.
    if ((touch as Touch & { touchType?: string }).touchType === "stylus") {
      this.state = { kind: "editing" };
      return;
    }
    this.stop(event);
    this.state = {
      kind: "waiting",
      event,
      start: this.point(touch),
      timer: setTimeout(() => this.release(), GESTURE_WAIT_MS),
    };
  };

  private onMove = (event: TouchEvent) => {
    const { state } = this;
    if (state.kind === "waiting") {
      const moved = distance(state.start, this.point(event.touches[0]));
      if (moved < GESTURE_MOVE_TOLERANCE_PX) {
        this.stop(event);
        return;
      }
      // Fabric now listens on the document, so this move reaches it too.
      this.release();
      return;
    }
    if (state.kind === "gesture") {
      this.stop(event);
      if (event.touches.length < 2) return;
      const points = this.twoPoints(event);
      this.options.onGesture(gestureStep(state.points, points));
      this.state = { kind: "gesture", points };
      return;
    }
    if (state.kind === "ending") this.stop(event);
  };

  private onEnd = (event: TouchEvent) => {
    const { state } = this;
    if (state.kind === "waiting") {
      // A quick tap: Fabric gets the start now and this end straight after.
      this.release();
    } else if (state.kind === "gesture" || state.kind === "ending") {
      this.stop(event);
      if (state.kind === "gesture") this.options.onGestureEnd?.();
      this.state = event.touches.length === 0 ? { kind: "idle" } : { kind: "ending" };
      return;
    }
    if (event.touches.length === 0) this.state = { kind: "idle" };
  };
}
