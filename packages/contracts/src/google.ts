import { z } from "./zod";
import { canonicalEmail } from "./email";

export const googleTokenReply = z.object({ id_token: z.string().min(1) });

export const googleIdentityClaims = z.object({
  sub: z.string().min(1).max(255),
  email: canonicalEmail,
  email_verified: z.boolean(),
  nonce: z.string(),
});
