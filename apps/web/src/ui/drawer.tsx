import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { type RefObject, use, useRef } from "react";
import { LeavingScreen } from "../motion/leaving-screen.ts";
import { useUpdateHold } from "../pwa/use-update-hold.ts";

const overlayVariants = cva(
  "fixed inset-0 z-10 min-h-dvh opacity-[calc(1-var(--drawer-swipe-progress,0))] transition-opacity duration-large ease-large select-none data-ending-style:opacity-0 data-ending-style:duration-[calc(var(--drawer-swipe-strength,1)*var(--transition-duration-small))] data-ending-style:ease-small data-starting-style:opacity-0 data-swiping:duration-0 motion-reduce:transition-none supports-[-webkit-touch-callout:none]:absolute",
  {
    variants: {
      size: { content: "bg-foreground/34", full: "bg-foreground/28" },
    },
    defaultVariants: { size: "content" },
  },
);

const popupVariants = cva(
  "fixed inset-x-0 bottom-0 mx-auto flex max-w-2xl transform-[translateY(var(--drawer-swipe-movement-y,0px))] flex-col transition-transform duration-large ease-large outline-none will-change-transform after:absolute after:inset-x-0 after:top-full after:h-12 after:bg-inherit data-ending-style:transform-[translateY(100%)] data-ending-style:duration-[calc(var(--drawer-swipe-strength,1)*var(--transition-duration-small))] data-ending-style:ease-small data-starting-style:transform-[translateY(100%)] data-swiping:duration-0 motion-reduce:transition-none",
  {
    variants: {
      size: {
        content: "max-h-dvh rounded-t-4xl bg-card pt-2.5 text-card-foreground",
        full: "h-[calc(100dvh-var(--header-gap))] rounded-t-3xl bg-background pt-2 text-foreground",
      },
    },
    defaultVariants: { size: "content" },
  },
);

export const Drawer = DrawerPrimitive.Root;

function HoldUpdateWhileOpen() {
  useUpdateHold(true);
  return null;
}

export function DrawerContent({
  className,
  size,
  finalFocus,
  initialFocus,
  popupRef,
  children,
}: Pick<
  DrawerPrimitive.Popup.Props,
  "finalFocus" | "initialFocus" | "children"
> &
  VariantProps<typeof popupVariants> & {
    readonly className?: string;
    readonly popupRef?: RefObject<HTMLDivElement | null>;
  }) {
  const ownRef = useRef<HTMLDivElement>(null);
  const popup = popupRef ?? ownRef;
  // CONSTRAINT: the portal is outside the leaving screen, which can neither fade nor hide the sheet.
  const isScreenLeaving = use(LeavingScreen);
  if (isScreenLeaving) return null;
  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Backdrop
        forceRender
        className={overlayVariants({ size })}
      />
      <DrawerPrimitive.Viewport
        className="fixed inset-0 z-10"
        render={(props, { open }) => <div {...props} inert={!open} />}
      >
        <DrawerPrimitive.Popup
          ref={popup}
          initialFocus={initialFocus ?? popup}
          finalFocus={finalFocus}
          className={popupVariants({ size })}
        >
          <HoldUpdateWhileOpen />
          <span className="mx-auto h-1.25 w-9.5 shrink-0 rounded-full bg-border" />
          <DrawerPrimitive.Content
            className={cn(
              "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain",
              className,
            )}
          >
            {children}
          </DrawerPrimitive.Content>
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Viewport>
    </DrawerPrimitive.Portal>
  );
}

export function DrawerTitle(
  props: Omit<DrawerPrimitive.Title.Props, "className">,
) {
  return (
    <DrawerPrimitive.Title
      className="text-4xl leading-[1.15] font-black"
      {...props}
    />
  );
}

export const DrawerDescription = DrawerPrimitive.Description;
