import { useGlobalObjectEventListener } from "./useGlobalObjectEventListener";

/**
 *
 * useOnWindowScroll hook
 * Fires a callback when window scroll
 *
 * @param {Function} callback Callback to be called when the window scrolls
 * @param {boolean} when When the handler should be applied
 * @param {boolean} isLayoutEffect Should it use layout effect. Defaults to false
 * @see https://rooks.vercel.app/docs/hooks/useOnWindowScroll
 *
 */
function useOnWindowScroll(
  callback: (event: WindowEventMap["scroll"]) => void,
  when = true,
  isLayoutEffect = false
): void {
  useGlobalObjectEventListener(
    typeof window !== "undefined" ? window : undefined,
    "scroll",
    callback,
    { passive: true },
    when,
    isLayoutEffect
  );
}

export { useOnWindowScroll };
