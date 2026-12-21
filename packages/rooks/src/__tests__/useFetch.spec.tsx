import { vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { useFetch } from "../hooks/useFetch";

// Mock fetch globally
const mockFetch = vi.fn();
Object.defineProperty(global, 'fetch', {
    value: mockFetch,
    writable: true,
});

describe("useFetch", () => {
    beforeEach(() => {
        mockFetch.mockClear();
    });

    it("should be defined", () => {
        expect(useFetch).toBeDefined();
    });

    it("should return initial state", () => {
        const { result } = renderHook(() => useFetch("https://api.example.com/users/1"));

        expect(result.current.loading).toBe(false);
        expect(result.current.data).toBe(null);
        expect(result.current.error).toBe(null);
        expect(typeof result.current.startFetch).toBe("function");
    });

    it("should not fetch automatically on mount", () => {
        renderHook(() => useFetch("https://api.example.com/users/1"));

        expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should fetch when fetch function is called", async () => {
        const mockResponse = { name: "John Doe", email: "john@example.com" };
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const { result } = renderHook(() => useFetch<User>("https://api.example.com/users/1"));

        expect(result.current.loading).toBe(false);
        expect(result.current.data).toBe(null);

        // Call startFetch function
        await act(async () => {
            await result.current.startFetch();
        });

        expect(mockFetch).toHaveBeenCalledWith("https://api.example.com/users/1", expect.any(Object));
        expect(result.current.data).toEqual(mockResponse);
        expect(result.current.loading).toBe(false);
        expect(result.current.error).toBe(null);
    });

    it("should handle loading state during fetch", async () => {
        let resolvePromise: (value: any) => void;
        const promise = new Promise((resolve) => {
            resolvePromise = resolve;
        });

        mockFetch.mockReturnValueOnce(promise);

        const { result } = renderHook(() => useFetch("https://api.example.com/users/1"));

        // Start fetch
        let fetchPromise: Promise<void>;
        act(() => {
            fetchPromise = result.current.startFetch();
        });

        expect(result.current.loading).toBe(true);

        // Resolve the promise
        act(() => {
            resolvePromise!({
                ok: true,
                json: async () => ({ name: "John Doe" }),
            } as Response);
        });

        await act(async () => {
            await fetchPromise!;
        });

        expect(result.current.loading).toBe(false);
    });

    it("should handle HTTP errors", async () => {
        mockFetch.mockResolvedValueOnce({
            ok: false,
            status: 404,
            statusText: "Not Found",
        } as Response);

        const { result } = renderHook(() => useFetch("https://api.example.com/users/999"));

        await act(async () => {
            await result.current.startFetch();
        });

        expect(result.current.error).toBeInstanceOf(Error);
        expect(result.current.error?.message).toBe("HTTP 404: Not Found");
        expect((result.current.error as any).status).toBe(404);
        expect(result.current.data).toBe(null);
        expect(result.current.loading).toBe(false);
    });

    it("should handle network errors", async () => {
        const networkError = new Error("Network error");
        mockFetch.mockRejectedValueOnce(networkError);

        const { result } = renderHook(() => useFetch("https://api.example.com/users/1"));

        await act(async () => {
            await result.current.startFetch();
        });

        expect(result.current.error).toBe(networkError);
        expect(result.current.data).toBe(null);
        expect(result.current.loading).toBe(false);
    });

    it("should recover when AbortController construction fails", async () => {
        expect.hasAssertions();
        const descriptor = Object.getOwnPropertyDescriptor(
            globalThis,
            "AbortController"
        );
        const onError = vi.fn();

        Object.defineProperty(globalThis, "AbortController", {
            configurable: true,
            value: undefined,
        });

        try {
            const { result } = renderHook(() =>
                useFetch("https://api.example.com/users/1", { onError })
            );

            await act(async () => {
                await result.current.startFetch();
            });

            expect(mockFetch).not.toHaveBeenCalled();
            expect(result.current.error).toBeInstanceOf(TypeError);
            expect(onError).toHaveBeenCalledWith(result.current.error);
            expect(result.current.loading).toBe(false);
        } finally {
            if (descriptor) {
                Object.defineProperty(
                    globalThis,
                    "AbortController",
                    descriptor
                );
            }
        }
    });

    it("should preserve AbortError reporting while the hook is mounted", async () => {
        expect.hasAssertions();
        const abortError = new DOMException("Request aborted", "AbortError");
        const onError = vi.fn();
        mockFetch.mockRejectedValueOnce(abortError);

        const { result } = renderHook(() =>
            useFetch("https://api.example.com/users/1", { onError })
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(result.current.error?.message).toContain("Request aborted");
        expect(onError).toHaveBeenCalledWith(result.current.error);
        expect(result.current.loading).toBe(false);
    });

    it("should call onFetch callback when fetch starts", async () => {
        const mockResponse = { name: "John Doe" };
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const onFetch = vi.fn();
        const { result } = renderHook(() =>
            useFetch("https://api.example.com/users/1", { onFetch })
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(onFetch).toHaveBeenCalledTimes(1);
    });

    it("should call onSuccess callback when fetch succeeds", async () => {
        const mockResponse = { name: "John Doe", email: "john@example.com" };
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);

        const onSuccess = vi.fn();
        const { result } = renderHook(() =>
            useFetch<User>("https://api.example.com/users/1", { onSuccess })
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(onSuccess).toHaveBeenCalledTimes(1);
        expect(onSuccess).toHaveBeenCalledWith(mockResponse);
    });

    it("keeps untyped onSuccess callbacks compatible without a response generic", async () => {
        expect.hasAssertions();
        const mockResponse = { name: "John Doe" };
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        } as Response);
        const onSuccess = vi.fn((data) => data.name);

        const { result } = renderHook(() =>
            useFetch("https://api.example.com/users/1", { onSuccess })
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(onSuccess).toHaveReturnedWith("John Doe");
    });

    it("should call onError callback when fetch fails", async () => {
        const networkError = new Error("Network error");
        mockFetch.mockRejectedValueOnce(networkError);

        const onError = vi.fn();
        const { result } = renderHook(() =>
            useFetch("https://api.example.com/users/1", { onError })
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(onError).toHaveBeenCalledTimes(1);
        expect(onError).toHaveBeenCalledWith(networkError);
    });

    it("should call onError callback for HTTP errors", async () => {
        mockFetch.mockResolvedValueOnce({
            ok: false,
            status: 500,
            statusText: "Internal Server Error",
        } as Response);

        const onError = vi.fn();
        const { result } = renderHook(() =>
            useFetch("https://api.example.com/users/1", { onError })
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(onError).toHaveBeenCalledTimes(1);
        expect(onError).toHaveBeenCalledWith(expect.objectContaining({
            message: "HTTP 500: Internal Server Error",
            status: 500,
            statusText: "Internal Server Error"
        }));
    });

    it("should not call callbacks if component is unmounted", async () => {
        let resolvePromise: (value: any) => void;
        const promise = new Promise((resolve) => {
            resolvePromise = resolve;
        });

        mockFetch.mockReturnValueOnce(promise);

        const onSuccess = vi.fn();
        const onError = vi.fn();
        const onFetch = vi.fn();

        const { result, unmount } = renderHook(() =>
            useFetch("https://api.example.com/users/1", { onSuccess, onError, onFetch })
        );

        // Start fetch
        let fetchPromise: Promise<void>;
        act(() => {
            fetchPromise = result.current.startFetch();
        });

        expect(onFetch).toHaveBeenCalledTimes(1);

        // Unmount component before resolving
        unmount();

        // Resolve the promise after unmount
        act(() => {
            resolvePromise!({
                ok: true,
                json: async () => ({ name: "John Doe" }),
            } as Response);
        });

        // Wait for the promise to resolve
        await act(async () => {
            try {
                await fetchPromise!;
            } catch (e) {
                // Ignore any errors from unmounted component
            }
        });

        // Callbacks should not be called after unmount
        expect(onSuccess).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
    });

    it("should keep startFetch tied to the render options it was created with", async () => {
        const firstOnSuccess = vi.fn();
        const latestOnSuccess = vi.fn();
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ name: "First" }),
        } as Response);

        const { result, rerender } = renderHook(
            ({ onSuccess }) =>
                useFetch<{ name: string }>("https://api.example.com/user", {
                    headers: { "X-Render": "inline" },
                    onSuccess,
                }),
            { initialProps: { onSuccess: firstOnSuccess } }
        );
        const initialStartFetch = result.current.startFetch;

        rerender({ onSuccess: latestOnSuccess });

        expect(result.current.startFetch).not.toBe(initialStartFetch);

        await act(async () => {
            await initialStartFetch();
        });

        expect(firstOnSuccess).toHaveBeenCalledWith({ name: "First" });
        expect(latestOnSuccess).not.toHaveBeenCalled();
    });

    it("should allow overlapping requests to complete", async () => {
        let resolveFirst!: (response: Response) => void;
        let resolveSecond!: (response: Response) => void;
        let firstSignal: AbortSignal | undefined;
        let secondSignal: AbortSignal | undefined;

        mockFetch
            .mockImplementationOnce((_url: string, init: RequestInit) => {
                firstSignal = init.signal ?? undefined;
                return new Promise<Response>((resolve) => {
                    resolveFirst = resolve;
                });
            })
            .mockImplementationOnce((_url: string, init: RequestInit) => {
                secondSignal = init.signal ?? undefined;
                return new Promise<Response>((resolve) => {
                    resolveSecond = resolve;
                });
            });

        const { result } = renderHook(() =>
            useFetch<{ request: number }>("https://api.example.com/user")
        );
        let firstRequest!: Promise<void>;
        let secondRequest!: Promise<void>;

        act(() => {
            firstRequest = result.current.startFetch();
            secondRequest = result.current.startFetch();
        });

        expect(firstSignal?.aborted).toBe(false);
        expect(secondSignal?.aborted).toBe(false);

        await act(async () => {
            resolveSecond({
                ok: true,
                json: async () => ({ request: 2 }),
            } as Response);
            await secondRequest;
        });
        expect(result.current.data).toEqual({ request: 2 });

        await act(async () => {
            resolveFirst({
                ok: true,
                json: async () => ({ request: 1 }),
            } as Response);
            await firstRequest;
        });

        expect(result.current.data).toEqual({ request: 1 });
        expect(result.current.error).toBeNull();
        expect(result.current.loading).toBe(false);
    });

    it("should abort the active request on unmount", async () => {
        let resolveRequest!: (response: Response) => void;
        let signal: AbortSignal | undefined;
        mockFetch.mockImplementationOnce((_url: string, init: RequestInit) => {
            signal = init.signal ?? undefined;
            return new Promise<Response>((resolve) => {
                resolveRequest = resolve;
            });
        });

        const onSuccess = vi.fn();
        const { result, unmount } = renderHook(() =>
            useFetch("https://api.example.com/user", { onSuccess })
        );
        let request!: Promise<void>;

        act(() => {
            request = result.current.startFetch();
        });
        unmount();

        expect(signal?.aborted).toBe(true);

        await act(async () => {
            resolveRequest({
                ok: true,
                json: async () => ({ ignored: true }),
            } as Response);
            await request;
        });
        expect(onSuccess).not.toHaveBeenCalled();
    });

    it("should remain usable during StrictMode effect replay", async () => {
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => ({ ready: true }),
        } as Response);

        const { result } = renderHook(
            () => useFetch<{ ready: boolean }>("https://api.example.com/user"),
            { wrapper: StrictMode }
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(result.current.data).toEqual({ ready: true });
    });

    it("should isolate requests started by StrictMode mount-effect replay", async () => {
        expect.hasAssertions();
        let resolveLiveRequest!: (response: Response) => void;
        const stableOptions = {};

        mockFetch
            .mockImplementationOnce((_url: string, init: RequestInit) => {
                return new Promise<Response>((_resolve, reject) => {
                    init.signal?.addEventListener("abort", () => {
                        reject(new DOMException("Request aborted", "AbortError"));
                    });
                });
            })
            .mockImplementationOnce(() => {
                return new Promise<Response>((resolve) => {
                    resolveLiveRequest = resolve;
                });
            });

        const { result } = renderHook(
            () => {
                const request = useFetch<{ generation: number }>(
                    "https://api.example.com/strict-replay",
                    stableOptions
                );
                const { startFetch } = request;
                useEffect(() => {
                    void startFetch();
                }, [startFetch]);
                return request;
            },
            { wrapper: StrictMode }
        );

        await act(async () => {
            await Promise.resolve();
        });

        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect(result.current.loading).toBe(true);
        expect(result.current.error).toBeNull();

        await act(async () => {
            resolveLiveRequest({
                ok: true,
                json: async () => ({ generation: 2 }),
            } as Response);
            await Promise.resolve();
        });

        expect(result.current.data).toEqual({ generation: 2 });
        expect(result.current.loading).toBe(false);
        expect(result.current.error).toBeNull();
    });

    it("should bail out when startFetch is called after unmount", async () => {
        const { result, unmount } = renderHook(() =>
            useFetch("https://api.example.com/after-unmount")
        );
        const staleStartFetch = result.current.startFetch;
        unmount();

        await act(async () => {
            await staleStartFetch();
        });

        expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should abort before starting fetch if onFetch unmounts the component", async () => {
        let unmountRef: () => void = () => {};
        const onFetch = vi.fn(() => {
            unmountRef();
        });

        const { result, unmount } = renderHook(() =>
            useFetch("https://api.example.com/unmount-in-onfetch", { onFetch })
        );
        unmountRef = unmount;

        await act(async () => {
            await result.current.startFetch();
        });

        expect(onFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should wrap non-Error rejections in an Error instance", async () => {
        const onError = vi.fn();
        mockFetch.mockRejectedValueOnce("network string failure");

        const { result } = renderHook(() =>
            useFetch("https://api.example.com/non-error", { onError })
        );

        await act(async () => {
            await result.current.startFetch();
        });

        expect(result.current.error).toBeInstanceOf(Error);
        expect(result.current.error?.message).toBe("network string failure");
        expect(onError).toHaveBeenCalledWith(expect.any(Error));
    });

});

interface User {
    name: string;
    email: string;
}
