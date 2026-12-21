import { act, renderHook } from "@testing-library/react";
import { vi, describe, it, expect, afterEach } from "vitest";
import { useAsyncDisposable } from "@/hooks/useAsyncDisposable";
import { useDisposable } from "@/hooks/useDisposable";
import { useDebounceFn } from "@/hooks/useDebounceFn";
import { useDebouncedAsyncEffect } from "@/hooks/useDebouncedAsyncEffect";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useDeepCompareEffect } from "@/hooks/useDeepCompareEffect";
import { useDidMount } from "@/hooks/useDidMount";
import { useDidUpdate } from "@/hooks/useDidUpdate";
import { useForkRef } from "@/hooks/useForkRef";
import { useFreshTick } from "@/hooks/useFreshTick";

describe("Batch 2 hooks coverage", () => {
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("useAsyncDisposable", () => {
    it("swallows rejection from Symbol.asyncDispose on unmount and on post-unmount resolution", async () => {
      const rejectingResource = {
        [Symbol.asyncDispose]: vi.fn(async () => {
          throw new Error("dispose failed");
        }),
      };

      const first = renderHook(() =>
        useAsyncDisposable(async () => rejectingResource)
      );
      await act(async () => {
        await Promise.resolve();
      });
      expect(first.result.current).toBe(rejectingResource);
      first.unmount();
      await act(async () => {
        await Promise.resolve();
      });
      expect(rejectingResource[Symbol.asyncDispose]).toHaveBeenCalledTimes(1);

      let resolveDeferred!: (v: typeof rejectingResource) => void;
      const lateResource = {
        [Symbol.asyncDispose]: vi.fn(async () => {
          throw new Error("late dispose failed");
        }),
      };
      const second = renderHook(() =>
        useAsyncDisposable(
          () =>
            new Promise<typeof rejectingResource>((resolve) => {
              resolveDeferred = resolve;
            })
        )
      );
      second.unmount();
      await act(async () => {
        resolveDeferred(lateResource);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(lateResource[Symbol.asyncDispose]).toHaveBeenCalledTimes(1);
    });
  });

  describe("useDisposable", () => {
    it("skips disposeSync on unmount when resourceRef.current is null", () => {
      const { result, unmount } = renderHook(() =>
        useDisposable(() => null as unknown as { [Symbol.dispose](): void })
      );
      expect(result.current).toBeNull();
      expect(() => unmount()).not.toThrow();
    });
  });

  describe("useDebounceFn", () => {
    it("catches and warns on errors in leading overrideTimeout branches (with and without active timeout)", () => {
      vi.useFakeTimers();
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const err1 = new Error("override active");
      const err2 = new Error("override inactive");

      let shouldThrow = false;
      const fn1 = vi.fn(() => {
        if (shouldThrow) throw err1;
      });
      const first = renderHook(() =>
        useDebounceFn(fn1, 100, { leading: true, trailing: true, maxWait: 200 })
      );
      act(() => first.result.current[0]());
      expect(first.result.current[1]).toBe(true);
      shouldThrow = true;
      vi.setSystemTime(Date.now() + 300);
      act(() => first.result.current[0]());
      expect(warnSpy).toHaveBeenCalledWith(err1);

      let shouldThrow2 = false;
      const fn2 = vi.fn(() => {
        if (shouldThrow2) throw err2;
      });
      const second = renderHook(() =>
        useDebounceFn(fn2, 100, {
          leading: true,
          trailing: false,
          maxWait: 200,
        })
      );
      act(() => second.result.current[0]());
      // trailing: false means timeout stays enabled unless trailing resets it; test with trailing: true after cycle finishes
      second.unmount();

      let shouldThrow3 = false;
      const fn3 = vi.fn(() => {
        if (shouldThrow3) throw err2;
      });
      const third = renderHook(() =>
        useDebounceFn(fn3, 100, {
          leading: true,
          trailing: true,
          maxWait: 200,
        })
      );
      act(() => third.result.current[0]());
      act(() => {
        vi.advanceTimersByTime(250);
      });
      expect(third.result.current[1]).toBe(false);
      shouldThrow3 = true;
      vi.setSystemTime(Date.now() + 500);
      act(() => third.result.current[0]());
      expect(warnSpy).toHaveBeenCalledWith(err2);

      // Cover maxWait timeout firing when trailing is omitted (undefined) and maxWait === delay
      const fn4 = vi.fn();
      const fourth = renderHook(() =>
        useDebounceFn(fn4, 100, { leading: true, maxWait: 100 })
      );
      act(() => fourth.result.current[0]());
      expect(fn4).toHaveBeenCalledTimes(1);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(fn4).toHaveBeenCalledTimes(1);
    });
  });

  describe("useDebouncedAsyncEffect", () => {
    it("swallows rejection when effect is invalidated before rejecting", async () => {
      vi.useFakeTimers();
      let rejectDeferred!: (err: Error) => void;
      const effect = vi.fn(
        () =>
          new Promise<string>((_resolve, reject) => {
            rejectDeferred = reject;
          })
      );

      const { unmount } = renderHook(() =>
        useDebouncedAsyncEffect(effect, [], 50)
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(50);
      });
      expect(effect).toHaveBeenCalledTimes(1);

      unmount();
      await act(async () => {
        rejectDeferred(new Error("stale rejection"));
        await Promise.resolve();
      });
    });

    it("rethrows rejection when effect is still active", async () => {
      vi.useFakeTimers();
      const caught: unknown[] = [];
      const existingListeners = process.listeners("unhandledRejection");
      process.removeAllListeners("unhandledRejection");
      const handler = (reason: unknown) => {
        caught.push(reason);
      };
      process.on("unhandledRejection", handler);

      try {
        const expectedError = new Error("active rejection");
        const effect = vi.fn(async () => {
          throw expectedError;
        });

        const { unmount } = renderHook(() =>
          useDebouncedAsyncEffect(effect, [], 50)
        );

        await act(async () => {
          await vi.advanceTimersByTimeAsync(50);
          await Promise.resolve();
          await Promise.resolve();
        });

        expect(caught).toContain(expectedError);
        unmount();
      } finally {
        process.off("unhandledRejection", handler);
        for (const listener of existingListeners) {
          process.on(
            "unhandledRejection",
            listener as NodeJS.UnhandledRejectionListener
          );
        }
      }
    });
  });

  describe("useDebouncedValue", () => {
    it("debounces updates when value changes", () => {
      vi.useFakeTimers();
      const { result, rerender } = renderHook(
        ({ val }: { val: string }) => useDebouncedValue(val, 100),
        { initialProps: { val: "initial" } }
      );
      expect(result.current[0]).toBe("initial");

      rerender({ val: "updated" });
      expect(result.current[0]).toBe("initial");

      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(result.current[0]).toBe("updated");
    });
  });

  describe("useDeepCompareEffect", () => {
    it("throws when dependencies is not an array", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(() =>
        renderHook(() =>
          useDeepCompareEffect(() => {}, null as unknown as unknown[])
        )
      ).toThrow(
        "useDeepCompareEffect should be used with an array of dependencies"
      );
    });
  });

  describe("useDidMount", () => {
    it("does not throw when callback is not a function", () => {
      expect(() =>
        renderHook(() => useDidMount(undefined as unknown as () => void))
      ).not.toThrow();
    });
  });

  describe("useDidUpdate", () => {
    it("wraps a non-array condition into a single-element dependency list", () => {
      const cb = vi.fn();
      const { rerender } = renderHook(
        ({ cond }: { cond: number }) =>
          useDidUpdate(cb, cond as unknown as unknown[]),
        { initialProps: { cond: 1 } }
      );
      expect(cb).not.toHaveBeenCalled();

      rerender({ cond: 2 });
      expect(cb).toHaveBeenCalledTimes(1);
    });
  });

  describe("useForkRef", () => {
    it("returns null when both refs are null and sets object, callback, and nullish refs", () => {
      const { result: nullResult } = renderHook(() => useForkRef(null, null));
      expect(nullResult.current).toBeNull();

      const objRef = { current: null as string | null };
      const fnRef = vi.fn();
      const { result: combinedResult } = renderHook(() =>
        useForkRef<string | null>(objRef, fnRef)
      );
      combinedResult.current?.("node");
      expect(objRef.current).toBe("node");
      expect(fnRef).toHaveBeenCalledWith("node");

      const { result: halfNullResult } = renderHook(() =>
        useForkRef<string | null>(undefined, null)
      );
      expect(() => halfNullResult.current?.("node")).not.toThrow();
    });
  });

  describe("useFreshTick", () => {
    it("is a safe no-op when callback is not a function", () => {
      const { result } = renderHook(() =>
        useFreshTick(undefined as unknown as () => void)
      );
      expect(() => result.current()).not.toThrow();
    });
  });
});
