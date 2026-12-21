import { useCallback, useState } from "react";

/**
 * useMapState hook
 * A hook to manage state in the form of a map or object.
 *
 * @param initialValue Initial value of the map
 * @see https://rooks.vercel.app/docs/hooks/useMapState
 */
function useMapState<
  T extends object,
  K extends keyof T = keyof T
>(
  initialValue: T
): [
    T,
    {
      has: (key: K) => boolean;
      remove: (key: K) => void;
      removeAll: () => void;
      removeMultiple: (...keys: K[]) => void;
      set: <Key extends K>(key: Key, value: T[Key]) => void;
      setMultiple: (next: Partial<T>) => void;
    }
  ] {
  const [map, setMap] = useState(initialValue);

  const set = useCallback(<Key extends K>(key: Key, value: T[Key]) => {
    setMap((currentMap) => ({
      ...currentMap,
      [key]: value,
    }));
  }, []);

  const has = useCallback(
    (key: K) => {
      return typeof map[key] !== "undefined";
    },
    [map]
  );

  const setMultiple = useCallback((nextMap: Partial<T>) => {
    setMap((currentMap) => ({
      ...currentMap,
      ...nextMap,
    }));
  }, []);

  const removeMultiple = useCallback(
    (...keys: K[]) => {
      setMap((currentMap) => {
        const nextMap = { ...currentMap };
        for (const key of keys) {

          delete nextMap[key];
        }

        return nextMap;
      });
    },
    [setMap]
  );

  const remove = useCallback(
    (key: K) => {
      setMap((currentMap) => {
        const nextMap = { ...currentMap };

        delete nextMap[key];

        return nextMap;
      });
    },
    [setMap]
  );

  const removeAll = useCallback(() => {
    setMap((currentMap) => {
      const nextMap = { ...currentMap } as Record<string, unknown>;
      for (const key of Object.keys(nextMap)) {
        delete nextMap[key];
      }

      return nextMap as T;
    });
  }, [setMap]);

  return [
    map,
    {
      has,
      remove,
      removeAll,
      removeMultiple,
      set,
      setMultiple,
    },
  ];
}

export { useMapState };
