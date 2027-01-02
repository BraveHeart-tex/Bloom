import { useLayoutEffect, useState } from "react";
import { NavigationType, useNavigationType } from "react-router";

export function useBrowserAnimatedBack() {
  const [didAnimate, setDidAnimate] = useState(false);
  useLayoutEffect(() => {
    const noteBack = (event: PopStateEvent) => {
      setDidAnimate(event.hasUAVisualTransition);
    };
    // CONSTRAINT: capture runs before the router's own popstate listener, which shows the next screen.
    window.addEventListener("popstate", noteBack, { capture: true });
    return () => {
      window.removeEventListener("popstate", noteBack, { capture: true });
    };
  }, []);
  return useNavigationType() === NavigationType.Pop && didAnimate;
}
