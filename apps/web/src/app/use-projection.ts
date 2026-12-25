import { useEffect, useState } from "react";
import type { QueryResult } from "../local";

type Observe<T> = (listener: (result: QueryResult<T>) => void) => () => void;

export function useProjection<T>(
  observe: Observe<T>,
): QueryResult<T> | { readonly kind: "loading" } {
  const [seen, setSeen] = useState<{
    readonly observe: Observe<T>;
    readonly result: QueryResult<T>;
  }>();
  useEffect(
    () =>
      observe((result) => {
        setSeen({ observe, result });
      }),
    [observe],
  );
  return seen?.observe === observe ? seen.result : { kind: "loading" };
}
