import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { cn } from "cn";
import type { ReactNode } from "react";
import { ChevronDownIcon } from "./icons.tsx";

export function Accordion(props: AccordionPrimitive.Root.Props) {
  return <AccordionPrimitive.Root data-slot="accordion" {...props} />;
}

export function AccordionItem({
  className,
  ...props
}: AccordionPrimitive.Item.Props) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn(
        "group/accordion-item border-border not-last:border-b",
        className,
      )}
      {...props}
    />
  );
}

export function AccordionTrigger({
  aside,
  className,
  ...props
}: AccordionPrimitive.Trigger.Props & { readonly aside: ReactNode }) {
  return (
    <div className="grid min-h-14 *:[grid-area:1/1]">
      <AccordionPrimitive.Header className="flex">
        <AccordionPrimitive.Trigger
          data-slot="accordion-trigger"
          className={cn("flex-1 px-4 text-left select-none", className)}
          {...props}
        />
      </AccordionPrimitive.Header>
      <div className="pointer-events-none flex items-center justify-end gap-3 py-1.5 pr-4 pl-28">
        {aside}
        <ChevronDownIcon className="size-4.5 shrink-0 text-muted-foreground group-data-open/accordion-item:rotate-180" />
      </div>
    </div>
  );
}

export function AccordionContent({
  className,
  ...props
}: AccordionPrimitive.Panel.Props) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className={cn("flex flex-col gap-4 px-4 pt-2 pb-4.5", className)}
      {...props}
    />
  );
}
