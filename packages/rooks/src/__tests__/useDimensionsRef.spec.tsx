import { vi } from "vitest";
/**
 */
import React from "react";
import { render, cleanup, act } from "@testing-library/react";
import { renderHook } from "@testing-library/react";

import { useDimensionsRef } from "@/hooks/useDimensionsRef";
import { DOMRectPolyfill } from "../utils/domrect-polyfill";

describe("useDimensionsRef", () => {
  it("should be defined", () => {
    expect.hasAssertions();
    expect(useDimensionsRef).toBeDefined();
  });

  describe("base", () => {
    it("runs immediately after mount", async () => {
      expect.assertions(1);
      const { result } = renderHook(() => useDimensionsRef());
      expect(result.current[0]).toBeDefined();
    });
  });

  describe("usage", () => {
    let App = () => <div />;

    beforeEach(() => {
      vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(() => new window.DOMRect(0, 0, 120, 300));
      vi
        .spyOn(window, "requestAnimationFrame")
        // eslint-disable-next-line @typescript-eslint/ban-types
        .mockImplementation((callback: Function) => callback());

      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (typeof window !== "undefined" && !window.DOMRect) {
        (window as { DOMRect: typeof DOMRect }).DOMRect = DOMRectPolyfill;
      }

      App = () => {
        const [ref, dimensions] = useDimensionsRef();

        return (
          <div>
            <span data-testid="value">{dimensions?.width ?? "null"}</span>
            <span data-testid="element" ref={ref}>
              Hello
            </span>
          </div>
        );
      };
    });
    afterEach(() => {
      (window.requestAnimationFrame as vi.Mock).mockRestore();
      cleanup();
    });

    it("gets called if a state value changes", () => {
      expect.hasAssertions();
      const { getByTestId } = render(<App />);
      const valueElement = getByTestId("value");
      expect(valueElement.textContent).toBe("120");
    });

    it("re-measures dimensions on window resize and scroll events", () => {
      expect.hasAssertions();
      let currentWidth = 120;
      vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(() => new window.DOMRect(0, 0, currentWidth, 300));

      const { getByTestId } = render(<App />);
      expect(getByTestId("value").textContent).toBe("120");

      currentWidth = 240;
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      expect(getByTestId("value").textContent).toBe("240");

      currentWidth = 360;
      act(() => {
        window.dispatchEvent(new Event("scroll"));
      });
      expect(getByTestId("value").textContent).toBe("360");
    });
  });
});
