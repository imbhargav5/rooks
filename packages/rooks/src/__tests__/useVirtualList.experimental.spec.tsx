import { act, renderHook, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { useVirtualList } from "@/hooks/useVirtualList";

describe("useVirtualList", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes visible items and supports scrolling helpers", async () => {
    expect.hasAssertions();

    global.ResizeObserver = vi.fn().mockImplementation(function () {
      return {
        observe: vi.fn(),
        disconnect: vi.fn(),
      };
    }) as unknown as typeof ResizeObserver;

    const { result } = renderHook(() =>
      useVirtualList({
        items: Array.from({ length: 20 }, (_, index) => `Item ${index}`),
        itemSize: 20,
      })
    );

    const element = document.createElement("div");
    Object.defineProperty(element, "clientHeight", {
      configurable: true,
      value: 40,
    });
    Object.defineProperty(element, "scrollHeight", {
      configurable: true,
      value: 400,
    });

    act(() => {
      result.current.containerRef(element);
    });

    await waitFor(() => {
      expect(result.current.totalSize).toBe(400);
      expect(result.current.items.length).toBeGreaterThan(0);
    });

    act(() => {
      result.current.scrollToIndex(3);
    });

    expect(element.scrollTop).toBe(60);
  });

  it("handles empty lists, non-finite inputs, and scroll calls before attaching a container", () => {
    expect.hasAssertions();
    const { result } = renderHook(() =>
      useVirtualList({
        items: [],
        itemSize: 25,
        overscan: Number.NaN,
        initialIndex: Number.POSITIVE_INFINITY,
      })
    );

    expect(result.current.items).toEqual([]);
    expect(result.current.totalSize).toBe(0);
    expect(result.current.startIndex).toBe(0);

    // Calling scroll helpers before containerRef is attached should safely no-op
    act(() => {
      result.current.scrollToOffset(Number.NaN);
      result.current.scrollToIndex(Number.NaN);
    });

    const element = document.createElement("div");
    act(() => {
      result.current.containerRef(element);
    });
    act(() => {
      result.current.scrollToOffset(Number.NaN);
      result.current.scrollToIndex(Number.NaN);
    });
    expect(element.scrollTop).toBe(0);
  });

  it("supports horizontal orientation with size fallback and horizontal scrolling", async () => {
    expect.hasAssertions();

    let resizeCb: ((entries: ResizeObserverEntry[]) => void) | null = null;
    global.ResizeObserver = vi.fn().mockImplementation(function (
      cb: (entries: ResizeObserverEntry[]) => void
    ) {
      resizeCb = cb;
      return {
        observe: vi.fn(),
        disconnect: vi.fn(),
      };
    }) as unknown as typeof ResizeObserver;

    const { result } = renderHook(() =>
      useVirtualList({
        items: Array.from({ length: 10 }, (_, index) => `Col ${index}`),
        itemSize: 50,
        orientation: "horizontal",
        overscan: 1,
      })
    );

    expect(result.current.innerStyle).toEqual({
      position: "relative",
      width: 500,
      height: "100%",
    });
    expect(result.current.items[0]?.style).toMatchObject({
      position: "absolute",
      top: 0,
      left: 0,
      width: 50,
      height: "100%",
    });

    const element = document.createElement("div");
    let scrollLeft = 0;
    Object.defineProperty(element, "scrollLeft", {
      configurable: true,
      get: () => scrollLeft,
      set: (v: number) => {
        scrollLeft = v;
      },
    });
    Object.defineProperty(element, "clientWidth", {
      configurable: true,
      value: 100,
    });
    Object.defineProperty(element, "scrollWidth", {
      configurable: true,
      value: 500,
    });

    act(() => {
      result.current.containerRef(element);
    });

    // Trigger resize with width = 0 so size.width || scrollState.clientWidth hits the fallback branch
    act(() => {
      resizeCb?.([
        {
          target: element,
          contentRect: { width: 0, height: 0 } as DOMRectReadOnly,
        } as unknown as ResizeObserverEntry,
      ]);
    });

    act(() => {
      result.current.scrollToIndex(4);
    });
    expect(element.scrollLeft).toBe(200);

    // Now simulate ResizeObserver reporting non-zero width
    act(() => {
      resizeCb?.([
        {
          target: element,
          contentRect: { width: 150, height: 40 } as DOMRectReadOnly,
        } as unknown as ResizeObserverEntry,
      ]);
      element.dispatchEvent(new Event("scroll"));
    });

    await waitFor(() => {
      expect(result.current.scrollOffset).toBe(200);
    });
  });

  it("throws a RangeError when itemSize is not a positive finite number", () => {
    expect.hasAssertions();

    expect(() =>
      renderHook(() =>
        useVirtualList({
          items: ["a", "b"],
          itemSize: 0,
        })
      )
    ).toThrow(RangeError);

    expect(() =>
      renderHook(() =>
        useVirtualList({
          items: ["a", "b"],
          itemSize: Number.NaN,
        })
      )
    ).toThrow(RangeError);
  });
});
