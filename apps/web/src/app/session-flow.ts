import { signInPage } from "../api/client";
import type { ApiClient, ApiFailure } from "../api/client";
import type {
  AccessFailure,
  EndAccessResult,
  LocalStore,
  OpenAccountResult,
} from "../local";

type StartSignInResult =
  { readonly kind: "leaving" } | ApiFailure | AccessFailure;

export type SessionState = "valid" | "expired" | "unknown";

type RefreshResult =
  | { readonly kind: "session"; readonly state: SessionState }
  | { readonly kind: "signed-in"; readonly opening: OpenAccountResult }
  | { readonly kind: "revoked" }
  | {
      readonly kind: "revoke-failed";
      readonly failure: AccessFailure["kind"];
    }
  | AccessFailure;

interface SessionFlow {
  readonly startSignIn: () => Promise<StartSignInResult>;
  readonly refresh: () => Promise<RefreshResult>;
  readonly signOut: () => Promise<EndAccessResult>;
}

interface SessionFlowOptions {
  readonly store: LocalStore;
  readonly api: ApiClient;
  readonly openPage: (path: string) => void;
  readonly isOnline: () => boolean;
}

export function sessionFlow({
  store,
  api,
  openPage,
  isOnline,
}: SessionFlowOptions): SessionFlow {
  async function sendPendingSignOuts() {
    const pending = await store.readPendingAccess();
    if (pending.kind !== "pending-access" || pending.signOuts.length === 0) {
      return pending;
    }
    const sent = await api.signOut();
    if (sent.kind !== "answered") {
      return sent;
    }
    const removed = await store.acknowledgeSignOuts(pending.signOuts);
    return removed.kind === "acknowledged" ? pending : removed;
  }

  async function signedIn(
    accountId: string,
    attemptId: string | undefined,
  ): Promise<RefreshResult> {
    if (attemptId !== undefined) {
      const opening = await store.completeSignIn(attemptId, accountId);
      if (opening.kind !== "attempt-not-current") {
        return { kind: "signed-in", opening };
      }
    }
    return {
      kind: "session",
      state: store.openAccountId() === accountId ? "valid" : "expired",
    };
  }

  async function revoked(
    accountId: string | undefined,
  ): Promise<RefreshResult> {
    if (accountId === undefined) {
      return { kind: "session", state: "expired" };
    }
    const ended = await store.revoke(accountId);
    const open = store.openAccountId();
    if (open !== undefined && open !== accountId) {
      return { kind: "session", state: "expired" };
    }
    return ended.kind === "ended"
      ? { kind: "revoked" }
      : { kind: "revoke-failed", failure: ended.kind };
  }

  return {
    async startSignIn() {
      if (!isOnline()) {
        return { kind: "unreachable" };
      }
      const pending = await sendPendingSignOuts();
      if (pending.kind !== "pending-access") {
        return pending;
      }
      const started = await store.startSignIn();
      if (started.kind !== "started") {
        return started;
      }
      openPage(signInPage);
      return { kind: "leaving" };
    },
    async refresh() {
      const pending = await sendPendingSignOuts();
      switch (pending.kind) {
        case "reload-required":
        case "storage-failed":
          return pending;
        case "rejected":
        case "unreachable":
        case "invalid-response":
          return { kind: "session", state: "unknown" };
        case "pending-access":
          break;
      }
      const openWhenAsked = store.openAccountId();
      const status = await api.sessionStatus();
      if (status.kind !== "answered") {
        return { kind: "session", state: "unknown" };
      }
      switch (status.value.state) {
        case "signed-in":
          return signedIn(status.value.accountId, pending.attemptId);
        case "signed-out":
          return { kind: "session", state: "expired" };
        case "revoked":
          return revoked(openWhenAsked);
      }
    },
    async signOut() {
      const accountId = store.openAccountId();
      if (accountId === undefined) {
        return { kind: "ended" };
      }
      const ended = await store.signOut(accountId);
      if (ended.kind === "ended") {
        await sendPendingSignOuts();
      }
      return ended;
    },
  };
}
