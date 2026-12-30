import { Index } from "../lab.tsx";
import { tickets } from "../registry.ts";
export function LabIndex() {
  return <Index tickets={tickets} />;
}
