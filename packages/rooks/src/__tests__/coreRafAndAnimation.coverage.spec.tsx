import { act, renderHook } from "@testing-library/react";
import { vi, describe, it, expect, afterEach, beforeEach } from "vitest";
import { useLifecycleLogger } from "@/hooks/useLifecycleLogger";
import { useWhyDidYouUpdate } from "@/hooks/useWhyDidYouUpdate";
import { useRafState } from "@/hooks/useRafState";
import { useEasing, Easing as UseEasingPresets } from "@/hooks/useEasing";
import { useSpring } from "@/hooks/useSpring";
import { useTween, Easing as UseTweenPresets } from "@/hooks/useTween";

const rafControl = vi.hoisted(() => ({
  returnZero: false,
  nextId: 1,
  pending: new Map<number, ReturnType<typeof setTimeout>>(),
}));

vi.mock("raf", () => {
  const raf = (cb: FrameRequestCallback) => {
    if (rafControl.returnZero) {
      return 0;
    }
    const id = rafControl.nextId++;
    const timeoutId = setTimeout(() => {
      rafControl.pending.delete(id);
      cb(performance.now());
    }, 16);
    rafControl.pending.set(id, timeoutId);
    return id;
  };
  raf.cancel = (id: number) => {
    const timeoutId = rafControl.pending.get(id);
    if (timeoutId) {
      clearTimeout(timeoutId);
      rafControl.pending.delete(id);
    }
  };
  return { default: raf };
});

describe("Batch 3 hooks coverage", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    rafControl.returnZero = false;
    rafControl.pending.clear();
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    rafControl.returnZero = false;
    rafControl.pending.clear();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe("useLifecycleLogger", () => {
    it("logs mount, update, and unmount with default component name", () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const { rerender, unmount } = renderHook(() => useLifecycleLogger());
      expect(logSpy).toHaveBeenCalledWith("Component mounted");
      rerender();
      expect(logSpy).toHaveBeenCalledWith("Component updated");
      unmount();
      expect(logSpy).toHaveBeenCalledWith("Component unmounted");
    });
  });

  describe("useWhyDidYouUpdate", () => {
    it("does not log when props object changes reference without changing any values or when previousProps is falsy", () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const { rerender } = renderHook(
        ({ props }: { props: Record<string, unknown> }) =>
          useWhyDidYouUpdate("Comp", props),
        { initialProps: { props: { a: 1 } } }
      );

      // Same values, new object reference -> Object.is is true and changedProps is empty
      rerender({ props: { a: 1 } });
      expect(logSpy).not.toHaveBeenCalled();

      // Start with falsy initialProps so previousProps.current is null on the first update
      const falsyPrev = renderHook(
        ({ props }: { props: Record<string, unknown> }) =>
          useWhyDidYouUpdate("Comp", props),
        { initialProps: { props: null as unknown as Record<string, unknown> } }
      );
      falsyPrev.rerender({ props: { a: 2 } });
      expect(logSpy).not.toHaveBeenCalled();
    });
  });

  describe("useRaf", () => {
    it("handles falsy animationFrame id on cleanup without canceling", async () => {
      const { useRaf } = await import("@/hooks/useRaf");
      rafControl.returnZero = true;
      const cb = vi.fn();
      const { unmount } = renderHook(() => useRaf(cb, true));
      expect(() => unmount()).not.toThrow();
    });
  });

  describe("useRafState", () => {
    it("handles duplicate invocation of the same rAF callback when pendingRef is already null", () => {
      let capturedCallback: FrameRequestCallback | null = null;
      vi.stubGlobal(
        "requestAnimationFrame",
        vi.fn((cb: FrameRequestCallback) => {
          capturedCallback = cb;
          return 1;
        })
      );
      vi.stubGlobal("cancelAnimationFrame", vi.fn());

      const { result } = renderHook(() => useRafState(0));
      act(() => {
        result.current[1](42);
      });
      expect(capturedCallback).not.toBeNull();
      act(() => {
        capturedCallback?.(0);
        // Second invocation hits pendingRef.current === null
        capturedCallback?.(16);
      });
      expect(result.current[0]).toBe(42);
    });
  });

  describe("useAnimation", () => {
    it("warns once in development mode and supports looping animations", async () => {
      vi.useFakeTimers();
      vi.spyOn(performance, "now").mockImplementation(() => Date.now());
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      process.env.NODE_ENV = "development";
      vi.resetModules();
      const { useAnimation } = await import("@/hooks/useAnimation");

      const linear = (t: number) => t;
      const first = renderHook(() =>
        useAnimation({ duration: 100, easing: linear, loop: true, delay: 20 })
      );
      const second = renderHook(() =>
        useAnimation({ duration: 100, easing: linear })
      );

      // Deprecation warning fires only once
      expect(warnSpy).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(16);
      });
      act(() => {
        vi.advanceTimersByTime(160);
      });
      // Advance further to exercise looped iteration
      act(() => {
        vi.advanceTimersByTime(120);
      });

      expect(first.result.current).toBeGreaterThanOrEqual(0);
      expect(second.result.current).toBe(1);

      first.unmount();
      second.unmount();
    });
  });

  describe("useEasing", () => {
    it("ignores redundant start() while running and stop() while idle, and exercises all easing branches", () => {
      vi.useFakeTimers();
      vi.spyOn(performance, "now").mockImplementation(() => Date.now());

      const running = renderHook(() => useEasing(100, { autoStart: true }));
      act(() => {
        running.result.current[1].start();
      });
      expect(running.result.current[1].state).toBe("running");

      const idle = renderHook(() => useEasing(100, { autoStart: false }));
      act(() => {
        idle.result.current[1].stop();
      });
      expect(idle.result.current[1].state).toBe("idle");

      // Exercise both halves of piecewise easing presets
      expect(UseEasingPresets.easeInOutQuad(0.25)).toBeCloseTo(0.125);
      expect(UseEasingPresets.easeInOutQuad(0.75)).toBeCloseTo(0.875);
      expect(UseEasingPresets.easeInOutCubic(0.25)).toBeCloseTo(0.0625);
      expect(UseEasingPresets.easeInOutCubic(0.75)).toBeCloseTo(0.9375);

      running.unmount();
      idle.unmount();
    });
  });

  describe("useSpring", () => {
    it("snaps to targetValue when within precision and moving slowly", () => {
      vi.useFakeTimers();
      const { result, rerender } = renderHook(
        ({ target }: { target: number }) =>
          useSpring(target, { precision: 0.5 }),
        { initialProps: { target: 0 } }
      );

      // Move target by a small distance (< precision) so the very first tick snaps directly to target
      rerender({ target: 0.1 });
      act(() => {
        vi.advanceTimersByTime(32);
      });
      expect(result.current).toBe(0.1);
    });
  });

  describe("useTween", () => {
    it("runs with default arguments and exercises all Easing presets", () => {
      vi.useFakeTimers();
      vi.spyOn(performance, "now").mockImplementation(() => Date.now());

      expect(UseTweenPresets.linear(0.5)).toBe(0.5);
      expect(UseTweenPresets.easeInQuad(0.5)).toBe(0.25);
      expect(UseTweenPresets.easeOutQuad(0.5)).toBe(0.75);
      expect(UseTweenPresets.easeInOutQuad(0.25)).toBeCloseTo(0.125);
      expect(UseTweenPresets.easeInOutQuad(0.75)).toBeCloseTo(0.875);
      expect(UseTweenPresets.easeInCubic(0.5)).toBe(0.125);
      expect(UseTweenPresets.easeOutCubic(0.5)).toBe(0.875);
      expect(UseTweenPresets.easeInOutCubic(0.25)).toBeCloseTo(0.0625);
      expect(UseTweenPresets.easeInOutCubic(0.75)).toBeCloseTo(0.9375);

      const { result, unmount } = renderHook(() => useTween());
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(result.current).toBeGreaterThan(0);
      expect(result.current).toBeLessThan(1);

      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(result.current).toBe(1);
      unmount();
    });
  });
});
