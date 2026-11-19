import { useCallback, useEffect, useState } from "react";

/**
 * Loads data for a page: const { data, error, reload } = useApi(() => api.get(id), [id]);
 *
 * - `data` is undefined until the first load finishes (and again when `deps` change).
 * - reload() fetches again but keeps showing the current data meanwhile, so forms on
 *   the page keep their messages after a save.
 */
export function useApi(load, deps) {
  const key = JSON.stringify(deps);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({
    key: null,
    data: undefined,
    error: null,
  });

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ key, data, error: null }),
      (error) =>
        active &&
        setState((previous) => ({
          key,
          data: previous.key === key ? previous.data : undefined,
          error,
        })),
    );
    return () => {
      active = false;
    };
    // `load` is a new function on every render; `key` captures what it depends on.
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    reload,
  };
}
