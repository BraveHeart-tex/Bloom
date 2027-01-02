import { AnimatePresence, motion, usePresenceData } from "motion/react";
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { cn } from "cn";
import { LeavingScreen } from "../motion/leaving-screen.ts";
import { motionValues } from "../motion/motion-values.ts";
import { useOutgoingScreen } from "./outgoing-screen.ts";

const { springs, todayUnderSettings } = motionValues;

const away = {
  tabs: { x: `-${todayUnderSettings.left}`, scale: todayUnderSettings.scale },
  settings: { x: "100%", scale: 1 },
};
const inPlace = { x: "0%", scale: 1 };

function useSlide() {
  const isInstant = usePresenceData() === true;
  return {
    isInstant,
    transition: isInstant ? ({ type: false } as const) : springs.large,
  };
}

export function useScreenChange(isSettings: boolean) {
  const tabsScreen = useRef<HTMLDivElement>(null);
  const settingsButton = useRef<HTMLAnchorElement>(null);
  const backButton = useRef<HTMLAnchorElement>(null);
  const wasSettings = useRef(isSettings);

  // CONSTRAINT: call after useTabPlaces, whose effect first restores the scroll position read here.
  useLayoutEffect(() => {
    if (wasSettings.current === isSettings) return;
    wasSettings.current = isSettings;
    if (tabsScreen.current)
      tabsScreen.current.style.transformOrigin = isSettings
        ? ""
        : `center calc(${String(document.documentElement.scrollTop)}px + 50dvh)`;
    const opener = isSettings ? backButton : settingsButton;
    opener.current?.focus({
      preventScroll: true,
      // CONSTRAINT: WebKit shows the keyboard ring after any scripted focus, also after a tap.
      focusVisible: document.activeElement?.matches(":focus-visible") ?? false,
    });
  }, [isSettings]);

  return { tabsScreen, settingsButton, backButton };
}

export function Screens({
  isSettings,
  isInstant,
  tabsScreen,
  children,
}: {
  readonly isSettings: boolean;
  readonly isInstant: boolean;
  readonly tabsScreen: RefObject<HTMLDivElement | null>;
  readonly children: ReactNode;
}) {
  const settingsScreen = useRef<HTMLDivElement>(null);
  return (
    <div className="isolate overflow-x-clip">
      <AnimatePresence initial={false} custom={isInstant}>
        {isSettings ? (
          <Screen
            key="settings"
            ref={settingsScreen}
            className="z-20 min-h-dvh bg-background"
            away={away.settings}
          >
            {children}
          </Screen>
        ) : (
          <Screen key="tabs" ref={tabsScreen} away={away.tabs}>
            {children}
          </Screen>
        )}
        {isSettings && <Dim key="dim" />}
      </AnimatePresence>
    </div>
  );
}

function Dim() {
  const { isInstant, transition } = useSlide();
  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-10 bg-foreground"
      initial={isInstant ? false : { opacity: 0 }}
      animate={{ opacity: todayUnderSettings.dim }}
      exit={{ opacity: 0, transition }}
      transition={transition}
    />
  );
}

function Screen({
  ref,
  className,
  away: outside,
  children,
}: {
  readonly ref: RefObject<HTMLDivElement | null>;
  readonly className?: string;
  readonly away: (typeof away)[keyof typeof away];
  readonly children: ReactNode;
}) {
  const { isInstant, transition } = useSlide();
  const { isLeaving, contentStyle } = useOutgoingScreen(ref);
  return (
    <motion.div
      ref={ref}
      className={cn(
        isLeaving ? "fixed inset-0 overflow-hidden" : "relative",
        className,
      )}
      hidden={isLeaving && isInstant}
      initial={isInstant ? false : outside}
      animate={inPlace}
      exit={{ ...outside, transition }}
      transition={transition}
    >
      <LeavingScreen value={isLeaving}>
        <div style={contentStyle}>{children}</div>
      </LeavingScreen>
    </motion.div>
  );
}
