import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

export function Inserted({
  place,
  children,
}: {
  readonly place: (host: HTMLElement) => boolean;
  readonly children: ReactNode;
}) {
  const [host] = useState(() => {
    const element = document.createElement("div");
    element.className = "contents";
    return element;
  });
  useEffect(() => {
    if (place(host)) return undefined;
    const waiting = new MutationObserver(() => {
      if (place(host)) waiting.disconnect();
    });
    waiting.observe(document.body, { childList: true, subtree: true });
    return () => {
      waiting.disconnect();
    };
  }, [host, place]);
  return createPortal(children, host);
}
