import { useEffect } from "react";
import { holdUpdate } from "./update-hold.ts";

export function useUpdateHold(isUnsaved: boolean) {
  useEffect(() => (isUnsaved ? holdUpdate() : undefined), [isUnsaved]);
}
