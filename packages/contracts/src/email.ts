import { z } from "./zod";

export const canonicalEmail = z.email().max(254).toLowerCase();
