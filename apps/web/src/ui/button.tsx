import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center rounded-full border border-transparent font-extrabold whitespace-nowrap select-none [transition:scale_300ms_var(--ease-bounce),background-color_140ms_var(--ease-squish)] active:scale-95 active:duration-90 active:ease-squish active:after:absolute active:after:-inset-x-4 active:after:-inset-y-1 motion-reduce:transition-none motion-reduce:active:scale-none disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-action hover:bg-primary-hover active:bg-primary-pressed",
        destructive:
          "bg-destructive text-destructive-foreground active:bg-destructive-pressed",
        outline:
          "border-border text-accent-foreground hover:bg-accent active:bg-accent-pressed aria-expanded:bg-accent",
        secondary:
          "bg-secondary text-secondary-foreground active:bg-secondary-pressed",
        ghost:
          "text-accent-foreground hover:bg-accent active:bg-accent-pressed aria-expanded:bg-accent",
        link: "text-accent-foreground underline-offset-4 hover:underline active:bg-accent-pressed",
        google:
          "border-google-border bg-google text-google-foreground active:bg-google-pressed",
      },
      size: {
        default: "min-h-14 min-w-11 gap-2 px-6 text-xl",
        compact: "min-h-11 px-3.5 text-base",
        icon: "size-11",
      },
    },
    compoundVariants: [
      { variant: "google", size: "default", className: "gap-3.75 px-5" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
