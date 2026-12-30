import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "cn";

export function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch flex h-11 w-13 shrink-0 items-center rounded-full",
        className,
      )}
      {...props}
    >
      <span className="flex h-8 w-13 items-center rounded-full bg-switch-off p-0.5 group-data-checked/switch:bg-primary">
        <SwitchPrimitive.Thumb className="size-7 rounded-full bg-card shadow-control transition-transform duration-140 ease-squish data-checked:translate-x-5 motion-reduce:transition-none" />
      </span>
    </SwitchPrimitive.Root>
  );
}
