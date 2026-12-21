import type { Dispatch, ReducerWithoutAction } from "react";
import { useReducer } from "react";

const defaultToggleFunction = <S>(value: S): S => !value as unknown as S;

/**
 * Use toggle hook helps you easily toggle a value
 *
 * @example
 * const [value, toggle] = useToggle(); // initialValue defaults to false
 * // value === false
 * toggle();
 * // value === true
 */
export function useToggle(): [boolean, () => void];

/**
 * Use toggle hook helps you easily toggle a value
 *
 * @param initialValue the initial value of the boolean
 * @example
 * const [value, toggle] = useToggle(true);
 * // value === true
 * toggle();
 * // value === false
 */
export function useToggle<S>(initialValue: S): [S, () => void];

/**
 * Use toggle hook helps you easily toggle a value
 *
 * @param initialValue the initial value
 * @param toggleFunction A toggle function. This allows for non boolean toggles and custom actions
 * @example
 * const [value, toggle] = useToggle("on", _value => _value === "on" ? "off" : "on");
 * toggle();
 *
 * const [count, dispatch] = useToggle(1, (state, action: "inc" | "dec") => {
 *   return action === "inc" ? state + 1 : state - 1;
 * });
 * dispatch("inc");
 */
export function useToggle<S, A = void>(
  initialValue: S,
  toggleFunction: (currentValue: S, action: A) => S
): [S, [A] extends [void] ? () => void : Dispatch<A>];

/**
 * Use toggle hook helps you easily toggle a value
 *
 * @param initialValue Initial value of the toggle, which will be false if not provided.
 * @param toggleFunction A toggle function. This allows for non boolean toggles
 * @example
 * const [value, toggle] = useToggle("on", _value => _value === "on" ? "off" : "on");
 * // value is "on"
 * // toggle() will change value to "off". Calling it again will change value to "on".
 */
export function useToggle<S = boolean, A = void>(
  initialValue: S = false as S,
  toggleFunction?: ReducerWithoutAction<S> | ((currentValue: S, action: A) => S)
): [S, () => void] | [S, Dispatch<A>] {
  return useReducer(
    (toggleFunction ?? defaultToggleFunction) as (
      currentValue: S,
      action: A
    ) => S,
    initialValue
  ) as [S, () => void] | [S, Dispatch<A>];
}
