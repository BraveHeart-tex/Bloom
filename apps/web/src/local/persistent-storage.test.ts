import { expect, test } from "vitest";
import { requestPersistentStorage } from "./index";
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
