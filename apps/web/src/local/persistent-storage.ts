export interface StorageManagerAccess {
  readonly persist?: () => Promise<boolean>;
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
  manager: StorageManagerAccess | undefined,
): Promise<Persistence> {
  if (typeof manager?.persist !== "function") {
    return "unsupported";
  }
  try {
    return (await manager.persist()) ? "granted" : "not-granted";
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

export async function requestPersistentStorage(
  manager: StorageManagerAccess | undefined = browserStorageManager(),
): Promise<StorageStatus> {
  const [granted, estimated] = await Promise.all([
    persistence(manager),
    estimate(manager),
  ]);
  return estimated === undefined
    ? { persistence: granted }
    : { persistence: granted, estimate: estimated };
}
