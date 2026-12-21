import { renderHook, act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { useMouseMoveDelta } from "@/hooks/useMouseMoveDelta";
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("useMouseMoveDelta", () => {
  it("should return initial delta values", () => {
    expect.hasAssertions();
    const { result } = renderHook(() => useMouseMoveDelta());

    expect(result.current.deltaX).toBe(0);
    expect(result.current.deltaY).toBe(0);
    expect(result.current.velocityX).toBe(0);
    expect(result.current.velocityY).toBe(0);
  });

  it("should update delta values and velocity on mouse move", async () => {
    expect.hasAssertions();
    const { result } = renderHook(() => useMouseMoveDelta());

    act(() => {
      fireEvent.mouseMove(document, { clientX: 50, clientY: 50 });
    });

    expect(result.current.deltaX).toBe(0);
    expect(result.current.deltaY).toBe(0);
    expect(result.current.velocityX).toBe(0);
    expect(result.current.velocityY).toBe(0);
    await wait(64);
    act(() => {
      fireEvent.mouseMove(document, { clientX: 100, clientY: 100 });
    });

    expect(result.current.deltaX).toBe(50);
    expect(result.current.deltaY).toBe(50);
    expect(result.current.velocityX).toBeGreaterThan(0);
    expect(result.current.velocityY).toBeGreaterThan(0);
  });

  it("should reset delta values after not moving", async () => {
    expect.hasAssertions();
    const { result } = renderHook(() => useMouseMoveDelta());

    act(() => {
      fireEvent.mouseMove(document, { clientX: 50, clientY: 50 });
    });

    await wait(64);

    act(() => {
      fireEvent.mouseMove(document, { clientX: 50, clientY: 50 });
    });

    expect(result.current.deltaX).toBe(0);
    expect(result.current.deltaY).toBe(0);
    expect(result.current.velocityX).toBe(0);
    expect(result.current.velocityY).toBe(0);

    await wait(64);

    act(() => {
      fireEvent.mouseMove(document, { clientX: 100, clientY: 200 });
    });

    expect(result.current.deltaX).toBe(50);
    expect(result.current.deltaY).toBe(150);
    expect(result.current.velocityX).toBeGreaterThan(0);
    expect(result.current.velocityY).toBeGreaterThan(0);
  });

  it("should return zero velocity when two mousemove events share the same timestamp", () => {
    expect.hasAssertions();
    const { result } = renderHook(() => useMouseMoveDelta());

    const firstEvent = new MouseEvent("mousemove", { clientX: 10, clientY: 20 });
    Object.defineProperty(firstEvent, "timeStamp", { value: 500 });
    const secondEvent = new MouseEvent("mousemove", { clientX: 40, clientY: 60 });
    Object.defineProperty(secondEvent, "timeStamp", { value: 500 });

    act(() => {
      document.dispatchEvent(firstEvent);
      document.dispatchEvent(secondEvent);
    });

    expect(result.current).toEqual({
      deltaX: 30,
      deltaY: 40,
      velocityX: 0,
      velocityY: 0,
    });
  });
});
