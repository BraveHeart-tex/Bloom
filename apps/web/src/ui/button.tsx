import { Button as BaseButton } from "@base-ui/react/button";
import type { ComponentProps } from "react";
import "./button.css";

type ButtonProps = Omit<ComponentProps<typeof BaseButton>, "className">;

export function Button(props: ButtonProps) {
  return <BaseButton className="button" {...props} />;
}
