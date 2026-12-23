import { useCallback, useEffect, useRef, useState } from "react";
import type { MockApiError } from "../mock-api";
import { toApiError } from "./errors";

export type LoadState<T> =
  | { status: "loading" }
  | { status: "error"; error: MockApiError }
  | { status: "ready"; data: T };

/** Loads once, exposes reload() and a way to patch data locally after saves. */
export function useLoad<T>(fetcher: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });
  const latest = useRef(0); // ignore stale responses (StrictMode double-run, fast retries)

  const load = useCallback(() => {
    const id = ++latest.current;
    setState({ status: "loading" });
    fetcher().then(
      (data) => id === latest.current && setState({ status: "ready", data }),
      (e) => id === latest.current && setState({ status: "error", error: toApiError(e) }),
    );
  }, [fetcher]);

  useEffect(load, [load]);

  const update = useCallback((fn: (data: T) => T) => {
    setState((s) => (s.status === "ready" ? { status: "ready", data: fn(s.data) } : s));
  }, []);

  return { state, reload: load, update };
}
