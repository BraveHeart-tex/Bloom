import { exportJWK, generateKeyPair, SignJWT } from "jose";

const issuer = "https://accounts.google.com";
const keyId = "test-key";

export async function fakeGoogle(clientId: string) {
  const [trusted, untrusted] = await Promise.all([
    generateKeyPair("RS256"),
    generateKeyPair("RS256"),
  ]);
  const jwk = { ...(await exportJWK(trusted.publicKey)), kid: keyId };
  let idToken = "";
  let tokenStatus = 200;
  const exchanges: URLSearchParams[] = [];

  return {
    exchanges,
    reset() {
      idToken = "";
      tokenStatus = 200;
      exchanges.length = 0;
    },
    refuseCode() {
      tokenStatus = 400;
    },
    async issue(
      claims: Record<string, unknown>,
      { nowSeconds, forged = false }: { nowSeconds: number; forged?: boolean },
    ) {
      idToken = await new SignJWT({
        iss: issuer,
        aud: clientId,
        iat: nowSeconds,
        exp: nowSeconds + 3600,
        email_verified: true,
        ...claims,
      })
        .setProtectedHeader({ alg: "RS256", kid: keyId })
        .sign(forged ? untrusted.privateKey : trusted.privateKey);
    },
    fetch: async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> => {
      const request = new Request(input, init);
      if (request.url === "https://www.googleapis.com/oauth2/v3/certs") {
        return Response.json({ keys: [jwk] });
      }
      if (
        request.url === "https://oauth2.googleapis.com/token" &&
        request.method === "POST"
      ) {
        exchanges.push(new URLSearchParams(await request.text()));
        return Response.json({ id_token: idToken }, { status: tokenStatus });
      }
      throw new Error(`Unexpected outbound request to ${request.url}`);
    },
  };
}
