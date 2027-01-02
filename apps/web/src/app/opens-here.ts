import type { MouseEvent } from "react";

export function opensHere(event: MouseEvent) {
  return (
    event.button === 0 &&
    !(event.metaKey || event.altKey || event.ctrlKey || event.shiftKey)
  );
}
