import type { SignInFailure } from "@bloom/contracts";
import type { ApiClient } from "../api/client";
import { openLocalStore } from "../local";
import type { LocalStore, LocalStoreOptions } from "../local";
import { sessionFlow } from "./session-flow.ts";
import type { SessionState } from "./session-flow.ts";

type Opening = Awaited<ReturnType<LocalStore["openMarkedAccount"]>>;
type Opened = Extract<Opening, { kind: "opened" }>;

export type SignInProblem = SignInFailure | "offline";

interface OpenedView extends Opened {
  readonly session: SessionState;
  readonly problem: SignInProblem | undefined;
  readonly attempt: number;
}

type AccessView =
  | { readonly kind: "opening" }
  | OpenedView
  | {
      readonly kind: "sign-in";
      readonly problem: SignInProblem | undefined;
      readonly attempt: number;
    }
  | { readonly kind: "access-removed" }
  | {
      readonly kind: "open-failed";
      readonly failure:
        "reload-required" | "migration-failed" | "storage-failed";
    };

export interface AccessState {
  readonly view: () => AccessView;
  readonly subscribe: (listener: () => void) => () => void;
  readonly open: () => Promise<void>;
  readonly refresh: () => Promise<void>;
  readonly startSignIn: () => Promise<void>;
  readonly dismissProblem: () => void;
  readonly signOut: () => Promise<void>;
  readonly isOnline: () => boolean;
  readonly close: () => void;
}

export interface OpenedProps {
  readonly access: AccessState;
  readonly view: OpenedView;
}

interface AccessStateOptions {
  readonly storeOptions?: Omit<LocalStoreOptions, "onAccessEnded">;
  readonly api: ApiClient;
  readonly openPage: (path: string) => void;
  readonly isOnline: () => boolean;
  readonly signInFailure?: SignInFailure | undefined;
}

export function accessState({
  storeOptions,
  api,
  openPage,
  isOnline,
  signInFailure,
}: AccessStateOptions): AccessState {
  const listeners = new Set<() => void>();
  let current: AccessView = { kind: "opening" };
  let attempt = 0;

  function show(next: AccessView): void {
    if (
      current.kind === "opened" &&
      !(next.kind === "opened" && next.account === current.account)
    ) {
      current.account.close();
    }
    current = next;
    for (const listener of listeners) {
      listener();
    }
  }

  function showSignIn(problem?: SignInProblem): void {
    show({ kind: "sign-in", problem, attempt });
  }

  function showProblem(problem: SignInProblem): void {
    if (current.kind === "opened") {
      show({ ...current, problem, attempt });
    } else {
      showSignIn(problem);
    }
  }

  const store = openLocalStore({
    ...storeOptions,
    onAccessEnded: () => {
      showSignIn();
    },
  });
  const flow = sessionFlow({ store, api, openPage, isOnline });

  function showOpening(
    result: Opening,
    session: SessionState,
    problem?: SignInFailure,
  ): void {
    switch (result.kind) {
      case "opened":
        show({ ...result, session, problem, attempt });
        break;
      case "no-access":
      case "fenced":
        showSignIn(problem);
        break;
      case "revoked":
        if (problem) {
          showSignIn(problem);
        } else {
          show({ kind: "access-removed" });
        }
        break;
      case "reload-required":
      case "migration-failed":
      case "storage-failed":
        show({ kind: "open-failed", failure: result.kind });
        break;
    }
  }

  return {
    view: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async open() {
      showOpening(await store.openMarkedAccount(), "unknown", signInFailure);
    },
    async refresh() {
      const result = await flow.refresh();
      if (result.kind === "signed-in") {
        showOpening(result.opening, "valid");
      } else if (result.kind === "session") {
        if (current.kind === "opened") {
          show({ ...current, session: result.state });
        }
      } else if (result.kind === "revoked") {
        show({ kind: "access-removed" });
      } else if (result.kind === "revoke-failed") {
        show({ kind: "open-failed", failure: result.failure });
      }
    },
    async startSignIn() {
      attempt += 1;
      const result = await flow.startSignIn();
      switch (result.kind) {
        case "leaving":
          break;
        case "unreachable":
          showProblem("offline");
          break;
        case "rejected":
        case "invalid-response":
          showProblem("failed");
          break;
        case "reload-required":
        case "storage-failed":
          show({ kind: "open-failed", failure: result.kind });
          break;
      }
    },
    dismissProblem() {
      if (current.kind === "opened") {
        show({ ...current, problem: undefined });
      }
    },
    async signOut() {
      const result = await flow.signOut();
      if (result.kind !== "ended" && current.kind === "opened") {
        show({ kind: "open-failed", failure: result.kind });
      }
    },
    isOnline,
    close() {
      if (current.kind === "opened") {
        current.account.close();
      }
      store.close();
    },
  };
}
