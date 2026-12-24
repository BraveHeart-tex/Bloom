import { z } from "./zod";

export type RequestSchema<Input> = z.ZodType<Input>;

export type ReplySchema<Reply> = z.ZodType<Reply>;

export const errorReply = z.object({
  error: z.enum([
    "invalid-request",
    "forbidden-origin",
    "not-found",
    "too-large",
    "unsupported-media-type",
    "rate-limited",
    "internal",
  ]),
});

export type ApiErrorCode = z.infer<typeof errorReply>["error"];
