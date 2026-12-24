import { emptyRequest, signInCallbackQuery } from "@bloom/contracts";
import {
  clearCookie,
  readCookie,
  sessionCookie,
  setCookie,
  signInCookie,
} from "../http/cookies";
import { route, SignInRefused } from "../http/route";
import { identityStore } from "../store/identity-store";
import type { System } from "../system";
import { authorizationUrl, googleIdentity } from "./google";
import { newSecret, sha256 } from "./secret";

export const callbackPath = "/api/auth/callback";

const signInSeconds = 10 * 60;
const sessionSeconds = 7 * 24 * 60 * 60;

const redirectUri = (request: Request) =>
  new URL(callbackPath, request.url).href;

export function signInStart(system: System) {
  return route(emptyRequest, async (_, { request, env }) => {
    const state = newSecret(system);
    const nonce = newSecret(system);
    const codeVerifier = newSecret(system);
    return {
      redirect: authorizationUrl({
        clientId: env.GOOGLE_CLIENT_ID,
        redirectUri: redirectUri(request),
        state,
        nonce,
        codeChallenge: await sha256(codeVerifier),
      }),
      cookies: [
        setCookie(
          signInCookie,
          [state, nonce, codeVerifier].join("."),
          signInSeconds,
        ),
      ],
    };
  });
}

export function signInCallback(system: System) {
  const identify = googleIdentity(system);

  return route(signInCallbackQuery, async (query, { request, env }) => {
    const [state, nonce, codeVerifier] =
      readCookie(request, signInCookie)?.split(".") ?? [];
    if (!state || !nonce || !codeVerifier || state !== query.state) {
      throw new Error("The callback does not match a started sign-in");
    }
    const identity = await identify({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      redirectUri: redirectUri(request),
      code: query.code,
      codeVerifier,
      nonce,
    });

    const store = identityStore(env);
    const accountId = await store.claimAccount(identity);
    if (accountId === undefined) throw new SignInRefused();

    const replaced = readCookie(request, sessionCookie);
    if (replaced !== undefined) {
      await store.revokeSession(await sha256(replaced));
    }
    const sessionId = newSecret(system);
    await store.createSession({
      idHash: await sha256(sessionId),
      accountId,
      expiresAt: system.now().getTime() + sessionSeconds * 1000,
    });
    return {
      redirect: "/",
      cookies: [
        clearCookie(signInCookie),
        setCookie(sessionCookie, sessionId, sessionSeconds),
      ],
    };
  });
}
