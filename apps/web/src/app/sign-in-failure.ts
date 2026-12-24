import type { SignInFailure } from "@bloom/contracts";

const parameter = "sign-in";

export function takeSignInFailure(): SignInFailure | undefined {
  const url = new URL(window.location.href);
  const failure = url.searchParams.get(parameter);
  if (failure === null) {
    return undefined;
  }
  url.searchParams.delete(parameter);
  window.history.replaceState(window.history.state, "", url);
  return failure === "refused" || failure === "failed" ? failure : undefined;
}
