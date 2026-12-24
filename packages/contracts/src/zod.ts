import { z } from "zod";

// CONSTRAINT: the CSP reports the `new Function` Zod tries when a schema is built, so every contract imports `z` from here. The `#zod` import also resolves when Node runs a script that loads a contract.
z.config({ jitless: true });

export { z };
