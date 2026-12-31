import { useLayoutEffect } from "react";
import { DischargeDay } from "./discharge-day.tsx";

export function SmallPhotosEnlarged() {
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.fontSize = "150%";
    return () => {
      style.fontSize = "";
    };
  }, []);
  return <DischargeDay discharge={["creamy", "stretchy-egg-white-like"]} />;
}
