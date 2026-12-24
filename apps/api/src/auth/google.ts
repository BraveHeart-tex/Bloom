import { googleIdentityClaims, googleTokenReply } from "@bloom/contracts";
import { createRemoteJWKSet, customFetch, jwtVerify } from "jose";
import { SignInRefused } from "../http/route";
import type { System } from "../system";

const authorizationEndpoint = "https://accounts.google.com/o/oauth2/v2/auth";
const tokenEndpoint = "https://oauth2.googleapis.com/token";
const signingKeys = "https://www.googleapis.com/oauth2/v3/certs";
const issuers = ["https://accounts.google.com", "accounts.google.com"];
const timeoutMs = 10_000;

export function authorizationUrl(request: {
  clientId: string;
  redirectUri: string;
  state: string;
  nonce: string;
  codeChallenge: string;
}): string {
  const url = new URL(authorizationEndpoint);
  url.search = new URLSearchParams({
    client_id: request.clientId,
    redirect_uri: request.redirectUri,
    response_type: "code",
    scope: "openid email",
    prompt: "select_account",
    state: request.state,
    nonce: request.nonce,
    code_challenge: request.codeChallenge,
    code_challenge_method: "S256",
  }).toString();
  return url.href;
}

export function googleIdentity({ now, fetch }: System) {
  const keys = createRemoteJWKSet(new URL(signingKeys), {
    [customFetch]: fetch,
  });

  return async (exchange: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    code: string;
    codeVerifier: string;
    nonce: string;
  }): Promise<{ email: string; subject: string }> => {
    const reply = await fetch(tokenEndpoint, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: exchange.clientId,
        client_secret: exchange.clientSecret,
        redirect_uri: exchange.redirectUri,
        code: exchange.code,
        code_verifier: exchange.codeVerifier,
      }),
    });
    if (!reply.ok) throw new Error("Google refused the authorization code");
    const { id_token: idToken } = googleTokenReply.parse(await reply.json());
    const { payload } = await jwtVerify(idToken, keys, {
      algorithms: ["RS256"],
      issuer: issuers,
      audience: exchange.clientId,
      requiredClaims: ["exp", "iat"],
      currentDate: now(),
    });
    const claims = googleIdentityClaims.parse(payload);
    if (claims.nonce !== exchange.nonce) throw new Error("nonce mismatch");
    if (!claims.email_verified) throw new SignInRefused();
    return { email: claims.email, subject: claims.sub };
  };
}
