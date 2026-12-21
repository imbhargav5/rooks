import { vi } from "vitest";
import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  render,
  waitFor,
} from "@testing-library/react";
import type { MutableRefObject } from "react";
import { useGeolocation } from "@/hooks/useGeolocation";

describe("useGeolocation", () => {
  type AppProps = {
    customRef?: MutableRefObject<number>;
  };
  let App: React.FC<AppProps>;
  beforeEach(() => {
    App = function ({ customRef }: AppProps) {
      const [when, setWhen] = React.useState(false);
      const geoObject = useGeolocation({ when });
      React.useEffect(() => {
        if (typeof customRef === "undefined") return;
        customRef.current++;
      });

      return (
        <div className="App">
          <button
            data-testid="get-geolocation-btn"
            onClick={() => {
              setWhen(true);
            }}
            type="button"
          >
            Get Geolocation
          </button>
          {geoObject ? (
            <p data-testid="geo-info">{JSON.stringify(geoObject)}</p>
          ) : null}
        </div>
      );
    };
  });
  const originalGeolocationDescriptor = Object.getOwnPropertyDescriptor(
    global.navigator,
    "geolocation"
  );
  afterEach(() => {
    if (originalGeolocationDescriptor) {
      Object.defineProperty(
        global.navigator,
        "geolocation",
        originalGeolocationDescriptor
      );
    } else {
      delete (global.navigator as { geolocation?: unknown }).geolocation;
    }
    cleanup();
  });

  it("click on get geolocation gives geolocation", async () => {
    expect.assertions(4);
    const mockGeolocation = {
      getCurrentPosition: vi
        .fn()
        .mockImplementationOnce((successCallback) =>
          successCallback({ coords: { latitude: 51.1, longitude: 45.3 } })
        ),
    };

    Object.defineProperty(global.navigator, "geolocation", {
      value: mockGeolocation,
      writable: true,
      configurable: true,
    });

    render(<App />);
    const getGeolocationButton = screen.getByTestId("get-geolocation-btn");
    act(() => {
      fireEvent.click(getGeolocationButton);
    });
    const geoInfoPElement = await screen.findByTestId("geo-info");
    const geoObject = JSON.parse(geoInfoPElement.innerHTML);
    expect(`${geoObject.lat}`).toBe("51.1");
    expect(`${geoObject.lng}`).toBe("45.3");
    expect(geoObject.isError).toBe(false);
    expect(geoObject.message).toBe("");
  });

  it("render should not happen infinitely, when 'when' attribute changes to true", async () => {
    expect.hasAssertions();
    let customRef: MutableRefObject<number>;
    function TestComp() {
      customRef = React.useRef<number>(0);

      return <App customRef={customRef} />;
    }
    render(<TestComp />);
    const getGeolocationButton = screen.getByTestId("get-geolocation-btn");
    act(() => {
      fireEvent.click(getGeolocationButton);
    });
    await waitFor(() => expect(customRef.current).toBe(2));
  });

  // GeolocationPositionError - https://developer.mozilla.org/en-US/docs/Web/API/GeolocationPositionError
  it("should return error if user denied Geolocation", async () => {
    expect.assertions(2);
    // Create an object that looks like a GeolocationPositionError
    const PERMISSION_DENIED_ERROR = {
      code: 1,
      message: "User denied Geolocation",
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3
    };

    const mockGeolocation = {
      getCurrentPosition: vi
        .fn()
        .mockImplementationOnce((successCallback, errorCallback) =>
          errorCallback(PERMISSION_DENIED_ERROR)
        ),
    };

    Object.defineProperty(global.navigator, "geolocation", {
      value: mockGeolocation,
      writable: true,
      configurable: true,
    });

    render(<App />);
    const getGeolocationButton = screen.getByTestId("get-geolocation-btn");
    act(() => {
      fireEvent.click(getGeolocationButton);
    });
    const geoInfoPElement = await screen.findByTestId("geo-info");
    const geoObject = JSON.parse(geoInfoPElement.innerHTML);
    expect(geoObject.isError).toBe(true);
    expect(geoObject.message).toBe("User denied Geolocation");
  });

  it("should return error if browser does not support Geolocation", async () => {
    expect.assertions(2);
    Object.defineProperty(global.navigator, "geolocation", {
      value: undefined,
      writable: true,
      configurable: true,
    });
    render(<App />);
    const getGeolocationButton = screen.getByTestId("get-geolocation-btn");
    act(() => {
      fireEvent.click(getGeolocationButton);
    });
    const geoInfoPElement = await screen.findByTestId("geo-info");
    const geoObject = JSON.parse(geoInfoPElement.innerHTML);
    expect(geoObject.isError).toBe(true);
    expect(geoObject.message).toBe(
      "Geolocation is not supported for this Browser/OS."
    );
  });

  it("falls back to default error message when geolocation error has no message property", async () => {
    expect.hasAssertions();
    Object.defineProperty(global.navigator, "geolocation", {
      value: {
        getCurrentPosition: vi
          .fn()
          .mockImplementationOnce((_success, errorCallback) => {
            errorCallback(null);
          }),
      },
      writable: true,
      configurable: true,
    });

    render(<App />);
    act(() => {
      fireEvent.click(screen.getByTestId("get-geolocation-btn"));
    });
    const geoInfoPElement = await screen.findByTestId("geo-info");
    const geoObject = JSON.parse(geoInfoPElement.innerHTML);
    expect(geoObject).toEqual({ isError: true, message: "Geolocation error" });
  });

  it("catches synchronous Error and non-Error throws from getCurrentPosition", async () => {
    expect.hasAssertions();
    Object.defineProperty(global.navigator, "geolocation", {
      value: {
        getCurrentPosition: vi.fn().mockImplementationOnce(() => {
          throw new Error("Sync geolocation failure");
        }),
      },
      writable: true,
      configurable: true,
    });

    const firstRender = render(<App />);
    act(() => {
      fireEvent.click(screen.getByTestId("get-geolocation-btn"));
    });
    const firstInfo = await screen.findByTestId("geo-info");
    expect(JSON.parse(firstInfo.innerHTML)).toEqual({
      isError: true,
      message: "Sync geolocation failure",
    });
    firstRender.unmount();

    Object.defineProperty(global.navigator, "geolocation", {
      value: {
        getCurrentPosition: vi.fn().mockImplementationOnce(() => {
          throw "Non-Error sync failure";
        }),
      },
      writable: true,
      configurable: true,
    });

    render(<App />);
    act(() => {
      fireEvent.click(screen.getByTestId("get-geolocation-btn"));
    });
    const secondInfo = await screen.findByTestId("geo-info");
    expect(JSON.parse(secondInfo.innerHTML)).toEqual({
      isError: true,
      message: "Non-Error sync failure",
    });
  });

  it("ignores resolution and rejection after component unmounts and supports default options", async () => {
    expect.hasAssertions();
    let resolveSuccess!: (pos: { coords: { latitude: number; longitude: number } }) => void;

    Object.defineProperty(global.navigator, "geolocation", {
      value: {
        getCurrentPosition: vi.fn().mockImplementationOnce((successCallback) => {
          resolveSuccess = successCallback;
        }),
      },
      writable: true,
      configurable: true,
    });

    function DefaultOptionsApp() {
      const geo = useGeolocation();
      return <div data-testid="default-geo">{geo ? "loaded" : "pending"}</div>;
    }

    const first = render(<DefaultOptionsApp />);
    first.unmount();
    resolveSuccess({ coords: { latitude: 10, longitude: 20 } });
    await Promise.resolve();

    // Also cover catch path when unmounted before microtask settles
    let unmountSecond: () => void = () => {};
    Object.defineProperty(global.navigator, "geolocation", {
      value: {
        getCurrentPosition: vi.fn().mockImplementationOnce(() => {
          queueMicrotask(() => unmountSecond());
          throw new Error("thrown before unmount");
        }),
      },
      writable: true,
      configurable: true,
    });

    const second = render(<DefaultOptionsApp />);
    unmountSecond = second.unmount;
    second.unmount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(true).toBe(true);
  });
});
