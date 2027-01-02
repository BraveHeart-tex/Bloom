import { AnimatePresence, motion, usePresenceData } from "motion/react";
import { type ReactNode, use, useRef } from "react";
import { LeavingScreen } from "../motion/leaving-screen.ts";
import { motionValues } from "../motion/motion-values.ts";
import { pageClassName } from "./class-names.ts";
import { useOutgoingScreen } from "./outgoing-screen.ts";

const { springs, tabRise } = motionValues;

export function TabScreens({
  path,
  isInstant,
  children,
}: {
  readonly path: string;
  readonly isInstant: boolean;
  readonly children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false} custom={isInstant}>
      <TabScreen key={path}>{children}</TabScreen>
    </AnimatePresence>
  );
}

function TabScreen({ children }: { readonly children: ReactNode }) {
  const isInstant = usePresenceData() === true;
  const ref = useRef<HTMLDivElement>(null);
  const { isLeaving, contentStyle } = useOutgoingScreen(ref);
  const isShellLeaving = use(LeavingScreen);
  return (
    <motion.div
      ref={ref}
      className={
        isLeaving ? "fixed inset-0 overflow-hidden" : "flex flex-1 flex-col"
      }
      hidden={isLeaving && isInstant}
      initial={isInstant ? false : { opacity: 0, y: tabRise }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 0, transition: springs["fade-out"] }}
      transition={springs.small}
    >
      <div
        className={
          isLeaving
            ? `${pageClassName} pb-[calc(4rem+var(--tab-bar-gap))]`
            : "flex flex-1 flex-col"
        }
        style={contentStyle}
      >
        <LeavingScreen value={isLeaving || isShellLeaving}>
          {children}
        </LeavingScreen>
      </div>
    </motion.div>
  );
}
