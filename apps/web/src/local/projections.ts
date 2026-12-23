import { liveQuery } from "dexie";
import { storageFailed } from "./results";
import type { QueryResult } from "./results";

export type ProjectionListener<T> = (result: QueryResult<T>) => void;

export interface Projections {
  readonly observe: <T>(
    query: () => Promise<QueryResult<T>>,
    listener: ProjectionListener<T>,
  ) => () => void;
  readonly dispose: () => void;
}

export function projections(): Projections {
  const live = new Set<() => void>();
  let disposed = false;

  return {
    observe<T>(
      query: () => Promise<QueryResult<T>>,
      listener: ProjectionListener<T>,
    ) {
      let open = true;
      const emit = (result: QueryResult<T>) => {
        if (open) {
          listener(result);
        }
      };
      if (disposed) {
        queueMicrotask(() => {
          emit({ kind: "fenced" });
        });
        return () => {
          open = false;
        };
      }
      const subscription = liveQuery(query).subscribe({
        next: emit,
        error: (error: unknown) => {
          emit(storageFailed(error));
        },
      });
      const stop = () => {
        open = false;
        live.delete(stop);
        subscription.unsubscribe();
      };
      live.add(stop);
      return stop;
    },
    dispose() {
      disposed = true;
      for (const stop of [...live]) {
        stop();
      }
    },
  };
}
