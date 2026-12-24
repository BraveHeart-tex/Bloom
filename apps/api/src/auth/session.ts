import { emptyRequest, type SessionStatus } from "@bloom/contracts";
import { clearCookie, readCookie, sessionCookie } from "../http/cookies";
import { route } from "../http/route";
import { identityStore } from "../store/identity-store";
import type { System } from "../system";
import { sha256 } from "./secret";

const signedOut: SessionStatus = { state: "signed-out" };

export function sessionStatus({ now }: System) {
  return route(emptyRequest, async (_, { request, env }) => {
    const sessionId = readCookie(request, sessionCookie);
    if (sessionId === undefined) return { json: signedOut };
    return {
      json: await identityStore(env).sessionStatus(
        await sha256(sessionId),
        now().getTime(),
      ),
    };
  });
}

export function signOut() {
  return route(emptyRequest, async (_, { request, env }) => {
    const sessionId = readCookie(request, sessionCookie);
    if (sessionId !== undefined) {
      await identityStore(env).revokeSession(await sha256(sessionId));
    }
    return { json: signedOut, cookies: [clearCookie(sessionCookie)] };
  });
}
