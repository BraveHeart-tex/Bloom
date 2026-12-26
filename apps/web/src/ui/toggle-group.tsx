import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const toggleGroupVariants = cva("", {
  variants: {
    variant: {
      tile: "grid grid-cols-4 gap-x-1 gap-y-3.5",
      "wide-tile": "grid grid-cols-2 gap-x-2 gap-y-3.5",
      segment: "flex shrink-0 rounded-full bg-muted px-0.5",
    },
  },
});

const toggleGroupItemVariants = cva(
  "group/toggle flex items-center font-bold select-none data-pressed:font-black [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        tile: "min-h-18 min-w-0 flex-col gap-2 text-xs leading-[1.15]",
        "wide-tile": "min-h-13 min-w-0 gap-3 text-left text-md font-extrabold",
        segment:
          "h-11 min-w-11 flex-auto justify-center px-0.5 whitespace-nowrap",
      },
    },
  },
);

type Variant = Required<VariantProps<typeof toggleGroupVariants>>;

export function ToggleGroup({
  className,
  variant,
  ...props
}: ToggleGroupPrimitive.Props & Variant) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      className={cn(toggleGroupVariants({ variant }), className)}
      {...props}
    />
  );
}

export function ToggleGroupItem({
  className,
  variant,
  ...props
}: TogglePrimitive.Props & Variant) {
  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      className={cn(toggleGroupItemVariants({ variant }), className)}
      {...props}
    />
  );
}
