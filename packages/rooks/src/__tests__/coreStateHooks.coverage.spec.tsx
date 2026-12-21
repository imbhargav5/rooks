import { act, renderHook } from "@testing-library/react";
import { vi, describe, it, expect, afterEach } from "vitest";
import { useArrayState } from "@/hooks/useArrayState";
import { useMultiSelectableList } from "@/hooks/useMultiSelectableList";
import { useNativeMapState } from "@/hooks/useNativeMapState";
import { useTimeTravelState } from "@/hooks/useTimeTravelState";
import { useUndoRedoState } from "@/hooks/useUndoRedoState";
import { useUndoState } from "@/hooks/useUndoState";

describe("Batch 4 state hooks coverage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("useArrayState", () => {
    it("falls back to an empty array when initial value is undefined", () => {
      const { result } = renderHook(() =>
        useArrayState<number>(undefined as unknown as number[])
      );
      expect(result.current[0]).toEqual([]);
    });
  });

  describe("useMultiSelectableList", () => {
    it("handles missing value in toggleSelection and NaN index in currentIndices", () => {
      const { result } = renderHook(() =>
        useMultiSelectableList(["a", "b"], [Number.NaN, 0])
      );

      // value not in list -> valueIndex === -1
      act(() => {
        result.current[1].toggleSelection({ value: "missing" })();
      });
      expect(result.current[0][0]).toEqual([Number.NaN, 0]);

      // NaN is found by includes() (SameValueZero) but not by indexOf() (strict ===)
      act(() => {
        result.current[1].toggleSelection({ index: Number.NaN })();
      });
      expect(result.current[0][0]).toEqual([Number.NaN, 0]);
    });
  });

  describe("useNativeMapState", () => {
    it("returns current map size via size()", () => {
      const { result } = renderHook(() =>
        useNativeMapState<string, number>(new Map([["a", 1]]))
      );
      expect(result.current[1].size()).toBe(1);
      act(() => {
        result.current[1].set("b", 2);
      });
      expect(result.current[1].size()).toBe(2);
    });
  });

  describe("useTimeTravelState", () => {
    it("handles direct values, overwriteLastEntry, reset, go bounds, string steps, and empty stacks", () => {
      const { result } = renderHook(() => useTimeTravelState(0));

      // Empty stack guards
      act(() => {
        result.current[2].back();
        result.current[2].forward();
        result.current[2].go(0);
      });
      expect(result.current[0]).toBe(0);

      // Direct value update and functional update
      act(() => {
        result.current[1](10);
      });
      act(() => {
        result.current[1]((prev) => prev + 5);
      });
      expect(result.current[0]).toBe(15);

      // Overwrite last entry
      act(() => {
        result.current[1](20, { overwriteLastEntry: true });
      });
      expect(result.current[0]).toBe(20);
      expect(result.current[2].backLength).toBe(2);

      // Go backward past beginning (clamps index < 0 to 0)
      act(() => {
        result.current[2].go(-100);
      });
      expect(result.current[0]).toBe(0);
      expect(result.current[2].forwardLength).toBe(2);

      // Go forward with non-number coerced step and past end (clamps index >= length - 1)
      act(() => {
        result.current[2].go("1" as unknown as number);
      });
      expect(result.current[0]).toBe(10);

      act(() => {
        result.current[2].go(100);
      });
      expect(result.current[0]).toBe(20);

      // Reset to original initial value and reset to a custom new initial value
      act(() => {
        result.current[2].reset();
      });
      expect(result.current[0]).toBe(0);

      act(() => {
        result.current[2].reset(99);
      });
      expect(result.current[0]).toBe(99);
    });
  });

  describe("useUndoRedoState", () => {
    it("exercises deprecated canUndo/canRedo functions alongside stack controls", () => {
      const { result } = renderHook(() => useUndoRedoState(1));

      expect(result.current[2].canUndo()).toBe(false);
      expect(result.current[2].canRedo()).toBe(false);

      act(() => {
        result.current[1](2);
      });
      expect(result.current[2].canUndo()).toBe(true);
      expect(result.current[2].canRedo()).toBe(false);

      act(() => {
        result.current[2].undo();
      });
      expect(result.current[2].canUndo()).toBe(false);
      expect(result.current[2].canRedo()).toBe(true);
    });
  });

  describe("useUndoState", () => {
    it("supports direct value push, updater push, maxSize trimming, and undo floor", () => {
      const { result } = renderHook(() => useUndoState(0, { maxSize: 2 }));

      // Undo at initial state is a no-op
      act(() => {
        result.current[2]();
      });
      expect(result.current[0]).toBe(0);

      // Direct value push
      act(() => {
        result.current[1](1);
      });
      expect(result.current[0]).toBe(1);

      // Functional updater push and exceeding maxSize
      act(() => {
        result.current[1]((prev) => prev + 1);
      });
      act(() => {
        result.current[1](3);
      });
      expect(result.current[0]).toBe(3);

      act(() => {
        result.current[2]();
      });
      expect(result.current[0]).toBe(2);
    });
  });
});
