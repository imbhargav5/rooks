import { vi } from "vitest";
/**
 */
import React, { RefObject } from "react";
import {
  render,
  cleanup,
  fireEvent,
  act,
  getByTestId,
} from "@testing-library/react";

import { useKey } from "@/hooks/useKey";

describe("useKey", () => {
  let App = () => <div />;
  // let firstCallback
  beforeEach(() => {
    // firstCallback = vi.fn()
    App = () => {
      const inputRef = React.useRef<HTMLInputElement>(null);
      const [value, setValue] = React.useState(0);
      useKey(["s"], () => {
        setValue(value + 1);
      });
      useKey(
        ["r"],
        () => {
          setValue(value + 1);
        },
        {
          target: inputRef as unknown as RefObject<HTMLElement>,
        }
      );

      return (
        <div data-testid="container">
          <p data-testid="value">{value}</p>
          <div className="grid-container">
            <input
              className="box1"
              data-testid="input"
              ref={inputRef}
              tabIndex={1}
            />
          </div>
        </div>
      );
    };
    // end
  });

  afterEach(cleanup);

  it("should be defined", () => {
    expect.hasAssertions();
    expect(useKey).toBeDefined();
  });

  it("should trigger the calback when pressed on document or target", () => {
    expect.hasAssertions();
    const { container } = render(<App />);
    const valueElement = getByTestId(container as HTMLElement, "value");
    const inputElement = getByTestId(container as HTMLElement, "input");
    act(() => {
      fireEvent.keyDown(window, { charCode: 83, code: "keyS", key: "s" });
    });
    expect(valueElement.innerHTML).toBe("1");
    act(() => {
      fireEvent.keyDown(inputElement, { charCode: 82, code: "keyR", key: "r" });
    });
    expect(valueElement.innerHTML).toBe("2");
  });
});

describe("non array input", () => {
  let App = () => <div />;
  // let firstCallback
  beforeEach(() => {
    // firstCallback = vi.fn()
    App = () => {
      const inputRef = React.useRef<HTMLInputElement>(null);
      const [value, setValue] = React.useState(0);
      useKey("s", () => {
        setValue(value + 1);
      });
      useKey(
        "r",
        () => {
          setValue(value + 1);
        },
        {
          target: inputRef as unknown as RefObject<HTMLElement>,
        }
      );

      return (
        <div data-testid="container">
          <p data-testid="value">{value}</p>
          <div className="grid-container">
            <input
              className="box1"
              data-testid="input"
              ref={inputRef}
              tabIndex={1}
            />
          </div>
        </div>
      );
    };
    // end
  });

  afterEach(cleanup);

  it("should be defined", () => {
    expect.hasAssertions();
    expect(useKey).toBeDefined();
  });

  it("should trigger the calback when pressed on document or target", () => {
    expect.hasAssertions();
    const { container } = render(<App />);
    const valueElement = getByTestId(container as HTMLElement, "value");
    const inputElement = getByTestId(container as HTMLElement, "input");
    act(() => {
      fireEvent.keyDown(window, { charCode: 83, code: "keyS", key: "s" });
    });
    expect(valueElement.innerHTML).toBe("1");
    act(() => {
      fireEvent.keyDown(inputElement, { charCode: 82, code: "keyR", key: "r" });
    });
    expect(valueElement.innerHTML).toBe("2");
  });
});

describe("when", () => {
  let App = () => <div />;
  // let firstCallback
  beforeEach(() => {
    // firstCallback = vi.fn()
    App = () => {
      const inputRef = React.useRef<HTMLInputElement>(null);
      const [when, setWhen] = React.useState(true);

      function toggleWhen() {
        setWhen(!when);
      }

      const [value, setValue] = React.useState(0);
      useKey(
        ["s"],
        () => {
          setValue(value + 1);
        },
        {
          when,
        }
      );
      useKey(
        ["r"],
        () => {
          setValue(value + 1);
        },
        {
          target: inputRef as unknown as RefObject<HTMLElement>,
          when,
        }
      );

      return (
        <div data-testid="container">
          <p data-testid="value">{value}</p>
          <button data-testid="toggle-when" onClick={toggleWhen}>
            {" "}
            Toggle when
          </button>
          <div className="grid-container">
            <input
              className="box1"
              data-testid="input"
              ref={inputRef}
              tabIndex={1}
            />
          </div>
        </div>
      );
    };
    // end
  });

  afterEach(cleanup);

  it("should be defined", () => {
    expect.hasAssertions();
    expect(useKey).toBeDefined();
  });

  it("should not trigger whenever 'when ' value is false and trigger when 'when' is true", () => {
    expect.hasAssertions();
    const { container } = render(<App />);
    const valueElement = getByTestId(container as HTMLElement, "value");
    const inputElement = getByTestId(container as HTMLElement, "input");
    const toggleWhenElement = getByTestId(
      container as HTMLElement,
      "toggle-when"
    );
    act(() => {
      fireEvent.keyDown(window, { charCode: 83, code: "keyS", key: "s" });
    });
    expect(valueElement.innerHTML).toBe("1");
    act(() => {
      fireEvent.keyDown(inputElement, { charCode: 82, code: "keyR", key: "r" });
    });
    expect(valueElement.innerHTML).toBe("2");
    // disable when
    act(() => {
      fireEvent.click(toggleWhenElement);
    });
    act(() => {
      fireEvent.keyDown(window, { charCode: 83, code: "keyS", key: "s" });
    });
    expect(valueElement.innerHTML).toBe("2");
    act(() => {
      fireEvent.keyDown(inputElement, { charCode: 82, code: "keyR", key: "r" });
    });
    expect(valueElement.innerHTML).toBe("2");
    // enable when
    act(() => {
      fireEvent.click(toggleWhenElement);
    });
    act(() => {
      fireEvent.keyDown(window, { charCode: 83, code: "keyS", key: "s" });
    });
    expect(valueElement.innerHTML).toBe("3");
    act(() => {
      fireEvent.keyDown(inputElement, { charCode: 82, code: "keyR", key: "r" });
    });
    expect(valueElement.innerHTML).toBe("4");
  });

  it("handles a target ref whose current value is null", () => {
    expect.hasAssertions();
    const callback = vi.fn();

    function NullTargetApp() {
      const targetRef = React.useRef<HTMLElement | null>(null);
      useKey("x", callback, { target: targetRef });
      return <div data-testid="null-target" />;
    }

    render(<NullTargetApp />);
    act(() => {
      fireEvent.keyDown(window, { key: "x" });
    });
    expect(callback).not.toHaveBeenCalled();
  });
});
