export function holdHistory(keepTransactionOpen = false) {
  let released = false;
  const held = new Set<() => void>();
  window.addEventListener("release-history", () => {
    released = true;
    for (const release of held) release();
    held.clear();
  });
  for (const owner of [IDBObjectStore.prototype, IDBIndex.prototype]) {
    for (const method of ["getAll", "openCursor"] as const) {
      const native = Object.getOwnPropertyDescriptor(owner, method)?.value as (
        ...args: unknown[]
      ) => IDBRequest;
      Object.defineProperty(owner, method, {
        value(this: IDBObjectStore | IDBIndex, ...args: unknown[]) {
          const request = Reflect.apply(native, this, args);
          const store = this instanceof IDBIndex ? this.objectStore : this;
          if (!["periods", "dailyObservations"].includes(store.name))
            return request;
          const hold = (event: Event) => {
            if (released) return;
            event.stopImmediatePropagation();
            if (keepTransactionOpen) {
              const next = () => {
                store.count().onsuccess = () => {
                  if (released) request.dispatchEvent(new Event("success"));
                  else next();
                };
              };
              next();
              return;
            }
            held.add(() => {
              request.dispatchEvent(new Event("success"));
            });
          };
          request.addEventListener("success", hold);
          return request;
        },
      });
    }
  }
}
