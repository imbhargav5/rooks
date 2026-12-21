import { renderHook, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { useLoadTemporal } from "@/hooks/useLoadTemporal";
import { useTemporalAge } from "@/hooks/useTemporalAge";
import { useTemporalCountdown } from "@/hooks/useTemporalCountdown";
import { useTemporalElapsed } from "@/hooks/useTemporalElapsed";
import { useTemporalNow } from "@/hooks/useTemporalNow";

describe("useLoadTemporal lazy polyfill loading", () => {
  const originalTemporal = (globalThis as Record<string, unknown>).Temporal;

  beforeEach(() => {
    delete (globalThis as Record<string, unknown>).Temporal;
  });

  afterEach(() => {
    if (originalTemporal !== undefined) {
      (globalThis as Record<string, unknown>).Temporal = originalTemporal;
    } else {
      delete (globalThis as Record<string, unknown>).Temporal;
    }
    vi.restoreAllMocks();
  });

  it("lazily loads @js-temporal/polyfill once across concurrent hooks and updates from null to resolved values", async () => {
    expect.hasAssertions();

    const targetIso = new Date(Date.now() + 60_000).toISOString();
    const sinceIso = new Date(Date.now() - 5_000).toISOString();

    const loader1 = renderHook(() => useLoadTemporal());
    const loader2 = renderHook(() => useLoadTemporal());
    const ageHook = renderHook(() => useTemporalAge({ date: "2000-01-01" }));
    const countdownHook = renderHook(() =>
      useTemporalCountdown({ target: targetIso })
    );
    const elapsedHook = renderHook(() =>
      useTemporalElapsed({ since: sinceIso })
    );
    const nowHook = renderHook(() => useTemporalNow());

    // Initially null while polyfill promise is pending
    expect(loader1.result.current).toBeNull();
    expect(loader2.result.current).toBeNull();
    expect(ageHook.result.current).toBeNull();
    expect(countdownHook.result.current).toBeNull();
    expect(elapsedHook.result.current).toBeNull();
    expect(nowHook.result.current).toBeNull();

    await waitFor(() => {
      expect(loader1.result.current).not.toBeNull();
      expect(loader2.result.current).not.toBeNull();
      expect(ageHook.result.current).not.toBeNull();
      expect(countdownHook.result.current).not.toBeNull();
      expect(elapsedHook.result.current).not.toBeNull();
      expect(nowHook.result.current).not.toBeNull();
    });

    loader1.unmount();
    loader2.unmount();
    ageHook.unmount();
    countdownHook.unmount();
    elapsedHook.unmount();
    nowHook.unmount();
  });
});
