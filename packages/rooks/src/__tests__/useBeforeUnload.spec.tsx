import { renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { useBeforeUnload } from "@/hooks/useBeforeUnload";

function createBeforeUnloadEvent() {
  const event = new Event("beforeunload", { cancelable: true }) as BeforeUnloadEvent;
  let returnValue: string | boolean = "";
  Object.defineProperty(event, "returnValue", {
    configurable: true,
    get: () => returnValue,
    set: (val: string | boolean) => {
      returnValue = val;
    },
  });
  return event;
}

describe("useBeforeUnload", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks unload with default options", () => {
    renderHook(() => useBeforeUnload());

    const event = createBeforeUnloadEvent();
    const preventDefaultSpy = vi.spyOn(event, "preventDefault");
    window.dispatchEvent(event);

    expect(preventDefaultSpy).toHaveBeenCalledTimes(1);
    expect(event.returnValue).toBe("");
  });

  it("uses custom message when blocking", () => {
    renderHook(() => useBeforeUnload({ when: true, message: "Unsaved changes" }));

    const event = createBeforeUnloadEvent();
    const preventDefaultSpy = vi.spyOn(event, "preventDefault");
    window.dispatchEvent(event);

    expect(preventDefaultSpy).toHaveBeenCalledTimes(1);
    expect(event.returnValue).toBe("Unsaved changes");
  });

  it("does not listen or block when `when` is false and no callback is provided", () => {
    renderHook(() => useBeforeUnload({ when: false }));

    const event = createBeforeUnloadEvent();
    const preventDefaultSpy = vi.spyOn(event, "preventDefault");
    window.dispatchEvent(event);

    expect(preventDefaultSpy).not.toHaveBeenCalled();
  });

  it("supports function guard returning true or false", () => {
    let shouldBlock = false;
    renderHook(() => useBeforeUnload({ when: () => shouldBlock }));

    const firstEvent = createBeforeUnloadEvent();
    const firstPrevent = vi.spyOn(firstEvent, "preventDefault");
    window.dispatchEvent(firstEvent);
    expect(firstPrevent).not.toHaveBeenCalled();

    shouldBlock = true;
    const secondEvent = createBeforeUnloadEvent();
    const secondPrevent = vi.spyOn(secondEvent, "preventDefault");
    window.dispatchEvent(secondEvent);
    expect(secondPrevent).toHaveBeenCalledTimes(1);
    expect(secondEvent.returnValue).toBe("");
  });

  it("supports onBeforeUnload returning string, boolean true, and falsy/void", () => {
    const onBeforeUnload = vi.fn<
      (event: BeforeUnloadEvent) => boolean | string | void
    >();

    renderHook(() =>
      useBeforeUnload({
        when: false,
        message: "Fallback message",
        onBeforeUnload,
      })
    );

    // 1. Callback returns void -> does not block
    onBeforeUnload.mockReturnValueOnce(undefined);
    const voidEvent = createBeforeUnloadEvent();
    const voidPrevent = vi.spyOn(voidEvent, "preventDefault");
    window.dispatchEvent(voidEvent);
    expect(onBeforeUnload).toHaveBeenCalledWith(voidEvent);
    expect(voidPrevent).not.toHaveBeenCalled();

    // 2. Callback returns true -> blocks with fallback message
    onBeforeUnload.mockReturnValueOnce(true);
    const trueEvent = createBeforeUnloadEvent();
    const truePrevent = vi.spyOn(trueEvent, "preventDefault");
    window.dispatchEvent(trueEvent);
    expect(truePrevent).toHaveBeenCalledTimes(1);
    expect(trueEvent.returnValue).toBe("Fallback message");

    // 3. Callback returns string -> blocks with callback message
    onBeforeUnload.mockReturnValueOnce("Callback message");
    const stringEvent = createBeforeUnloadEvent();
    const stringPrevent = vi.spyOn(stringEvent, "preventDefault");
    window.dispatchEvent(stringEvent);
    expect(stringPrevent).toHaveBeenCalledTimes(1);
    expect(stringEvent.returnValue).toBe("Callback message");
  });
});
