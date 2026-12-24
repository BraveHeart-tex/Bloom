import { z } from "zod";

export const emptyRequest = z.strictObject({});

export type SessionStatus =
  | { state: "signed-in"; accountId: string; email: string }
  | { state: "signed-out" }
  | { state: "revoked" };
