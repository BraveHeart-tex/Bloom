export interface StorageManagerAccess {
  readonly persist?: () => Promise<boolean>;
  readonly persisted?: () => Promise<boolean>;
  readonly estimate?: () => Promise<{
    readonly usage?: number;
    readonly quota?: number;
  }>;
}

type Persistence = "granted" | "not-granted" | "unsupported";

interface StorageEstimate {
  readonly usage?: number;
  readonly quota?: number;
}

export interface StorageStatus {
  readonly persistence: Persistence;
  readonly estimate?: StorageEstimate;
}

function browserStorageManager(): StorageManagerAccess | undefined {
  return "navigator" in globalThis ? globalThis.navigator.storage : undefined;
}

async function persistence(
  ask: (() => Promise<boolean>) | undefined,
): Promise<Persistence> {
  if (typeof ask !== "function") {
    return "unsupported";
  }
  try {
    return (await ask()) ? "granted" : "not-granted";
  } catch {
    return "not-granted";
  }
}

async function estimate(
  manager: StorageManagerAccess | undefined,
): Promise<StorageEstimate | undefined> {
  if (typeof manager?.estimate !== "function") {
    return undefined;
  }
  try {
    const { usage, quota } = await manager.estimate();
    return {
      ...(Number.isFinite(usage) ? { usage } : {}),
      ...(Number.isFinite(quota) ? { quota } : {}),
    };
  } catch {
    return undefined;
  }
}

async function storageStatus(
  manager: StorageManagerAccess | undefined,
  ask: (() => Promise<boolean>) | undefined,
): Promise<StorageStatus> {
  const [granted, estimated] = await Promise.all([
    persistence(ask),
    estimate(manager),
  ]);
  return estimated === undefined
    ? { persistence: granted }
    : { persistence: granted, estimate: estimated };
}

export function requestPersistentStorage(
  manager: StorageManagerAccess | undefined = browserStorageManager(),
): Promise<StorageStatus> {
  return storageStatus(manager, manager?.persist?.bind(manager));
}

export function readPersistentStorage(
  manager: StorageManagerAccess | undefined = browserStorageManager(),
): Promise<StorageStatus> {
  return storageStatus(manager, manager?.persisted?.bind(manager));
}
