import { webRoutes } from "@bloom/contracts/web-routes";
import { motion } from "motion/react";
import { useState } from "react";
import type { MouseEvent, RefObject } from "react";
import { Link, NavLink, matchPath, useLocation, useOutlet } from "react-router";
import { CalendarIcon, InsightsIcon, SettingsIcon, TodayIcon } from "#ui/icons";
import { motionValues } from "../motion/motion-values.ts";
import type { OpenedProps } from "./access-state.ts";
import {
  headerClassName,
  mainClassName,
  pageClassName,
} from "./class-names.ts";
import { useToday, weekdayDate } from "./dates.ts";
import { opensHere } from "./opens-here.ts";
import { fromToday } from "./settings.tsx";
import { SignInAlert } from "./sign-in-alert.tsx";
import { TabScreens } from "./tab-screens.tsx";

const tabs = [
  { name: "Today", path: webRoutes.today, Icon: TodayIcon },
  { name: "Calendar", path: webRoutes.calendar, Icon: CalendarIcon },
  { name: "Insights", path: webRoutes.insights, Icon: InsightsIcon },
];

function TabPill({
  openTab,
  isInstant,
}: {
  readonly openTab: number;
  readonly isInstant: boolean;
}) {
  const [pill, setPill] = useState({ openTab, jumps: 0 });
  if (pill.openTab !== openTab)
    setPill({ openTab, jumps: pill.jumps + Number(isInstant) });
  return (
    <motion.li
      key={pill.jumps}
      className="absolute inset-y-0 left-0 w-[calc((100%+0.25rem)/3)] pr-1"
      aria-hidden="true"
      initial={false}
      animate={{ x: `${String(openTab * 100)}%` }}
      transition={motionValues.springs.small}
    >
      <span className="block h-full rounded-full bg-accent" />
    </motion.li>
  );
}

export function Shell({
  access,
  view,
  isInstant,
  settingsButton,
  onReopenTab,
}: OpenedProps & {
  readonly isInstant: boolean;
  readonly settingsButton?: RefObject<HTMLAnchorElement | null>;
  readonly onReopenTab: () => void;
}) {
  const { pathname } = useLocation();
  const isOn = (path: string) => matchPath(path, pathname) !== null;
  const openTab = tabs.findIndex(({ path }) => isOn(path));
  const today = useToday(view.account);
  const screen = useOutlet();
  const chooseTab = (event: MouseEvent) => {
    if (opensHere(event) && event.currentTarget.hasAttribute("aria-current"))
      onReopenTab();
  };
  return (
    <div className={pageClassName}>
      <TabScreens path={pathname} isInstant={isInstant}>
        {isOn(webRoutes.today) && (
          <header className={`${headerClassName} z-10`}>
            <p className="pl-2 text-lg font-extrabold">{weekdayDate(today)}</p>
            <Link
              ref={settingsButton}
              className="ml-auto flex size-11 items-center justify-center rounded-full bg-card text-card-foreground shadow-control"
              to={webRoutes.settings}
              state={fromToday}
              aria-label="Settings"
            >
              <SettingsIcon />
            </Link>
          </header>
        )}
        <main className={mainClassName}>{screen}</main>
      </TabScreens>
      <SignInAlert
        className="bottom-[calc(var(--tab-bar-gap)+4.75rem)] mb-3"
        access={access}
        view={view}
      />
      <nav
        className="sticky bottom-(--tab-bar-gap) mx-5.5 mb-(--tab-bar-gap) h-16 rounded-full border border-card bg-card/95 p-1.5 shadow-floating backdrop-blur-[20px] backdrop-saturate-[1.6]"
        aria-label="Main"
      >
        <ul className="relative flex h-full gap-1">
          {openTab >= 0 && <TabPill openTab={openTab} isInstant={isInstant} />}
          {tabs.map(({ name, path, Icon }) => (
            <li className="flex-1" key={path}>
              <NavLink
                className="relative flex h-full rounded-full text-3xs font-extrabold text-muted-foreground aria-[current=page]:text-accent-foreground"
                to={path}
                onClick={chooseTab}
              >
                <span className="relative m-auto flex flex-col items-center gap-0.5">
                  <Icon />
                  {name}
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
