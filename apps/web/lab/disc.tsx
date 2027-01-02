import { cn } from "cn";

export function Disc({ className }: { readonly className: string }) {
  return (
    <span
      className={cn(
        "absolute top-0.5 left-1/2 size-10 -translate-x-1/2 rounded-full",
        className,
      )}
    />
  );
}
