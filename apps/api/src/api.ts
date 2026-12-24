import { sessionStatus, signOut } from "./auth/session";
import { callbackPath, signInCallback, signInStart } from "./auth/sign-in";
import { serve } from "./http/route";
import type { System } from "./system";

export function createApi(system: System) {
  return serve(
    new Map([
      ["GET /api/auth/start", signInStart(system)],
      [`GET ${callbackPath}`, signInCallback(system)],
      ["POST /api/session/status", sessionStatus(system)],
      ["POST /api/session/sign-out", signOut()],
    ]),
  );
}
