import { Overview } from "../lab.tsx";
import { tickets } from "../registry.ts";
export function LabOverview() {
  const ticket = tickets[428];
  if (!ticket) throw new Error("Missing production-screen fixtures");
  return <Overview id="428" ticket={ticket} />;
}
