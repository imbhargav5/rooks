import { fireEvent } from "@testing-library/react";
import { act, renderHook } from "@testing-library/react";
import { useWindowScrollPosition } from "@/hooks/useWindowScrollPosition";

describe("useWindowScrollPosition", () => {
  it("should be defined", () => {
    expect.hasAssertions();
    expect(useWindowScrollPosition).toBeDefined();
  });

  describe("basic", () => {
    it("should call callback after resize", () => {
      expect.hasAssertions();
      const { result } = renderHook(() => useWindowScrollPosition());
      expect(result.current.scrollX).toBe(0);
      expect(result.current.scrollY).toBe(0);
      act(() => {
        fireEvent.scroll(window, {
          target: { pageYOffset: 100, scrollY: 100 },
        });
      });
      expect(result.current.scrollX).toBe(0);
      expect(result.current.scrollY).toBe(100);
      act(() => {
        fireEvent.scroll(window, {
          target: { pageXOffset: 300, scrollX: 300 },
        });
      });
      expect(result.current.scrollX).toBe(300);
      expect(result.current.scrollY).toBe(100);
    });

    it("preserves zero scroll coordinates instead of using legacy offsets", () => {
      expect.hasAssertions();
      const { result } = renderHook(() => useWindowScrollPosition());

      act(() => {
        fireEvent.scroll(window, {
          target: {
            pageXOffset: 300,
            pageYOffset: 100,
            scrollX: 0,
            scrollY: 0,
          },
        });
      });

      expect(result.current).toEqual({ scrollX: 0, scrollY: 0 });
    });

    it("recalculates scroll position on window resize", () => {
      expect.hasAssertions();
      const { result } = renderHook(() => useWindowScrollPosition());

      act(() => {
        Object.defineProperty(window, "scrollX", {
          value: 45,
          configurable: true,
          writable: true,
        });
        Object.defineProperty(window, "scrollY", {
          value: 90,
          configurable: true,
          writable: true,
        });
        fireEvent(window, new Event("resize"));
      });

      expect(result.current).toEqual({ scrollX: 45, scrollY: 90 });

      Object.defineProperty(window, "scrollX", {
        value: 0,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(window, "scrollY", {
        value: 0,
        configurable: true,
        writable: true,
      });
    });

    it("falls back to pageXOffset and pageYOffset when scrollX/scrollY are undefined", () => {
      expect.hasAssertions();
      const origScrollX = Object.getOwnPropertyDescriptor(window, "scrollX");
      const origScrollY = Object.getOwnPropertyDescriptor(window, "scrollY");
      const origPageX = Object.getOwnPropertyDescriptor(window, "pageXOffset");
      const origPageY = Object.getOwnPropertyDescriptor(window, "pageYOffset");

      try {
        Object.defineProperty(window, "scrollX", {
          value: undefined,
          configurable: true,
        });
        Object.defineProperty(window, "scrollY", {
          value: undefined,
          configurable: true,
        });
        Object.defineProperty(window, "pageXOffset", {
          value: 123,
          configurable: true,
        });
        Object.defineProperty(window, "pageYOffset", {
          value: 456,
          configurable: true,
        });

        const { result } = renderHook(() => useWindowScrollPosition());
        expect(result.current).toEqual({ scrollX: 123, scrollY: 456 });
      } finally {
        if (origScrollX) Object.defineProperty(window, "scrollX", origScrollX);
        if (origScrollY) Object.defineProperty(window, "scrollY", origScrollY);
        if (origPageX) Object.defineProperty(window, "pageXOffset", origPageX);
        if (origPageY) Object.defineProperty(window, "pageYOffset", origPageY);
      }
    });
  });
});
