import { useState, useEffect, useCallback, useRef } from "react";
import { noop } from "@/utils/noop";
import { useFreshRef } from "./useFreshRef";

type LegacyCallback<T> = (...args: T[]) => void;
type Callback<Args extends unknown[]> = (...args: Args) => void;

/**
 * useThrottle
 * Throttles a function with a timeout and ensures
 * that the callback function runs at most once in that duration
 *
 * @param callback The callback to throttle
 * @param timeout Throttle timeout
 * @returns [Callback, isReady] The throttled callback and if it is currently throttled
 * @see https://rooks.vercel.app/docs/hooks/useThrottle
 */
function useThrottle<Args extends unknown[]>(
  callback: Callback<Args>,
  timeout?: number
): [Callback<Args>, boolean];
function useThrottle<T>(
  callback: LegacyCallback<T>,
  timeout?: number
): [LegacyCallback<T>, boolean];
function useThrottle(
  callback: (...args: never[]) => void,
  timeout = 300
): [(...args: never[]) => void, boolean] {
  const [ready, setReady] = useState(true);
  const readyRef = useRef(true);
  const timerRef = useRef<number | undefined>(undefined);
  const callbackRef = useFreshRef(callback, true);

  const throttledFunction = useCallback(
    (...args: never[]) => {
      if (!readyRef.current) {
        return;
      }

      readyRef.current = false;
      setReady(false);
      callbackRef.current(...args);
    },
    [callbackRef]
  );

  useEffect(() => {
    if (ready) {
      readyRef.current = true;

      return noop;
    }

    timerRef.current = window.setTimeout(() => {
      setReady(true);
    }, timeout);

    return () => window.clearTimeout(timerRef.current);
  }, [ready, timeout]);

  return [throttledFunction, ready];
}

export { useThrottle };
