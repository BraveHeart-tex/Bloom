import { z } from "./zod";

export const emptyRequest = z.strictObject({});

export const signInCallbackQuery = z.object({
  code: z.string().min(1).max(2048),
  state: z.string().min(1).max(128),
});

export type SignInFailure = "refused" | "failed";

export const signOutReply = z.object({ state: z.literal("signed-out") });

export const sessionStatusReply = z.discriminatedUnion("state", [
  z.object({
    state: z.literal("signed-in"),
    accountId: z.string().min(1),
    email: z.string().min(1),
  }),
  signOutReply,
  z.object({ state: z.literal("revoked") }),
]);

export type SessionStatus = z.infer<typeof sessionStatusReply>;
