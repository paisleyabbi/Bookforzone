import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api } from '../lib/api';
import {
  mergeTypes,
  cfgOf,
  BUILTIN_TYPES,
  type TypeCfg,
} from '../lib/eventTypes';
import type { CustomEventType } from '../types';

type Ctx = {
  custom: CustomEventType[];
  map: Record<string, TypeCfg>;
  keys: string[];
  cfg: (key: string) => TypeCfg;
  reload: () => Promise<void>;
};

const TypesCtx = createContext<Ctx>({
  custom: [],
  map: BUILTIN_TYPES,
  keys: Object.keys(BUILTIN_TYPES),
  cfg: (k) => cfgOf(BUILTIN_TYPES, k),
  reload: async () => {},
});

// Hook colocated with its provider by design; splitting would only
// affect dev fast-refresh of this single file.
// eslint-disable-next-line react-refresh/only-export-components
export const useTypes = () => useContext(TypesCtx);

export function TypesProvider({ children }: { children: React.ReactNode }) {
  const [custom, setCustom] = useState<CustomEventType[]>([]);

  const reload = useCallback(async () => {
    try {
      const list = await api.getEventTypes();
      setCustom(Array.isArray(list) ? list : []);
    } catch {
      setCustom([]);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .getEventTypes()
      .then((list) => {
        if (alive) setCustom(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (alive) setCustom([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const { map, keys } = useMemo(() => mergeTypes(custom), [custom]);
  const cfg = useCallback((k: string) => cfgOf(map, k), [map]);
  const value = useMemo(
    () => ({ custom, map, keys, cfg, reload }),
    [custom, map, keys, cfg, reload],
  );

  return <TypesCtx.Provider value={value}>{children}</TypesCtx.Provider>;
}
