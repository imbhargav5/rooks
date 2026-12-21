import { useFreshRef } from "./useFreshRef";

type LegacyCallbackType<T> = (...args: T[]) => void;
type CallbackType<Args extends unknown[]> = (...args: Args) => void;

/**
 * useFreshTick
 * @param callback The callback to be called on mount
 * @returns A fresh callback.
 * @see https://rooks.vercel.app/docs/hooks/useFreshCallback
 */
function useFreshTick<Args extends unknown[]>(
  callback: CallbackType<Args>
): CallbackType<Args>;
function useFreshTick<T>(callback: LegacyCallbackType<T>): LegacyCallbackType<T>;
function useFreshTick(
  callback: (...args: never[]) => void
): (...args: never[]) => void {
  const freshRef = useFreshRef(callback);
  function tick(...args: never[]) {
    if (typeof freshRef.current === "function") {
      freshRef.current(...args);
    }
  }

  return tick;
}

export { useFreshTick };
