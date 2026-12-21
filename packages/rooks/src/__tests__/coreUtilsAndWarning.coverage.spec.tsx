import { act, renderHook } from "@testing-library/react";
import { vi, describe, it, expect, afterEach, beforeEach } from "vitest";
import {
  isObject,
  isFunction,
  isString,
  isBoolean,
  isNumber,
  isUndef,
} from "@/utils/utils";
import { getCookieValue, stringifyCookie, removeCookie } from "@/utils/cookies";
import {
  assertAsyncDisposeSupport,
  assertSyncDisposeSupport,
  disposeAsync,
  disposeSync,
  explicitResourceManagement,
} from "@/utils/explicitResourceManagement";
import {
  useLocationStore,
  getLocationSnapshot,
  __resetLocationStoreForTests,
} from "@/utils/locationStore";

describe("utils.ts coverage", () => {
  it("checks all runtime type guards", () => {
    expect(isObject({})).toBe(true);
    expect(isObject([])).toBe(true);
    expect(isObject(null)).toBe(false);
    expect(isObject("str")).toBe(false);

    expect(isFunction(() => {})).toBe(true);
    expect(isFunction(123)).toBe(false);

    expect(isString("hello")).toBe(true);
    expect(isString(123)).toBe(false);

    expect(isBoolean(true)).toBe(true);
    expect(isBoolean(false)).toBe(true);
    expect(isBoolean(0)).toBe(false);

    expect(isNumber(42)).toBe(true);
    expect(isNumber("42")).toBe(false);

    expect(isUndef(undefined)).toBe(true);
    expect(isUndef(null)).toBe(false);
  });
});

describe("cookies.ts coverage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("handles valueless cookie segments without '=' separator", () => {
    const cookieGetter = vi
      .spyOn(document, "cookie", "get")
      .mockReturnValue("flagonly; other=val");

    expect(getCookieValue("flagonly")).toBe("");
    expect(getCookieValue("other")).toBe("val");
    expect(getCookieValue("missing")).toBeNull();
    expect(cookieGetter).toHaveBeenCalled();
  });

  it("handles empty document.cookie and default stringifyCookie options", () => {
    vi.spyOn(document, "cookie", "get").mockReturnValue("");
    expect(getCookieValue("anything")).toBeNull();
    expect(stringifyCookie("k", "v")).toBe("k=v");
    expect(() => removeCookie("k")).not.toThrow();
  });
});

describe("explicitResourceManagement.ts coverage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns null from symbol getters when Symbol lacks dispose symbols", () => {
    vi.stubGlobal("Symbol", {});
    expect(explicitResourceManagement.getDisposeSymbol()).toBeNull();
    expect(explicitResourceManagement.getAsyncDisposeSymbol()).toBeNull();
    expect(() => assertSyncDisposeSupport("useDisposable")).toThrow(
      "useDisposable requires Symbol.dispose support"
    );
    expect(() => assertAsyncDisposeSupport("useAsyncDisposable")).toThrow(
      "useAsyncDisposable requires Symbol.asyncDispose support"
    );
  });

  it("throws TypeError when resource is null or primitive", async () => {
    expect(() => disposeSync(null, "useDisposable")).toThrow(TypeError);
    expect(() => disposeSync(42, "useDisposable")).toThrow(TypeError);
    await expect(disposeAsync(null, "useAsyncDisposable")).rejects.toThrow(
      TypeError
    );
    await expect(disposeAsync("str", "useAsyncDisposable")).rejects.toThrow(
      TypeError
    );
  });

  it("disposes function resources implementing Symbol.dispose and Symbol.asyncDispose", async () => {
    const syncDisposeSpy = vi.fn();
    const syncFnResource = Object.assign(() => {}, {
      [Symbol.dispose]: syncDisposeSpy,
    });
    disposeSync(syncFnResource, "useDisposable");
    expect(syncDisposeSpy).toHaveBeenCalledTimes(1);

    const asyncDisposeSpy = vi.fn(async () => {});
    const asyncFnResource = Object.assign(() => {}, {
      [Symbol.asyncDispose]: asyncDisposeSpy,
    });
    await disposeAsync(asyncFnResource, "useAsyncDisposable");
    expect(asyncDisposeSpy).toHaveBeenCalledTimes(1);
  });
});

describe("locationStore.ts coverage", () => {
  const initialHref = window.location.href;

  beforeEach(() => {
    __resetLocationStoreForTests();
    window.history.replaceState(null, "", initialHref);
  });

  afterEach(() => {
    __resetLocationStoreForTests();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", initialHref);
  });

  it("reacts to pushState, replaceState, popstate, hashchange, and caches snapshot", () => {
    const first = renderHook(() => useLocationStore());
    const second = renderHook(() => useLocationStore());

    expect(first.result.current).toBe(getLocationSnapshot());

    act(() => {
      window.history.pushState(null, "", "/pushed?a=1#h1");
    });
    expect(first.result.current?.pathname).toBe("/pushed");
    expect(second.result.current?.pathname).toBe("/pushed");

    act(() => {
      window.history.replaceState(null, "", "/replaced?b=2#h2");
    });
    expect(first.result.current?.pathname).toBe("/replaced");

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(first.result.current?.hash).toBe("#h2");

    first.unmount();
    // Listeners remain active while second is mounted
    act(() => {
      window.history.replaceState(null, "", "/still-subscribed");
    });
    expect(second.result.current?.pathname).toBe("/still-subscribed");

    second.unmount();
  });

  it("handles third-party wrappers around pushState and replaceState without double-emitting", () => {
    const origPush = window.history.pushState;
    const origReplace = window.history.replaceState;

    const first = renderHook(() => useLocationStore());
    const patchedPush = window.history.pushState;
    const patchedReplace = window.history.replaceState;

    // Simulate a third-party wrapper taking over history methods after us
    const wrappedPush: History["pushState"] = function (this: History, ...args) {
      return patchedPush.apply(this, args);
    };
    const wrappedReplace: History["replaceState"] = function (
      this: History,
      ...args
    ) {
      return patchedReplace.apply(this, args);
    };
    window.history.pushState = wrappedPush;
    window.history.replaceState = wrappedReplace;

    // Unmount: ownsPushState/ownsReplaceState are false, so wrappers stay installed
    first.unmount();
    expect(window.history.pushState).toBe(wrappedPush);
    expect(window.history.replaceState).toBe(wrappedReplace);

    // Calling stale wrappers while unpatched should not throw or emit
    wrappedPush.call(window.history, null, "", "/stale-push");
    wrappedReplace.call(window.history, null, "", "/stale-replace");

    // Mount a new subscriber: activePatchGeneration advances so old wrapped calls skip emit
    const second = renderHook(() => useLocationStore());
    act(() => {
      window.history.pushState(null, "", "/gen2-push");
      window.history.replaceState(null, "", "/gen2-replace");
    });
    expect(second.result.current?.pathname).toBe("/gen2-replace");

    second.unmount();
    window.history.pushState = origPush;
    window.history.replaceState = origReplace;
  });

  it("handles undefined history gracefully", () => {
    const origHistory = window.history;
    vi.stubGlobal("history", undefined);
    try {
      const { result, unmount } = renderHook(() => useLocationStore());
      expect(result.current?.href).toBe(window.location.href);
      unmount();
    } finally {
      vi.stubGlobal("history", origHistory);
    }
  });
});

describe("warning.ts coverage", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("logs error in development when condition is false and stays silent when true", async () => {
    process.env.NODE_ENV = "development";
    vi.resetModules();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { warning } = await import("@/hooks/warning");

    warning(true, "should not log");
    expect(errorSpy).not.toHaveBeenCalled();

    warning(false, "something went wrong");
    expect(errorSpy).toHaveBeenCalledWith("Warning: something went wrong");
  });

  it("does not throw when console is undefined in development", async () => {
    process.env.NODE_ENV = "development";
    vi.resetModules();
    const { warning } = await import("@/hooks/warning");

    vi.stubGlobal("console", undefined);
    try {
      expect(() => warning(false, "no console")).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("is a noop in production environment", async () => {
    process.env.NODE_ENV = "production";
    vi.resetModules();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { warning } = await import("@/hooks/warning");

    expect(() => warning(false, "prod warning")).not.toThrow();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
