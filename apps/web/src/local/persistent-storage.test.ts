import { expect, test } from "vitest";
import { readPersistentStorage, requestPersistentStorage } from "./index";
import type { StorageManagerAccess, StorageStatus } from "./index";

const estimate = () => Promise.resolve({ usage: 1024, quota: 4096 });
const rejected = () =>
  Promise.reject(new DOMException("denied", "NotAllowedError"));

test.each<readonly [string, StorageManagerAccess | undefined, StorageStatus]>([
  [
    "a granted request",
    { persist: () => Promise.resolve(true), estimate },
    { persistence: "granted", estimate: { usage: 1024, quota: 4096 } },
  ],
  [
    "a declined request",
    { persist: () => Promise.resolve(false), estimate },
    { persistence: "not-granted", estimate: { usage: 1024, quota: 4096 } },
  ],
  [
    "a rejected request",
    { persist: rejected, estimate },
    { persistence: "not-granted", estimate: { usage: 1024, quota: 4096 } },
  ],
  ["a missing storage API", undefined, { persistence: "unsupported" }],
  ["a storage API without persist()", {}, { persistence: "unsupported" }],
  [
    "persist() without estimate()",
    { persist: () => Promise.resolve(true) },
    { persistence: "granted" },
  ],
  [
    "a rejected estimate()",
    { persist: () => Promise.resolve(true), estimate: rejected },
    { persistence: "granted" },
  ],
  [
    "an estimate missing its quota",
    {
      persist: () => Promise.resolve(false),
      estimate: () => Promise.resolve({ usage: 10 }),
    },
    { persistence: "not-granted", estimate: { usage: 10 } },
  ],
])(
  "reports exactly what the browser said for %s",
  async (_, manager, expected) => {
    expect(await requestPersistentStorage(manager)).toEqual(expected);
  },
);

test.each<readonly [string, StorageManagerAccess | undefined, StorageStatus]>([
  [
    "persisted storage",
    { persisted: () => Promise.resolve(true), estimate },
    { persistence: "granted", estimate: { usage: 1024, quota: 4096 } },
  ],
  [
    "best-effort storage",
    { persisted: () => Promise.resolve(false) },
    { persistence: "not-granted" },
  ],
  [
    "a rejected persisted()",
    { persisted: rejected },
    { persistence: "not-granted" },
  ],
  ["a missing storage API", undefined, { persistence: "unsupported" }],
  [
    "a storage API without persisted()",
    { persist: () => Promise.resolve(true) },
    { persistence: "unsupported" },
  ],
])(
  "reads the current status without asking for %s",
  async (_, manager, expected) => {
    expect(await readPersistentStorage(manager)).toEqual(expected);
  },
);

test("reading the status never calls persist(), which can prompt", async () => {
  let asked = 0;
  const manager: StorageManagerAccess = {
    persist: () => {
      asked += 1;
      return Promise.resolve(true);
    },
    persisted: () => Promise.resolve(false),
  };

  expect(await readPersistentStorage(manager)).toEqual({
    persistence: "not-granted",
  });
  expect(asked).toBe(0);
});

test("calls persist() and persisted() on the storage manager itself", async () => {
  class Manager implements StorageManagerAccess {
    readonly granted = true;
    persist(): Promise<boolean> {
      return Promise.resolve(this.granted);
    }
    persisted(): Promise<boolean> {
      return Promise.resolve(this.granted);
    }
  }
  const manager = new Manager();

  expect(await requestPersistentStorage(manager)).toEqual({
    persistence: "granted",
  });
  expect(await readPersistentStorage(manager)).toEqual({
    persistence: "granted",
  });
});
