import { vi } from "vitest";
/**
 */
import React, { Suspense } from "react";
import {
    render,
    screen,
    act,
    fireEvent,
    cleanup
} from "@testing-library/react";
import { flushUntil } from "./testUtils/flushUntil";
import { useSuspenseIndexedDBState, clearCache } from "@/hooks/useSuspenseIndexedDBState";

// Mock IndexedDB for testing
import "fake-indexeddb/auto";

// Polyfill for structuredClone
if (typeof global.structuredClone === "undefined") {
    global.structuredClone = (obj: unknown) => JSON.parse(JSON.stringify(obj));
}

// Mock BroadcastChannel for testing
if (typeof global.BroadcastChannel === "undefined") {
    global.BroadcastChannel = class MockBroadcastChannel implements BroadcastChannel {
        name: string;
        onmessage: ((event: MessageEvent) => void) | null = null;
        onmessageerror: ((event: MessageEvent) => void) | null = null;

        constructor(name: string) {
            this.name = name;
        }

        postMessage(_message: unknown) {
            // Mock implementation - no cross-tab sync in tests
        }

        addEventListener(_type: string, _listener: EventListener) {
            // Mock implementation
        }

        removeEventListener(_type: string, _listener: EventListener) {
            // Mock implementation
        }

        dispatchEvent(_event: Event): boolean {
            // Mock implementation
            return true;
        }

        close() {
            // Mock implementation
        }
    };
}

// Mock console methods to reduce test noise
beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(() => { });
    vi.spyOn(console, 'warn').mockImplementation(() => { });
});

afterAll(() => {
    (console.error as vi.Mock).mockRestore();
    (console.warn as vi.Mock).mockRestore();
});

// Test component that uses the hook
function TestComponent<T>({
    storageKey,
    initializer,
    testId = "test",
    config
}: {
    storageKey: string;
    initializer: (value: unknown) => T;
    testId?: string;
    config?: { dbName?: string; storeName?: string; version?: number };
}) {
    const [value, { getItem, setItem, deleteItem }] = useSuspenseIndexedDBState(
        storageKey,
        initializer,
        config
    );

    return (
        <div>
            <div data-testid={`${testId}-value`}>{JSON.stringify(value)}</div>
            <button
                data-testid={`${testId}-get`}
                onClick={() => {
                    const currentValue = getItem();
                    // Show current value in a separate element for testing
                    const display = document.querySelector(`[data-testid="${testId}-get-result"]`) as HTMLElement;
                    if (display) {
                        display.textContent = JSON.stringify(currentValue);
                    }
                }}
            >
                Get Item
            </button>
            <button
                data-testid={`${testId}-set`}
                onClick={async () => {
                    try {
                        await setItem("new-value" as T);
                    } catch (error) {
                        console.error("Set item error:", error);
                    }
                }}
            >
                Set Item
            </button>
            <button
                data-testid={`${testId}-delete`}
                onClick={async () => {
                    try {
                        await deleteItem();
                    } catch (error) {
                        console.error("Delete item error:", error);
                    }
                }}
            >
                Delete Item
            </button>
            <div data-testid={`${testId}-get-result`}></div>
        </div>
    );
}

// Component for testing number type
function NumberTestComponent({ storageKey }: { storageKey: string }) {
    const [count, { setItem }] = useSuspenseIndexedDBState(
        storageKey,
        (value) => (typeof value === "number" ? value : 0)
    );

    return (
        <div>
            <div data-testid="count">{count}</div>
            <button
                data-testid="increment"
                onClick={() => setItem(count + 1)}
            >
                Increment
            </button>
        </div>
    );
}

// Component for testing object type
interface User {
    id: number;
    name: string;
    email: string;
}

function ObjectTestComponent({ storageKey }: { storageKey: string }) {
    const [user, { setItem }] = useSuspenseIndexedDBState(
        storageKey,
        (value): User => {
            if (value && typeof value === "object" && "id" in value) {
                return value as User;
            }
            return { id: 0, name: "Guest", email: "" };
        }
    );

    return (
        <div>
            <div data-testid="user-name">{user.name}</div>
            <div data-testid="user-email">{user.email}</div>
            <button
                data-testid="update-user"
                onClick={() => setItem({ id: 123, name: "John Doe", email: "john@example.com" })}
            >
                Update User
            </button>
        </div>
    );
}

// Wrapper with Suspense and Error Boundary
function SuspenseWrapper({
    children,
    fallback = "Loading..."
}: {
    children: React.ReactNode;
    fallback?: string;
}) {
    return (
        <ErrorBoundary>
            <Suspense fallback={<div data-testid="loading">{fallback}</div>}>
                {children}
            </Suspense>
        </ErrorBoundary>
    );
}

class ErrorBoundary extends React.Component<
    { children: React.ReactNode },
    { hasError: boolean; error?: Error }
> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(error: Error) {
        return { hasError: true, error };
    }

    render() {
        if (this.state.hasError) {
            return <div data-testid="error">Error: {this.state.error?.message}</div>;
        }

        return this.props.children;
    }
}

describe("useSuspenseIndexedDBState", () => {
    beforeEach(async () => {
        // Clear IndexedDB between tests
        if (typeof indexedDB !== "undefined") {
            const dbs = await indexedDB.databases();
            await Promise.all(
                dbs.map(db => {
                    if (db.name) {
                        return new Promise<void>((resolve) => {
                            const deleteReq = indexedDB.deleteDatabase(db.name!);
                            deleteReq.onsuccess = () => resolve();
                            deleteReq.onerror = () => resolve(); // Continue even if deletion fails
                        });
                    }
                    return Promise.resolve();
                })
            );
        }
        clearCache(); // Clear the hook's internal cache
    });

    afterEach(() => {
        cleanup();
        clearCache();
    });

    it("should be defined", () => {
        expect.hasAssertions();
        expect(useSuspenseIndexedDBState).toBeDefined();
    });

    it("should suspend during initialization", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-suspend"
                    initializer={(value) => value || "initial-value"}
                />
            </SuspenseWrapper>
        );

        // Initially should show loading state
        expect(screen.getByTestId("loading")).toBeInTheDocument();

        // Wait for component to load
        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("test-value").textContent).toBe('"initial-value"');
    });

    it("should initialize with default value when IndexedDB is empty", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-empty"
                    initializer={(value) => value || "default-value"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("test-value").textContent).toBe('"default-value"');
    });

    it("should initialize with existing value from IndexedDB", async () => {
        expect.hasAssertions();

        // Test by setting a value first, then remounting
        const { unmount } = render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-existing"
                    initializer={(value) => value || "default-value"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        // Set a value
        await act(async () => {
            fireEvent.click(screen.getByTestId("test-set"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("test-value").textContent).toBe('"new-value"');
        });

        // Unmount and remount to test persistence
        unmount();
        clearCache(); // Clear cache to force re-initialization

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-existing"
                    initializer={(value) => value || "default-value"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        // Should initialize with the persisted value
        expect(screen.getByTestId("test-value").textContent).toBe('"new-value"');
    });

    it("should work with number types", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <NumberTestComponent storageKey="test-number" />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("count")).toBeInTheDocument();
        });

        expect(screen.getByTestId("count").textContent).toBe("0");

        // Increment the counter
        await act(async () => {
            fireEvent.click(screen.getByTestId("increment"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("count").textContent).toBe("1");
        });
    });

    it("should work with object types", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <ObjectTestComponent storageKey="test-object" />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("user-name")).toBeInTheDocument();
        });

        expect(screen.getByTestId("user-name").textContent).toBe("Guest");
        expect(screen.getByTestId("user-email").textContent).toBe("");

        // Update the user
        await act(async () => {
            fireEvent.click(screen.getByTestId("update-user"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("user-name").textContent).toBe("John Doe");
            expect(screen.getByTestId("user-email").textContent).toBe("john@example.com");
        });
    });

    it("should provide working getItem method", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-get-item"
                    initializer={(value) => value || "initial-value"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        // Click get item button
        await act(async () => {
            fireEvent.click(screen.getByTestId("test-get"));
        });

        // Check that getItem result is displayed
        expect(screen.getByTestId("test-get-result").textContent).toBe('"initial-value"');
    });

    it("should update state when setItem is called", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-set-item"
                    initializer={(value) => value || "initial"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("test-value").textContent).toBe('"initial"');

        // Set new value
        await act(async () => {
            fireEvent.click(screen.getByTestId("test-set"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("test-value").textContent).toBe('"new-value"');
        });
    });

    it("should reset to initial value when deleteItem is called", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-delete-item"
                    initializer={(value) => value || "default"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        // Set a value first
        await act(async () => {
            fireEvent.click(screen.getByTestId("test-set"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("test-value").textContent).toBe('"new-value"');
        });

        // Delete the value
        await act(async () => {
            fireEvent.click(screen.getByTestId("test-delete"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("test-value").textContent).toBe('"default"');
        });
    });

    it("should handle initializer errors and show error boundary", async () => {
        expect.hasAssertions();

        const errorInitializer = () => {
            throw new Error("Initializer error");
        };

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-error"
                    initializer={errorInitializer}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("error")).toBeInTheDocument();
        });

        expect(screen.getByTestId("error").textContent).toContain("Initializer error");
    });

    it("should not conflict with different keys", async () => {
        expect.hasAssertions();

        render(
            <SuspenseWrapper>
                <div>
                    <NumberTestComponent storageKey="counter-1" />
                    <div data-testid="separator">---</div>
                    <TestComponent
                        storageKey="counter-2"
                        testId="second"
                        initializer={() => 100}
                    />
                </div>
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("count")).toBeInTheDocument();
            expect(screen.getByTestId("second-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("count").textContent).toBe("0");
        expect(screen.getByTestId("second-value").textContent).toBe("100");

        // Increment the first component
        await act(async () => {
            fireEvent.click(screen.getByTestId("increment"));
        });

        await flushUntil(() => {
            // Only the first should change
            expect(screen.getByTestId("count").textContent).toBe("1");
            expect(screen.getByTestId("second-value").textContent).toBe("100");
        });
    });

    it("should use cached result on subsequent renders with same key", async () => {
        expect.hasAssertions();

        const { unmount } = render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-cache"
                    initializer={(value) => value || "cached-value"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("test-value").textContent).toBe('"cached-value"');

        // Unmount and render again
        unmount();

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="test-cache"
                    initializer={(value) => value || "cached-value"}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        // Should use cached result without suspending
        expect(screen.getByTestId("test-value").textContent).toBe('"cached-value"');
    });

    it("should work with custom database configuration", async () => {
        expect.hasAssertions();

        const customConfig = {
            dbName: "custom-db",
            storeName: "custom-store",
            version: 2
        };

        render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="custom-test"
                    initializer={(value) => value || "custom-value"}
                    config={customConfig}
                />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("test-value").textContent).toBe('"custom-value"');

        // Test that it actually uses the custom database
        await act(async () => {
            fireEvent.click(screen.getByTestId("test-set"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("test-value").textContent).toBe('"new-value"');
        });
    });

    it("should handle complex objects with nested data", async () => {
        expect.hasAssertions();

        interface ComplexData {
            user: { id: number; name: string };
            settings: { theme: string; notifications: boolean };
            items: string[];
        }

        const initialComplexData: ComplexData = {
            user: { id: 1, name: "Test User" },
            settings: { theme: "dark", notifications: true },
            items: ["item1", "item2"]
        };

        function ComplexTestComponent() {
            const [data, { setItem }] = useSuspenseIndexedDBState(
                "complex-data",
                (value): ComplexData => {
                    if (value && typeof value === 'object' && 'user' in value) {
                        return value as ComplexData;
                    }
                    return initialComplexData;
                }
            );

            return (
                <div>
                    <div data-testid="user-id">{data.user.id}</div>
                    <div data-testid="user-name">{data.user.name}</div>
                    <div data-testid="theme">{data.settings.theme}</div>
                    <div data-testid="items-count">{data.items.length}</div>
                    <button
                        data-testid="update-complex"
                        onClick={() => setItem({
                            ...data,
                            user: { ...data.user, name: "Updated User" },
                            items: [...data.items, "item3"]
                        })}
                    >
                        Update Complex Data
                    </button>
                </div>
            );
        }

        render(
            <SuspenseWrapper>
                <ComplexTestComponent />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("user-id")).toBeInTheDocument();
        });

        expect(screen.getByTestId("user-id").textContent).toBe("1");
        expect(screen.getByTestId("user-name").textContent).toBe("Test User");
        expect(screen.getByTestId("theme").textContent).toBe("dark");
        expect(screen.getByTestId("items-count").textContent).toBe("2");

        // Update complex data
        await act(async () => {
            fireEvent.click(screen.getByTestId("update-complex"));
        });

        await flushUntil(() => {
            expect(screen.getByTestId("user-name").textContent).toBe("Updated User");
            expect(screen.getByTestId("items-count").textContent).toBe("3");
        });
    });

    it("should handle broadcast channel messages correctly", async () => {
        expect.hasAssertions();

        // Create a working BroadcastChannel implementation for testing
        const channels: Map<string, MockBroadcastChannel[]> = new Map();

        class MockBroadcastChannel implements BroadcastChannel {
            name: string;
            onmessage: ((event: MessageEvent) => void) | null = null;
            onmessageerror: ((event: MessageEvent) => void) | null = null;
            private listeners: EventListener[] = [];

            constructor(name: string) {
                this.name = name;
                if (!channels.has(name)) {
                    channels.set(name, []);
                }
                channels.get(name)!.push(this);
            }

            postMessage(message: unknown) {
                const channelInstances = channels.get(this.name) || [];
                // Simulate async message delivery
                setTimeout(() => {
                    channelInstances.forEach(instance => {
                        if (instance !== this) { // Don't send to self
                            const event = new MessageEvent('message', { data: message });
                            instance.listeners.forEach(listener => {
                                listener(event);
                            });
                            if (instance.onmessage) {
                                instance.onmessage(event);
                            }
                        }
                    });
                }, 0);
            }

            addEventListener(type: string, listener: EventListener) {
                if (type === 'message') {
                    this.listeners.push(listener);
                }
            }

            removeEventListener(type: string, listener: EventListener) {
                if (type === 'message') {
                    const index = this.listeners.indexOf(listener);
                    if (index > -1) {
                        this.listeners.splice(index, 1);
                    }
                }
            }

            dispatchEvent(_event: Event): boolean {
                return true;
            }

            close() {
                const channelInstances = channels.get(this.name);
                if (channelInstances) {
                    const index = channelInstances.indexOf(this);
                    if (index > -1) {
                        channelInstances.splice(index, 1);
                    }
                }
            }
        }

        // Temporarily replace the global BroadcastChannel
        const originalBroadcastChannel = global.BroadcastChannel;
        global.BroadcastChannel = MockBroadcastChannel as any;

        let testChannel: MockBroadcastChannel | null = null;
        testChannel = new MockBroadcastChannel("rooks-indexeddb-rooks-db-state");

        const TestBroadcastComponent = () => {
            const [value, { setItem }] = useSuspenseIndexedDBState(
                "broadcast-test",
                (current) => current || "initial"
            );

            return (
                <div>
                    <div data-testid="broadcast-value">{JSON.stringify(value)}</div>
                    <button
                        data-testid="set-broadcast-value"
                        onClick={() => setItem("local-update")}
                    >
                        Set Value
                    </button>
                </div>
            );
        };

        render(
            <SuspenseWrapper>
                <TestBroadcastComponent />
            </SuspenseWrapper>
        );

        // Wait for component to load
        await flushUntil(() => {
            expect(screen.getByTestId("broadcast-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("broadcast-value").textContent).toBe('"initial"');

        // Simulate broadcast message from another tab
        if (testChannel) {
            await act(async () => {
                testChannel.postMessage({
                    type: 'SET',
                    key: 'broadcast-test',
                    value: 'broadcast-update',
                    dbName: 'rooks-db',
                    storeName: 'state'
                });
            });

            // Value should be updated from broadcast message
            await flushUntil(() => {
                expect(screen.getByTestId("broadcast-value").textContent).toBe('"broadcast-update"');
            });

            // Test DELETE broadcast message
            await act(async () => {
                testChannel.postMessage({
                    type: 'DELETE',
                    key: 'broadcast-test',
                    dbName: 'rooks-db',
                    storeName: 'state'
                });
            });

            // Value should be reset to initial value
            await flushUntil(() => {
                expect(screen.getByTestId("broadcast-value").textContent).toBe('"initial"');
            });

            testChannel.close();
        }

        // Restore original BroadcastChannel
        global.BroadcastChannel = originalBroadcastChannel;
    });

    it("should not respond to broadcast messages for different keys/databases", async () => {
        expect.hasAssertions();

        // Create a working BroadcastChannel implementation for testing
        const channels: Map<string, MockBroadcastChannel[]> = new Map();

        class MockBroadcastChannel implements BroadcastChannel {
            name: string;
            onmessage: ((event: MessageEvent) => void) | null = null;
            onmessageerror: ((event: MessageEvent) => void) | null = null;
            private listeners: EventListener[] = [];

            constructor(name: string) {
                this.name = name;
                if (!channels.has(name)) {
                    channels.set(name, []);
                }
                channels.get(name)!.push(this);
            }

            postMessage(message: unknown) {
                const channelInstances = channels.get(this.name) || [];
                setTimeout(() => {
                    channelInstances.forEach(instance => {
                        if (instance !== this) {
                            const event = new MessageEvent('message', { data: message });
                            instance.listeners.forEach(listener => {
                                listener(event);
                            });
                            if (instance.onmessage) {
                                instance.onmessage(event);
                            }
                        }
                    });
                }, 0);
            }

            addEventListener(type: string, listener: EventListener) {
                if (type === 'message') {
                    this.listeners.push(listener);
                }
            }

            removeEventListener(type: string, listener: EventListener) {
                if (type === 'message') {
                    const index = this.listeners.indexOf(listener);
                    if (index > -1) {
                        this.listeners.splice(index, 1);
                    }
                }
            }

            dispatchEvent(_event: Event): boolean {
                return true;
            }

            close() {
                const channelInstances = channels.get(this.name);
                if (channelInstances) {
                    const index = channelInstances.indexOf(this);
                    if (index > -1) {
                        channelInstances.splice(index, 1);
                    }
                }
            }
        }

        // Temporarily replace the global BroadcastChannel
        const originalBroadcastChannel = global.BroadcastChannel;
        global.BroadcastChannel = MockBroadcastChannel as any;

        let testChannel: MockBroadcastChannel | null = null;
        testChannel = new MockBroadcastChannel("rooks-indexeddb-rooks-db-state");

        const TestBroadcastComponent = () => {
            const [value] = useSuspenseIndexedDBState(
                "specific-key",
                (current) => current || "original"
            );

            return <div data-testid="specific-value">{JSON.stringify(value)}</div>;
        };

        render(
            <SuspenseWrapper>
                <TestBroadcastComponent />
            </SuspenseWrapper>
        );

        await flushUntil(() => {
            expect(screen.getByTestId("specific-value")).toBeInTheDocument();
        });

        expect(screen.getByTestId("specific-value").textContent).toBe('"original"');

        if (testChannel) {
            // Send message for different key - should not affect our component
            await act(async () => {
                testChannel.postMessage({
                    type: 'SET',
                    key: 'different-key',
                    value: 'should-not-update',
                    dbName: 'rooks-db',
                    storeName: 'state'
                });
                await new Promise(resolve => setTimeout(resolve, 0));
            });

            // Value should remain unchanged
            expect(screen.getByTestId("specific-value").textContent).toBe('"original"');

            // Send message for different database - should not affect our component
            await act(async () => {
                testChannel.postMessage({
                    type: 'SET',
                    key: 'specific-key',
                    value: 'should-not-update',
                    dbName: 'different-db',
                    storeName: 'state'
                });
                await new Promise(resolve => setTimeout(resolve, 0));
            });

            // Value should remain unchanged
            expect(screen.getByTestId("specific-value").textContent).toBe('"original"');

            testChannel.close();
        }

        // Restore original BroadcastChannel
        global.BroadcastChannel = originalBroadcastChannel;
    });

    it("covers clearCache(key), cache eviction while pending, non-Error initializer throws, and IndexedDB error paths", async () => {
        expect.hasAssertions();

        // 1. clearCache(specificKey) while pending (resolve & reject)
        const pendingOk = render(
            <SuspenseWrapper>
                <TestComponent storageKey="evict-idb-ok" initializer={() => "ok"} />
            </SuspenseWrapper>
        );
        clearCache("rooks-db:state:evict-idb-ok:1");
        await act(async () => {
            await new Promise((r) => setTimeout(r, 30));
        });
        pendingOk.unmount();

        const pendingErr = render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="evict-idb-err"
                    initializer={() => {
                        throw "non-error-idb-throw";
                    }}
                />
            </SuspenseWrapper>
        );
        clearCache("rooks-db:state:evict-idb-err:1");
        await act(async () => {
            await new Promise((r) => setTimeout(r, 30));
        });
        pendingErr.unmount();

        // 2. Existing object store during onupgradeneeded (version bump on existing DB)
        const upgrade1 = render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="upg-key"
                    initializer={() => "v1"}
                    config={{ dbName: "upgrade-test-db", storeName: "s", version: 1 }}
                />
            </SuspenseWrapper>
        );
        await flushUntil(() => {
            expect(screen.getByTestId("test-value")).toBeInTheDocument();
        });
        upgrade1.unmount();

        const upgrade2 = render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="upg-key"
                    initializer={() => "v2"}
                    config={{ dbName: "upgrade-test-db", storeName: "s", version: 2 }}
                />
            </SuspenseWrapper>
        );
        await flushUntil(() => {
            expect(screen.getByTestId("test-value").textContent).toBe('"v2"');
        });
        upgrade2.unmount();

        // 3. openDatabase request.onerror -> getValueFromIndexedDB catches and returns null
        const originalOpen = indexedDB.open.bind(indexedDB);
        const openSpy = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
            const req: any = { error: new Error("open failed") };
            setTimeout(() => req.onerror?.(), 0);
            return req;
        });
        const openErrRender = render(
            <SuspenseWrapper>
                <TestComponent
                    storageKey="open-err-key"
                    initializer={(v) => (v === null ? "open-fallback" : String(v))}
                />
            </SuspenseWrapper>
        );
        await flushUntil(() => {
            expect(screen.getByTestId("test-value").textContent).toBe('"open-fallback"');
        });
        openErrRender.unmount();
        openSpy.mockRestore();

        // 4. store.get request.onerror -> rejects createInitializationPromise -> ErrorBoundary
        const getErrSpy = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
            const fakeReq: any = {};
            const fakeDb: any = {
                close: vi.fn(),
                transaction: () => ({
                    oncomplete: null,
                    objectStore: () => ({
                        get: () => {
                            const getReq: any = { error: new Error("get failed") };
                            setTimeout(() => getReq.onerror?.(), 0);
                            return getReq;
                        },
                    }),
                }),
            };
            fakeReq.result = fakeDb;
            setTimeout(() => fakeReq.onsuccess?.(), 0);
            return fakeReq;
        });
        const getErrRender = render(
            <SuspenseWrapper>
                <TestComponent storageKey="get-err-key" initializer={(v) => String(v)} />
            </SuspenseWrapper>
        );
        await flushUntil(() => {
            expect(screen.getByTestId("error")).toBeInTheDocument();
        });
        expect(screen.getByTestId("error").textContent).toContain("get failed");
        getErrRender.unmount();
        getErrSpy.mockRestore();

        // 5. store.put & store.delete request.onerror + BroadcastChannel edge cases
        let capturedChannel: any = null;
        const originalBC = global.BroadcastChannel;

        class EdgeBroadcastChannel {
            name: string;
            onmessage: ((event: MessageEvent) => void) | null = null;
            onmessageerror: ((event: MessageEvent) => void) | null = null;
            listeners: Record<string, EventListener[]> = { message: [], messageerror: [] };

            constructor(name: string) {
                this.name = name;
                capturedChannel = this;
            }
            postMessage() {}
            addEventListener(type: string, listener: EventListener) {
                if (!this.listeners[type]) this.listeners[type] = [];
                this.listeners[type].push(listener);
            }
            removeEventListener(type: string, listener: EventListener) {
                if (this.listeners[type]) {
                    this.listeners[type] = this.listeners[type].filter((l) => l !== listener);
                }
            }
            dispatchEvent() {
                return true;
            }
            close() {}
            emit(type: "message" | "messageerror", data?: unknown) {
                const event = new MessageEvent(type, { data });
                for (const l of this.listeners[type] || []) l(event);
                if (type === "message" && this.onmessage) this.onmessage(event);
                if (type === "messageerror" && this.onmessageerror) this.onmessageerror(event);
            }
        }

        global.BroadcastChannel = EdgeBroadcastChannel as any;
        try {
            let throwOnDeleteInit = false;
            const errOpsRender = render(
                <SuspenseWrapper>
                    <TestComponent
                        storageKey="ops-err-key"
                        initializer={(v) => {
                            if (throwOnDeleteInit) {
                                throw new Error("broadcast delete init fail");
                            }
                            return (v as string) || "init";
                        }}
                    />
                </SuspenseWrapper>
            );

            await flushUntil(() => {
                expect(screen.getByTestId("test-value").textContent).toBe('"init"');
            });

            // Put error
            const putErrSpy = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
                const fakeReq: any = {};
                fakeReq.result = {
                    close: vi.fn(),
                    transaction: () => ({
                        oncomplete: null,
                        objectStore: () => ({
                            put: () => {
                                const putReq: any = { error: new Error("put failed") };
                                setTimeout(() => putReq.onerror?.(), 0);
                                return putReq;
                            },
                        }),
                    }),
                };
                setTimeout(() => fakeReq.onsuccess?.(), 0);
                return fakeReq;
            });
            await act(async () => {
                fireEvent.click(screen.getByTestId("test-set"));
                await new Promise((r) => setTimeout(r, 20));
            });
            putErrSpy.mockRestore();

            // Delete error
            const delErrSpy = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
                const fakeReq: any = {};
                fakeReq.result = {
                    close: vi.fn(),
                    transaction: () => ({
                        oncomplete: null,
                        objectStore: () => ({
                            delete: () => {
                                const delReq: any = { error: new Error("delete failed") };
                                setTimeout(() => delReq.onerror?.(), 0);
                                return delReq;
                            },
                        }),
                    }),
                };
                setTimeout(() => fakeReq.onsuccess?.(), 0);
                return fakeReq;
            });
            await act(async () => {
                fireEvent.click(screen.getByTestId("test-delete"));
                await new Promise((r) => setTimeout(r, 20));
            });
            delErrSpy.mockRestore();

            // openDatabase error during saveValueToIndexedDB & removeValueFromIndexedDB
            const openSaveErrSpy = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
                const req: any = { error: new Error("open save failed") };
                setTimeout(() => req.onerror?.(), 0);
                return req;
            });
            await act(async () => {
                fireEvent.click(screen.getByTestId("test-set"));
                await new Promise((r) => setTimeout(r, 20));
            });
            openSaveErrSpy.mockRestore();

            const openDelErrSpy = vi.spyOn(indexedDB, "open").mockImplementationOnce(() => {
                const req: any = { error: new Error("open delete failed") };
                setTimeout(() => req.onerror?.(), 0);
                return req;
            });
            await act(async () => {
                fireEvent.click(screen.getByTestId("test-delete"));
                await new Promise((r) => setTimeout(r, 20));
            });
            openDelErrSpy.mockRestore();

            // BroadcastChannel onError
            act(() => {
                capturedChannel.emit("messageerror");
            });

            // Clear cache entry so entry && entry.status === 'resolved' is false on SET and DELETE
            clearCache("rooks-db:state:ops-err-key:1");
            act(() => {
                // Ignored SET with undefined value (hits else if (type === 'DELETE') false branch)
                capturedChannel.emit("message", {
                    type: "SET",
                    key: "ops-err-key",
                    value: undefined,
                    dbName: "rooks-db",
                    storeName: "state",
                });
                // SET with missing cache entry
                capturedChannel.emit("message", {
                    type: "SET",
                    key: "ops-err-key",
                    value: "updated-no-cache",
                    dbName: "rooks-db",
                    storeName: "state",
                });
                // DELETE with missing cache entry
                capturedChannel.emit("message", {
                    type: "DELETE",
                    key: "ops-err-key",
                    dbName: "rooks-db",
                    storeName: "state",
                });
            });

            // DELETE broadcast when initializer throws -> hits catch block
            throwOnDeleteInit = true;
            act(() => {
                capturedChannel.emit("message", {
                    type: "DELETE",
                    key: "ops-err-key",
                    dbName: "rooks-db",
                    storeName: "state",
                });
            });
            throwOnDeleteInit = false;

            errOpsRender.unmount();

            // 6. BroadcastChannel unsupported during setItem
            (global as any).BroadcastChannel = undefined;
            const noBcRender = render(
                <SuspenseWrapper>
                    <TestComponent storageKey="no-bc-key" initializer={(v) => (v as string) || "start"} />
                </SuspenseWrapper>
            );
            await flushUntil(() => {
                expect(screen.getByTestId("test-value").textContent).toBe('"start"');
            });
            await act(async () => {
                fireEvent.click(screen.getByTestId("test-set"));
                await new Promise((r) => setTimeout(r, 20));
            });
            expect(screen.getByTestId("test-value").textContent).toBe('"new-value"');
            noBcRender.unmount();
        } finally {
            global.BroadcastChannel = originalBC;
            expect(originalOpen).toBeTypeOf("function");
        }
    });
});