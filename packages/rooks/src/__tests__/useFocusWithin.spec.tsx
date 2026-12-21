import { act, cleanup, fireEvent, render } from "@testing-library/react";
import React from "react";
import { vi } from "vitest";
import { useFocusWithin } from "../hooks/useFocusWithin";

describe("useFocusWithin", () => {
  let events: { type: string; target?: EventTarget; isFocused?: boolean }[] =
    [];
  let App = () => <div />;
  beforeEach(() => {
    events = [];
    App = () => {
      const { focusWithinProps } = useFocusWithin({
        onFocusWithin: (e: React.FocusEvent) =>
          events.push({ type: e.type, target: e.target }),
        onBlurWithin: (e: React.FocusEvent) =>
          events.push({ type: e.type, target: e.target }),
        onFocusWithinChange: (isFocused) =>
          events.push({ type: "focuschange", isFocused }),
      });
      return (
        <div {...focusWithinProps} data-testid="example">
          <div data-testid="child"></div>
        </div>
      );
    };
  });
  afterEach(cleanup);

  it("should be defined", () => {
    expect.hasAssertions();
    expect(useFocusWithin).toBeDefined();
  });

  it("handles focus events on the target itself", () => {
    expect.hasAssertions();
    const tree = render(<App />);
    const el = tree.getByTestId("example");
    act(() => {
      fireEvent.focus(el);
    });
    act(() => {
      fireEvent.blur(el);
    });

    expect(events).toEqual([
      { type: "focus", target: el },
      { type: "focuschange", isFocused: true },
      { type: "blur", target: el },
      { type: "focuschange", isFocused: false },
    ]);
  });

  it("does handle focus events on children", function () {
    expect.hasAssertions();
    const tree = render(<App />);
    const el = tree.getByTestId("example");
    const child = tree.getByTestId("child");
    act(() => {
      fireEvent.focus(child);
    });
    act(() => {
      fireEvent.focus(el);
    });
    act(() => {
      fireEvent.focus(child);
    });
    act(() => {
      fireEvent.blur(child);
    });

    expect(events).toEqual([
      { type: "focus", target: child },
      { type: "focuschange", isFocused: true },
      { type: "blur", target: child },
      { type: "focuschange", isFocused: false },
    ]);
  });

  it("treats a non-Node related target as focus leaving the subtree", () => {
    expect.hasAssertions();
    const tree = render(<App />);
    const el = tree.getByTestId("example");
    const contains = vi.spyOn(el, "contains");

    act(() => {
      fireEvent.focus(el);
    });
    act(() => {
      fireEvent.blur(el, { relatedTarget: new EventTarget() });
    });

    expect(contains).not.toHaveBeenCalled();
    expect(events).toEqual([
      { type: "focus", target: el },
      { type: "focuschange", isFocused: true },
      { type: "blur", target: el },
      { type: "focuschange", isFocused: false },
    ]);
  });

  it("does not blur when focus moves to another descendant inside the container", () => {
    expect.hasAssertions();
    function MultiChildApp() {
      const { focusWithinProps } = useFocusWithin({
        onFocusWithin: (e) => events.push({ type: e.type, target: e.target }),
        onBlurWithin: (e) => events.push({ type: e.type, target: e.target }),
        onFocusWithinChange: (isFocused) =>
          events.push({ type: "focuschange", isFocused }),
      });
      return (
        <div {...focusWithinProps} data-testid="container">
          <input data-testid="child-1" />
          <input data-testid="child-2" />
        </div>
      );
    }

    const tree = render(<MultiChildApp />);
    const child1 = tree.getByTestId("child-1");
    const child2 = tree.getByTestId("child-2");

    // Blur while not focused yet should be a no-op
    act(() => {
      fireEvent.blur(child1);
    });
    expect(events).toEqual([]);

    // Focus child 1, then move focus to child 2 inside same container
    act(() => {
      fireEvent.focus(child1);
    });
    act(() => {
      fireEvent.blur(child1, { relatedTarget: child2 });
    });

    expect(events).toEqual([
      { type: "focus", target: child1 },
      { type: "focuschange", isFocused: true },
    ]);
  });

  it("handles focus and blur safely when no callbacks are provided", () => {
    expect.hasAssertions();
    function EmptyApp() {
      const { focusWithinProps } = useFocusWithin({});
      return <div {...focusWithinProps} data-testid="empty" />;
    }

    const tree = render(<EmptyApp />);
    const el = tree.getByTestId("empty");
    expect(() => {
      act(() => {
        fireEvent.focus(el);
        fireEvent.blur(el);
      });
    }).not.toThrow();
  });
});
