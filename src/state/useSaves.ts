import { useCallback, useRef, useState } from "react";
import type { BulkResult, MockApiError } from "../mock-api";
import { toApiError } from "./errors";

export type SaveState =
  | { status: "saving" }
  | { status: "failed"; error: MockApiError };

export type SaveResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: MockApiError }
  | { ok: "skipped" };

/**
 * One lock per item id (bill or rule), shared by EVERY action on that id.
 * The mock server keys saves by id, so approve + edit on the same bill at
 * the same time counts as "sent twice". The lock lives in a ref, not state:
 * two clicks in the same tick both see the update immediately, before any
 * re-render could disable the button.
 */
export function useSaves() {
  const inFlight = useRef(new Set<string>());
  const lastAction = useRef(new Map<string, () => Promise<unknown>>());
  const [states, setStates] = useState<Record<string, SaveState>>({});

  const setManyStates = useCallback((updates: Record<string, SaveState | null>) => {
    setStates((s) => {
      const copy = { ...s };
      for (const [id, next] of Object.entries(updates)) {
        if (next) copy[id] = next;
        else delete copy[id];
      }
      return copy;
    });
  }, []);

  const setState = useCallback(
    (id: string, next: SaveState | null) => setManyStates({ [id]: next }),
    [setManyStates],
  );

  const run = useCallback(
    async <T,>(id: string, action: () => Promise<T>): Promise<SaveResult<T>> => {
      if (inFlight.current.has(id)) return { ok: "skipped" };
      inFlight.current.add(id);
      lastAction.current.set(id, action);
      setState(id, { status: "saving" });
      try {
        const value = await action();
        lastAction.current.delete(id);
        setState(id, null);
        return { ok: true, value };
      } catch (e) {
        const error = toApiError(e);
        setState(id, { status: "failed", error });
        return { ok: false, error };
      } finally {
        inFlight.current.delete(id);
      }
    },
    [setState],
  );

  /**
   * Run a bulk save across multiple ids, locking every id upfront so
   * individual actions cannot collide with the batch. On partial failure,
   * each failed id stores `makeRetryAction(id)` so only failed items are retried.
   */
  const runBulk = useCallback(
    async (
      ids: string[],
      bulkAction: (validIds: string[]) => Promise<BulkResult[]>,
      makeRetryAction: (id: string) => () => Promise<unknown>,
      onEachSuccess?: (result: Extract<BulkResult, { ok: true }>) => void,
    ): Promise<BulkResult[]> => {
      const validIds = ids.filter((id) => !inFlight.current.has(id));
      if (validIds.length === 0) return [];

      const savingPatch: Record<string, SaveState | null> = {};
      for (const id of validIds) {
        inFlight.current.add(id);
        lastAction.current.set(id, makeRetryAction(id));
        savingPatch[id] = { status: "saving" };
      }
      setManyStates(savingPatch);

      try {
        const results = await bulkAction(validIds);
        const donePatch: Record<string, SaveState | null> = {};
        for (const res of results) {
          inFlight.current.delete(res.id);
          if (res.ok) {
            lastAction.current.delete(res.id);
            donePatch[res.id] = null;
            onEachSuccess?.(res);
          } else {
            donePatch[res.id] = { status: "failed", error: res.error };
          }
        }
        setManyStates(donePatch);
        return results;
      } catch (e) {
        const error = toApiError(e);
        const failPatch: Record<string, SaveState | null> = {};
        for (const id of validIds) {
          inFlight.current.delete(id);
          failPatch[id] = { status: "failed", error };
        }
        setManyStates(failPatch);
        return validIds.map((id) => ({ id, ok: false, error }));
      }
    },
    [setManyStates],
  );

  /** Re-run the stored action for one id. */
  const retry = useCallback(
    (id: string) => {
      const action = lastAction.current.get(id);
      return action ? run(id, action) : Promise.resolve({ ok: "skipped" } as const);
    },
    [run],
  );

  const isBusy = useCallback((id: string) => states[id]?.status === "saving", [states]);

  const failedIds = Object.keys(states).filter(
    (id) => states[id].status === "failed" && states[id].error.retryable,
  );

  /** Re-run all failed retryable saves in parallel. */
  const retryAll = useCallback(async () => {
    const idsToRetry = failedIds.filter((id) => !inFlight.current.has(id));
    if (idsToRetry.length === 0) return [];
    return Promise.all(idsToRetry.map((id) => retry(id)));
  }, [failedIds, retry]);

  return { states, run, runBulk, retry, retryAll, isBusy, failedIds };
}
