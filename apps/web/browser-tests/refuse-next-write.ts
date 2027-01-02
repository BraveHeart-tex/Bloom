import type { Page } from "@playwright/test";

export const refuseNextWrite = (page: Page, store?: string) =>
  page.evaluate((refused) => {
    const { prototype } = IDBObjectStore;
    const native = Object.getOwnPropertyDescriptor(prototype, "put")
      ?.value as IDBObjectStore["put"];
    prototype.put = function (...args) {
      if (refused !== undefined && this.name !== refused)
        return native.apply(this, args);
      prototype.put = native;
      throw new DOMException("refused by the test", "QuotaExceededError");
    };
  }, store);
