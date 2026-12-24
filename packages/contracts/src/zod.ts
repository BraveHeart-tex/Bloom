import { z } from "zod";

// CONSTRAINT: the CSP reports the `new Function` Zod tries when a schema is built, so every contract imports `z` from here.
z.config({ jitless: true });

export { z };
