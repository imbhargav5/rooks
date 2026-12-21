import { useSyncExternalStore } from "react";

export type LocationSnapshot = {
  href: string;
  origin: string;
  protocol: string;
  host: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
};

type Subscriber = () => void;

const subscribers = new Set<Subscriber>();

type HistoryPatchState = {
  originalPushState: History["pushState"];
  originalReplaceState: History["replaceState"];
  patchedPushState: History["pushState"];
  patchedReplaceState: History["replaceState"];
};

let cleanup: (() => void) | null = null;
let patchState: HistoryPatchState | null = null;
let activePatchGeneration = 0;
let cachedHref: string | null = null;
let cachedSnapshot: LocationSnapshot | null = null;

function emitLocationChange() {
  for (const subscriber of subscribers) {
    subscriber();
  }
}

function patchHistoryMethods() {
  if (typeof history === "undefined") {
    return;
  }

  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;
  const patchGeneration = activePatchGeneration + 1;
  activePatchGeneration = patchGeneration;

  const patchedPushState: History["pushState"] = function pushStatePatched(
    this: History,
    ...args
  ) {
    const result = originalPushState.apply(this, args);
    if (patchState !== null && activePatchGeneration === patchGeneration) {
      emitLocationChange();
    }
    return result;
  };

  const patchedReplaceState: History["replaceState"] =
    function replaceStatePatched(this: History, ...args) {
      const result = originalReplaceState.apply(this, args);
      if (patchState !== null && activePatchGeneration === patchGeneration) {
        emitLocationChange();
      }
      return result;
    };

  history.pushState = patchedPushState;
  history.replaceState = patchedReplaceState;

  patchState = {
    originalPushState,
    originalReplaceState,
    patchedPushState,
    patchedReplaceState,
  };
}

function unpatchHistoryMethods() {
  if (!patchState) {
    return;
  }

  const {
    originalPushState,
    originalReplaceState,
    patchedPushState,
    patchedReplaceState,
  } = patchState;

  if (history.pushState === patchedPushState) {
    history.pushState = originalPushState;
  }
  if (history.replaceState === patchedReplaceState) {
    history.replaceState = originalReplaceState;
  }

  patchState = null;
  activePatchGeneration += 1;
}

function ensureListeners() {
  if (cleanup || typeof window === "undefined") {
    return;
  }

  patchHistoryMethods();

  const handleChange = () => {
    emitLocationChange();
  };

  window.addEventListener("popstate", handleChange);
  window.addEventListener("hashchange", handleChange);

  cleanup = () => {
    window.removeEventListener("popstate", handleChange);
    window.removeEventListener("hashchange", handleChange);
    cleanup = null;
    unpatchHistoryMethods();
  };
}

function teardownListenersIfNeeded() {
  if (subscribers.size === 0) {
    cleanup?.();
  }
}

export function getLocationSnapshot(): LocationSnapshot | null {
  if (typeof window === "undefined") {
    return null;
  }

  const { location } = window;
  if (location.href === cachedHref && cachedSnapshot) {
    return cachedSnapshot;
  }

  cachedHref = location.href;
  cachedSnapshot = {
    href: location.href,
    origin: location.origin,
    protocol: location.protocol,
    host: location.host,
    hostname: location.hostname,
    port: location.port,
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
  };

  return cachedSnapshot;
}

function subscribe(onStoreChange: Subscriber) {
  ensureListeners();
  subscribers.add(onStoreChange);

  return () => {
    subscribers.delete(onStoreChange);
    teardownListenersIfNeeded();
  };
}

function getServerSnapshot() {
  return null;
}

export function useLocationStore(): LocationSnapshot | null {
  return useSyncExternalStore(
    subscribe,
    getLocationSnapshot,
    getServerSnapshot
  );
}

export function __resetLocationStoreForTests() {
  subscribers.clear();
  cleanup?.();
  cleanup = null;
  unpatchHistoryMethods();
  cachedHref = null;
  cachedSnapshot = null;
}
