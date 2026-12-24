import { sessionStatus, signOut } from "./auth/session";
import { serve } from "./http/route";
import type { System } from "./system";

export function createApi(system: System) {
  return serve(
    new Map([
      ["POST /api/session/status", sessionStatus(system)],
      ["POST /api/session/sign-out", signOut()],
    ]),
  );
}
