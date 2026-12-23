import { MockApiError, type MockApiErrorCode } from "../mock-api";

export function toApiError(e: unknown): MockApiError {
  return e instanceof MockApiError
    ? e
    : new MockApiError("NETWORK", String(e), true);
}

/** The API's own messages are English strings; show translated text by code instead. */
export function errorKey(code: MockApiErrorCode | "UNKNOWN"): string {
  return `errors.${code}`;
}
