import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  GESTURE_WAIT_MS,
  type GestureStep,
  gestureStep,
  TouchGestures,
} from "@/features/editor/lib/tools/touch-gestures";

describe("gesture math", () => {
  it("zooms by how far the fingers spread, around their midpoint", () => {
    const step = gestureStep(
      [
        { x: 100, y: 100 },
        { x: 200, y: 100 },
      ],
      [
        { x: 50, y: 100 },
        { x: 250, y: 100 },
      ],
    );
    expect(step).toEqual({ scale: 2, center: { x: 150, y: 100 }, pan: { x: 0, y: 0 } });
  });

  it("pans by how far the midpoint moves", () => {
    const step = gestureStep(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      [
        { x: 30, y: 40 },
        { x: 130, y: 40 },
      ],
    );
    expect(step.scale).toBe(1);
    expect(step.pan).toEqual({ x: 30, y: 40 });
  });

  it("doesn't zoom when the fingers start on top of each other", () => {
    expect(
      gestureStep(
        [
          { x: 10, y: 10 },
          { x: 10, y: 10 },
        ],
        [
          { x: 0, y: 0 },
          { x: 50, y: 50 },
        ],
      ).scale,
    ).toBe(1);
  });
});

/** A stand-in canvas wrapper that receives synthetic touch events. */
class FakeElement extends EventTarget {
  getBoundingClientRect() {
    return { left: 0, top: 0 } as DOMRect;
  }
}

function touchEvent(type: string, points: Array<[number, number]>, stylus = false) {
  const event = new Event(type, { cancelable: true }) as unknown as TouchEvent;
  const touches = points.map(([clientX, clientY]) => ({
    clientX,
    clientY,
    touchType: stylus ? "stylus" : "direct",
  }));
  Object.defineProperty(event, "touches", { value: touches });
  return event;
}

describe("touch handling", () => {
  let element: FakeElement;
  let forward: ReturnType<typeof vi.fn<(event: TouchEvent) => void>>;
  let onGesture: ReturnType<typeof vi.fn<(step: GestureStep) => void>>;
  let gestures: TouchGestures;

  beforeEach(() => {
    vi.useFakeTimers();
    element = new FakeElement();
    forward = vi.fn<(event: TouchEvent) => void>();
    onGesture = vi.fn<(step: GestureStep) => void>();
    gestures = new TouchGestures(element as unknown as HTMLElement, {
      forward,
      onGesture,
    });
  });
  afterEach(() => {
    gestures.dispose();
    vi.useRealTimers();
  });

  it("hands a lone finger to the editor after a short wait", () => {
    const start = touchEvent("touchstart", [[10, 10]]);
    element.dispatchEvent(start);
    expect(forward).not.toHaveBeenCalled();
    vi.advanceTimersByTime(GESTURE_WAIT_MS);
    expect(forward).toHaveBeenCalledWith(start);
  });

  it("hands it over at once when the finger moves or lifts", () => {
    element.dispatchEvent(touchEvent("touchstart", [[10, 10]]));
    element.dispatchEvent(touchEvent("touchmove", [[12, 11]]));
    expect(forward).not.toHaveBeenCalled();
    element.dispatchEvent(touchEvent("touchmove", [[30, 10]]));
    expect(forward).toHaveBeenCalledTimes(1);

    element.dispatchEvent(touchEvent("touchend", []));
    element.dispatchEvent(touchEvent("touchstart", [[10, 10]]));
    element.dispatchEvent(touchEvent("touchend", []));
    expect(forward).toHaveBeenCalledTimes(2);
  });

  it("never delays a stylus", () => {
    const start = touchEvent("touchstart", [[10, 10]], true);
    element.dispatchEvent(start);
    expect(start.defaultPrevented).toBe(false);
    expect(forward).not.toHaveBeenCalled();
  });

  it("turns two fingers into a pinch the editor never sees", () => {
    element.dispatchEvent(touchEvent("touchstart", [[100, 100]]));
    element.dispatchEvent(
      touchEvent("touchstart", [
        [100, 100],
        [200, 100],
      ]),
    );
    element.dispatchEvent(
      touchEvent("touchmove", [
        [50, 100],
        [250, 100],
      ]),
    );
    expect(onGesture).toHaveBeenCalledWith(expect.objectContaining({ scale: 2 }));

    // One finger lifts; the one left behind must not start editing.
    element.dispatchEvent(touchEvent("touchend", [[50, 100]]));
    element.dispatchEvent(touchEvent("touchmove", [[80, 120]]));
    vi.advanceTimersByTime(GESTURE_WAIT_MS * 2);
    expect(forward).not.toHaveBeenCalled();

    element.dispatchEvent(touchEvent("touchend", []));
    element.dispatchEvent(touchEvent("touchstart", [[10, 10]]));
    vi.advanceTimersByTime(GESTURE_WAIT_MS);
    expect(forward).toHaveBeenCalledTimes(1);
  });
});
