import type { z } from "zod";

export type RequestSchema<Input> = z.ZodType<Input>;

export type ApiErrorCode =
  | "invalid-request"
  | "forbidden-origin"
  | "not-found"
  | "too-large"
  | "unsupported-media-type"
  | "rate-limited"
  | "internal";
