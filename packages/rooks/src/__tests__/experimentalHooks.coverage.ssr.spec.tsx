/**
 * @vitest-environment node
 */
import React from "react";
import { renderToString } from "react-dom/server";
import { useResponsive } from "@/hooks/useResponsive";
import { useTextSelection } from "@/hooks/useTextSelection";
import { useScript } from "@/hooks/useScript";
import { clearCache as clearFaviconCache } from "@/hooks/useSuspenseFavicon";

describe("Coverage SSR tests (node environment)", () => {
  it("renders useResponsive on the server using getServerSnapshot", () => {
    expect.hasAssertions();
    let snapshot: ReturnType<typeof useResponsive<"sm" | "md">> | null = null;

    function TestComponent() {
      snapshot = useResponsive(
        { sm: "(max-width: 640px)", md: "(min-width: 641px)" },
        { defaultValue: "sm" }
      );
      return <div>{snapshot.current}</div>;
    }

    const html = renderToString(<TestComponent />);
    expect(html).toContain("sm");
    expect(snapshot).toEqual({
      current: "sm",
      matches: { sm: false, md: false },
      isSupported: false,
    });
  });

  it("renders useTextSelection on the server using getServerSnapshot", () => {
    expect.hasAssertions();
    let state: ReturnType<typeof useTextSelection>[0] | null = null;

    function TestComponent() {
      const [selection] = useTextSelection();
      state = selection;
      return <div>{selection.text || "empty"}</div>;
    }

    const html = renderToString(<TestComponent />);
    expect(html).toContain("empty");
    expect(state).toEqual({
      text: "",
      rect: null,
      startOffset: 0,
      endOffset: 0,
      anchorNode: null,
      focusNode: null,
    });
  });

  it("safely runs useSuspenseFavicon clearCache in node where document is undefined", () => {
    expect.hasAssertions();
    expect(() => clearFaviconCache()).not.toThrow();
  });

  it("renders useScript safely on the server when document is undefined", () => {
    expect.hasAssertions();
    let scriptState: ReturnType<typeof useScript> | null = null;

    function TestComponent() {
      scriptState = useScript("https://cdn.example.com/ssr-script.js");
      return <div>{scriptState.status}</div>;
    }

    const html = renderToString(<TestComponent />);
    expect(html).toContain("idle");
    expect(scriptState).toEqual({
      status: "idle",
      error: null,
      script: null,
    });
  });
});
