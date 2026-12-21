/**
 * @vitest-environment node
 */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import TestRenderer, { act } from "react-test-renderer";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getLocationSnapshot,
  useLocationStore,
  __resetLocationStoreForTests,
} from "@/utils/locationStore";
import { getCookieValue, removeCookie } from "@/utils/cookies";
import { useTimeoutWhen } from "@/hooks/useTimeoutWhen";
import { useLocalstorageState } from "@/hooks/useLocalstorageState";
import { useSessionstorageState } from "@/hooks/useSessionstorageState";

function renderHookOnServer<T>(useHook: () => T): T {
  let result!: T;

  function ServerHookHarness() {
    result = useHook();
    return null;
  }

  renderToString(createElement(ServerHookHarness));
  return result;
}

describe("coreHooks SSR and Node environment coverage", () => {
  const prevActEnv = (globalThis as Record<string, unknown>)
    .IS_REACT_ACT_ENVIRONMENT;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT =
      prevActEnv;
    __resetLocationStoreForTests();
    vi.restoreAllMocks();
  });

  it("locationStore handles server render and client effects when window is undefined", () => {
    expect(getLocationSnapshot()).toBeNull();
    expect(renderHookOnServer(() => useLocationStore())).toBeNull();

    function LocationConsumer() {
      useLocationStore();
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(createElement(LocationConsumer));
    });
    act(() => {
      renderer.unmount();
    });
  });

  it("cookies helpers are safe when document is undefined on server", () => {
    expect(getCookieValue("theme")).toBeNull();
    expect(() => removeCookie("theme")).not.toThrow();
  });

  it("useTimeoutWhen warns when window is undefined during effect", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    function TimeoutConsumer() {
      useTimeoutWhen(() => {}, 100, true);
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(createElement(TimeoutConsumer));
    });
    expect(warnSpy).toHaveBeenCalledWith(
      "useTimeoutWhen: window is undefined."
    );
    act(() => {
      renderer.unmount();
    });
  });

  it("useLocalstorageState and useSessionstorageState warn when window/document are undefined in effects", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    function StorageConsumer() {
      useLocalstorageState("ssr-ls-key", "init");
      useSessionstorageState("ssr-ss-key", "init");
      return null;
    }

    let renderer!: TestRenderer.ReactTestRenderer;
    act(() => {
      renderer = TestRenderer.create(createElement(StorageConsumer));
    });
    expect(warnSpy).toHaveBeenCalledWith(
      "useLocalstorageState: window is undefined."
    );
    expect(warnSpy).toHaveBeenCalledWith(
      "[useLocalstorageState] document is undefined."
    );
    expect(warnSpy).toHaveBeenCalledWith(
      "[useSessionstorageState] window is undefined."
    );
    expect(warnSpy).toHaveBeenCalledWith(
      "[useSessionstorageState] document is undefined."
    );
    act(() => {
      renderer.unmount();
    });
  });
});
