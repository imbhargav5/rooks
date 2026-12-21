/**
 * useWhyDidYouUpdate
 * @description A hook that can track which value change caused a rerender
 * @see {@link https://rooks.vercel.app/docs/hooks/useWhyDidYouUpdate}
 */
import { useEffect, useRef } from "react";
import { useDidUpdate } from "./useDidUpdate";

export type PropsRecord = Record<string, unknown>;

export function useWhyDidYouUpdate<T extends object = PropsRecord>(
  componentName: string,
  currentProps: T,
  enableLogging = true
): void {
  const previousProps = useRef<PropsRecord>({});
  useDidUpdate(() => {
    const currentPropsRecord = currentProps as PropsRecord;
    if (previousProps.current && enableLogging) {
      const combinedKeys = Object.keys({
        ...previousProps.current,
        ...currentPropsRecord,
      });
      const changedProps: PropsRecord = {};
      combinedKeys.forEach((key) => {
        if (!Object.is(previousProps.current[key], currentPropsRecord[key])) {
          changedProps[key] = {
            from: previousProps.current[key],
            to: currentPropsRecord[key],
          };
        }
      });

      if (Object.keys(changedProps).length) {
        console.log("[why-did-you-update]", componentName, changedProps);
      }
    }
  }, [currentProps, componentName, enableLogging]);

  useEffect(() => {
    previousProps.current = currentProps as PropsRecord;
  });
}
