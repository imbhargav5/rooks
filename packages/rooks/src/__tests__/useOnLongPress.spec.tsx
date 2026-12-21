import { vi } from "vitest";
/**
 */
import React from "react";
import { render, fireEvent, act } from "@testing-library/react";
import { useOnLongPress } from "@/hooks/useOnLongPress";

describe("useOnLongPress", () => {
  it("should be defined", () => {
    expect.hasAssertions();
    expect(useOnLongPress).toBeDefined();
  });
});

describe("useOnLongPress behavior", () => {
  const LONG_PRESS_DURATION = 300;
  let callback: vi.Mock;
  let onClick: vi.Mock;

  beforeEach(() => {
    vi.useFakeTimers();
    callback = vi.fn();
    onClick = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("triggers long press callback when the button is pressed for the specified duration", () => {
    expect.assertions(1);

    const TestComponent = () => {
      const longPressRef = useOnLongPress(callback, {
        onClick,
        duration: LONG_PRESS_DURATION,
      });
      return <button ref={longPressRef}>Long Press Me</button>;
    };

    const { getByText } = render(<TestComponent />);
    const button = getByText("Long Press Me");

    act(() => {
      fireEvent.mouseDown(button);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION + 50);
    });
    act(() => {
      fireEvent.mouseUp(button);
    });

    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("does not trigger long press callback when the button is released before the specified duration", () => {
    expect.assertions(1);

    const TestComponent = () => {
      const longPressRef = useOnLongPress(
        () => {
          callback();
        },
        {
          onClick: () => {
            onClick();
          },
          duration: LONG_PRESS_DURATION,
        }
      );
      return <button ref={longPressRef}>Long Press Me</button>;
    };

    const { getByText } = render(<TestComponent />);
    const button = getByText("Long Press Me");

    act(() => {
      fireEvent.mouseDown(button);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION - 50);
    });
    act(() => {
      fireEvent.mouseUp(button);
    });

    expect(callback).toHaveBeenCalledTimes(0);
  });

  it("triggers onClick callback when the button is clicked without long pressing", () => {
    expect.assertions(2);

    const TestComponent = () => {
      const longPressRef = useOnLongPress(
        () => {
          callback();
        },
        {
          onClick: () => {
            onClick();
          },
          duration: LONG_PRESS_DURATION,
        }
      );
      return <button ref={longPressRef}>Long Press Me</button>;
    };

    const { getByText } = render(<TestComponent />);
    const button = getByText("Long Press Me");

    act(() => {
      fireEvent.mouseDown(button);
    });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => {
      fireEvent.mouseUp(button);
    });
    expect(callback).toHaveBeenCalledTimes(0);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("should work with touch events", () => {
    expect.assertions(1);

    const TestComponent = () => {
      const longPressRef = useOnLongPress(
        () => {
          callback();
        },
        {
          onClick: () => {
            onClick();
          },
          duration: LONG_PRESS_DURATION,
        }
      );
      return <button ref={longPressRef}>Long Press Me</button>;
    };

    const { getByText } = render(<TestComponent />);
    const button = getByText("Long Press Me");

    act(() => {
      fireEvent.touchStart(button);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION + 50);
    });
    act(() => {
      fireEvent.touchEnd(button);
    });
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("should work with touch events and onClick", () => {
    expect.assertions(2);

    const TestComponent = () => {
      const longPressRef = useOnLongPress(
        () => {
          callback();
        },
        {
          onClick: () => {
            onClick();
          },
          duration: LONG_PRESS_DURATION,
        }
      );
      return <button ref={longPressRef}>Long Press Me</button>;
    };

    const { getByText } = render(<TestComponent />);
    const button = getByText("Long Press Me");

    act(() => {
      fireEvent.touchStart(button);
    });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => {
      fireEvent.touchEnd(button);
    });
    expect(callback).toHaveBeenCalledTimes(0);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("should not have stale state", () => {
    expect.assertions(6);

    const TestComponent = () => {
      const [count, setCount] = React.useState(0);
      const longPressRef = useOnLongPress(
        () => {
          setCount(count + 1);
          callback();
        },
        {
          onClick: () => {
            onClick();
          },
          duration: LONG_PRESS_DURATION,
        }
      );
      return (
        <div>
          <p data-testid="count">{count}</p>
          <button ref={longPressRef}>Long Press Me</button>
        </div>
      );
    };

    const { getByText, getByTestId, rerender } = render(<TestComponent />);
    const button = getByText("Long Press Me");

    act(() => {
      fireEvent.touchStart(button);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION + 50);
    });
    act(() => {
      fireEvent.touchEnd(button);
    });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(getByTestId("count").textContent).toBe("1");
    rerender(<TestComponent />);

    act(() => {
      fireEvent.touchStart(button);
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_DURATION + 50);
    });
    act(() => {
      fireEvent.touchEnd(button);
    });
    expect(callback).toHaveBeenCalledTimes(2);
    expect(onClick).toHaveBeenCalledTimes(2);
    expect(getByTestId("count").textContent).toBe("2");
  });

  it("works with default options and invokes default onClick handler on release", () => {
    expect.assertions(1);

    const TestComponent = () => {
      const longPressRef = useOnLongPress(callback);
      return <button ref={longPressRef}>Default Long Press</button>;
    };

    const { getByText } = render(<TestComponent />);
    const button = getByText("Default Long Press");

    act(() => {
      fireEvent.mouseDown(button);
      fireEvent.mouseUp(button);
    });

    expect(callback).not.toHaveBeenCalled();
  });
});
