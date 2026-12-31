import { useEffect, useState } from "react";
import type { AccountSession, QueryResult } from "../local";

export type Observe<T> = (
  listener: (result: QueryResult<T>) => void,
) => () => void;

export function useProjection<T>(
  observe: Observe<T> | undefined,
): QueryResult<T> | { readonly kind: "loading" } {
  const [seen, setSeen] = useState<{
    readonly observe: Observe<T>;
    readonly result: QueryResult<T>;
  }>();
  useEffect(
    () =>
      observe?.((result) => {
        setSeen({ observe, result });
      }),
    [observe],
  );
  return seen && seen.observe === observe ? seen.result : { kind: "loading" };
}

export function useUsualDays(account: AccountSession) {
  const length = useProjection(account.observeUsualPeriodLength);
  return length.kind === "read" ? length.value.days : undefined;
}
