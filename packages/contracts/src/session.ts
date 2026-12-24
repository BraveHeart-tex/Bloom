import { z } from "zod";

export const emptyRequest = z.strictObject({});

export const signInCallbackQuery = z.object({
  code: z.string().min(1).max(2048),
  state: z.string().min(1).max(128),
});

export type SignInFailure = "refused" | "failed";

export type SessionStatus =
  | { state: "signed-in"; accountId: string; email: string }
  | { state: "signed-out" }
  | { state: "revoked" };
