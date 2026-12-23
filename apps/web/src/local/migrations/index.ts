import type { Migration } from "./migration";
import { v1 } from "./v1";

export type { Migration } from "./migration";

export const accountMigrations: readonly Migration[] = [v1];
