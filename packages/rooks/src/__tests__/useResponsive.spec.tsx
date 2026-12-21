import { act, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { useResponsive } from "@/hooks/useResponsive";

describe("useResponsive coverage", () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
    vi.restoreAllMocks();
  });

  it("defaults current to null when no defaultValue is provided and no query matches", () => {
    expect.hasAssertions();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: undefined,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    const { result } = renderHook(() =>
      useResponsive({
        sm: "(max-width: 640px)",
        md: "(min-width: 641px)",
      })
    );

    expect(result.current).toEqual({
      current: null,
      matches: { sm: false, md: false },
      isSupported: true,
    });
  });

  it("supports legacy MediaQueryList addListener and removeListener", () => {
    expect.hasAssertions();
    const listeners = new Map<string, Set<() => void>>();
    const state: Record<string, boolean> = {
      "(max-width: 640px)": true,
      "(min-width: 641px)": false,
    };
    const addListenerSpies: ReturnType<typeof vi.fn>[] = [];
    const removeListenerSpies: ReturnType<typeof vi.fn>[] = [];

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => {
        if (!listeners.has(query)) {
          listeners.set(query, new Set());
        }
        const addListener = vi.fn((cb: () => void) => {
          listeners.get(query)?.add(cb);
        });
        const removeListener = vi.fn((cb: () => void) => {
          listeners.get(query)?.delete(cb);
        });
        addListenerSpies.push(addListener);
        removeListenerSpies.push(removeListener);

        return {
          get matches() {
            return state[query] ?? false;
          },
          media: query,
          addListener,
          removeListener,
        };
      }),
    });

    const { result, unmount } = renderHook(() =>
      useResponsive({
        sm: "(max-width: 640px)",
        md: "(min-width: 641px)",
      })
    );

    expect(result.current.current).toBe("sm");
    expect(addListenerSpies.every((spy) => spy.mock.calls.length > 0)).toBe(
      true
    );

    act(() => {
      state["(max-width: 640px)"] = false;
      state["(min-width: 641px)"] = true;
      for (const set of listeners.values()) {
        for (const cb of set) cb();
      }
    });

    expect(result.current.current).toBe("md");

    unmount();
    expect(removeListenerSpies.every((spy) => spy.mock.calls.length > 0)).toBe(
      true
    );
  });

  it("returns unsupported snapshot and no-op cleanup when matchMedia is unavailable", () => {
    expect.hasAssertions();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const { result, unmount } = renderHook(() =>
      useResponsive(
        {
          sm: "(max-width: 640px)",
          md: "(min-width: 641px)",
        },
        { defaultValue: "sm" }
      )
    );

    expect(result.current).toEqual({
      current: "sm",
      matches: { sm: false, md: false },
      isSupported: false,
    });

    expect(() => unmount()).not.toThrow();
  });
});
