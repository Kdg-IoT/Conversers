import { expect } from "vitest";

type Result = {
  data: unknown[] | null;
  error: { code?: string; message: string } | null;
};

/** Postgres "insufficient_privilege": missing grant or RLS WITH CHECK failure. */
export const INSUFFICIENT_PRIVILEGE = "42501";

/** The query was refused outright (no grant / RLS check failed). */
export function expectRefused(result: Pick<Result, "error">) {
  expect(result.error?.code).toBe(INSUFFICIENT_PRIVILEGE);
}

/** Read or write affected nothing: refused, or RLS filtered every row. */
export function expectNoRows(result: Result) {
  if (result.error) {
    expect(result.error.code).toBe(INSUFFICIENT_PRIVILEGE);
  } else {
    expect(result.data).toEqual([]);
  }
}

export function sorted<T>(values: T[]): T[] {
  return [...values].sort();
}
