/**
 * @vitest-environment node
 */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { vi } from "vitest";
import { useBeforeUnload } from "@/hooks/useBeforeUnload";
import { useBroadcastChannel } from "@/hooks/useBroadcastChannel";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useDocumentVisibilityState } from "@/hooks/useDocumentVisibilityState";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useIdleDetectionApi } from "@/hooks/useIdleDetectionApi";
import { useKeyPress } from "@/hooks/useKeyPress";
import { useKeys } from "@/hooks/useKeys";
import { useMeasure } from "@/hooks/useMeasure";
import { useMediaDevices } from "@/hooks/useMediaDevices";
import { useMediaRecorder } from "@/hooks/useMediaRecorder";
import { useNavigatorLanguage } from "@/hooks/useNavigatorLanguage";
import { useNetworkInformation } from "@/hooks/useNetworkInformation";
import { useOnline } from "@/hooks/useOnline";
import { usePageLeave } from "@/hooks/usePageLeave";
import { usePermission } from "@/hooks/usePermission";
import { usePreferredColorScheme } from "@/hooks/usePreferredColorScheme";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function withUndefinedNavigator<T>(fn: () => T): T {
  const originalDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "navigator"
  );
  Object.defineProperty(globalThis, "navigator", {
    value: undefined,
    configurable: true,
    writable: true,
  });

  try {
    return fn();
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, "navigator", originalDescriptor);
    } else {
      delete (globalThis as { navigator?: unknown }).navigator;
    }
  }
}

describe("DOM hooks in Node environment (no window/document/navigator)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("useDocumentTitle handles missing window inside useEffect", () => {
    function TestComponent() {
      useDocumentTitle("SSR Title", { resetOnUnmount: true });
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    act(() => {
      renderer.unmount();
    });

    expect(typeof window).toBe("undefined");
  });

  it("useDocumentVisibilityState handles missing document in snapshot and subscription", () => {
    let latestValue: ReturnType<typeof useDocumentVisibilityState> = "visible";

    function TestComponent() {
      latestValue = useDocumentVisibilityState();
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    expect(latestValue).toBeNull();

    act(() => {
      renderer.unmount();
    });
  });

  it("useNavigatorLanguage handles missing navigator in snapshot and subscription", () => {
    withUndefinedNavigator(() => {
      let latestValue: ReturnType<typeof useNavigatorLanguage> = "en";

      function TestComponent() {
        latestValue = useNavigatorLanguage();
        return null;
      }

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<TestComponent />);
      });
      expect(latestValue).toBeNull();

      act(() => {
        renderer.unmount();
      });
    });
  });

  it("useOnline handles missing window/navigator in snapshot and subscription", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    withUndefinedNavigator(() => {
      let latestValue: ReturnType<typeof useOnline> = true;

      function TestComponent() {
        latestValue = useOnline();
        return null;
      }

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<TestComponent />);
      });
      expect(latestValue).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith("useOnline: window is undefined.");

      act(() => {
        renderer.unmount();
      });
    });
  });

  it("useBeforeUnload safely resolves null target when window is undefined", () => {
    function TestComponent() {
      useBeforeUnload({ when: true });
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    act(() => {
      renderer.unmount();
    });

    expect(typeof window).toBe("undefined");
  });

  it("useBroadcastChannel reports unsupported when window is undefined", () => {
    let supported = true;

    function TestComponent() {
      const { isSupported } = useBroadcastChannel("ssr-channel");
      supported = isSupported;
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    expect(supported).toBe(false);

    act(() => {
      renderer.unmount();
    });
  });

  it("useFullscreen handles missing document in getters, listeners, and imperative methods", () => {
    let api!: ReturnType<typeof useFullscreen>;

    function TestComponent() {
      api = useFullscreen();
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });

    expect(api.isFullscreenAvailable).toBe(false);
    expect(api.fullscreenElement).toBeNull();
    expect(() => api.enableFullscreen()).toThrow(
      "DOM is unavailable server-side. Please use this method client-side only."
    );
    expect(() => api.disableFullscreen()).toThrow(
      "DOM is unavailable server-side. Please use this method client-side only."
    );
    expect(() => api.toggleFullscreen()).toThrow(
      "DOM is unavailable server-side. Please use this method client-side only."
    );

    act(() => {
      renderer.unmount();
    });
  });

  it("useIdleDetectionApi reports unsupported when window is undefined", () => {
    let supported = true;

    function TestComponent() {
      supported = useIdleDetectionApi().isSupported;
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    expect(supported).toBe(false);

    act(() => {
      renderer.unmount();
    });
  });

  it("useKeyPress handles missing window and document", () => {
    let pressed = true;

    function TestComponent() {
      pressed = useKeyPress("a");
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    expect(pressed).toBe(false);

    act(() => {
      renderer.unmount();
    });
  });

  it("useKeys handles missing window with preventLostKeyup enabled", () => {
    function TestComponent() {
      useKeys(["Control", "a"], () => {}, { preventLostKeyup: true });
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    act(() => {
      renderer.unmount();
    });

    expect(typeof window).toBe("undefined");
  });

  it("useMeasure warns when window is undefined in SSR effect", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    function TestComponent() {
      useMeasure();
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });

    expect(warnSpy).toHaveBeenCalledWith(
      "useMeasure: window is undefined (SSR environment)"
    );

    act(() => {
      renderer.unmount();
    });
  });

  it("useMediaDevices handles missing navigator on mount and requestAccess", async () => {
    await withUndefinedNavigator(async () => {
      let api!: ReturnType<typeof useMediaDevices>;

      function TestComponent() {
        api = useMediaDevices();
        return null;
      }

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<TestComponent />);
      });

      expect(api.isSupported).toBe(false);
      await act(async () => {
        await api.requestAccess();
      });

      act(() => {
        renderer.unmount();
      });
    });
  });

  it("useMediaRecorder reports unsupported when window is undefined", () => {
    let supported = true;

    function TestComponent() {
      supported = useMediaRecorder(null).isSupported;
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    expect(supported).toBe(false);

    act(() => {
      renderer.unmount();
    });
  });

  it("useNetworkInformation returns default info when navigator is undefined", () => {
    withUndefinedNavigator(() => {
      let info!: ReturnType<typeof useNetworkInformation>;

      function TestComponent() {
        info = useNetworkInformation();
        return null;
      }

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<TestComponent />);
      });
      expect(info.isSupported).toBe(false);
      expect(info.type).toBeNull();

      act(() => {
        renderer.unmount();
      });
    });
  });

  it("usePageLeave safely returns early when window is undefined", () => {
    const callback = vi.fn();

    function TestComponent() {
      usePageLeave(callback);
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });
    act(() => {
      renderer.unmount();
    });

    expect(callback).not.toHaveBeenCalled();
  });

  it("usePermission reports unsupported when navigator is undefined", () => {
    withUndefinedNavigator(() => {
      let result!: ReturnType<typeof usePermission>;

      function TestComponent() {
        result = usePermission({ name: "notifications" });
        return null;
      }

      let renderer!: TestRenderer.ReactTestRenderer;
      act(() => {
        renderer = TestRenderer.create(<TestComponent />);
      });
      expect(result.isSupported).toBe(false);
      expect(result.state).toBe("unsupported");

      act(() => {
        renderer.unmount();
      });
    });
  });

  it("usePreferredColorScheme returns null and warns when window is undefined", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    let result!: ReturnType<typeof usePreferredColorScheme>;

    function TestComponent() {
      result = usePreferredColorScheme();
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(<TestComponent />);
    });

    expect(result).toEqual({
      colorScheme: null,
      isDark: false,
      isLight: false,
    });
    expect(warnSpy).toHaveBeenCalledWith(
      "usePreferredColorScheme: window is undefined."
    );

    act(() => {
      renderer.unmount();
    });
  });
});
