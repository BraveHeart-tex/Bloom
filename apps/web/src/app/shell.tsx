import { webRoutes } from "@bloom/contracts/web-routes";
import { Link, NavLink, Outlet, useMatch } from "react-router";
import { CalendarIcon, InsightsIcon, SettingsIcon, TodayIcon } from "#ui/icons";
import type { OpenedProps } from "./access-state.ts";
import {
  headerClassName,
  mainClassName,
  pageClassName,
} from "./class-names.ts";
import { useToday, weekdayDate } from "./dates.ts";
import { SignInAlert } from "./sign-in-alert.tsx";

const tabs = [
  { name: "Today", path: webRoutes.today, Icon: TodayIcon },
  { name: "Calendar", path: webRoutes.calendar, Icon: CalendarIcon },
  { name: "Insights", path: webRoutes.insights, Icon: InsightsIcon },
];

export function Shell({ access, view }: OpenedProps) {
  const isToday = useMatch(webRoutes.today) !== null;
  const today = useToday(view.account);
  return (
    <div className={pageClassName}>
      {isToday && (
        <header className={`${headerClassName} z-10`}>
          <p className="pl-2 text-lg font-extrabold">{weekdayDate(today)}</p>
          <Link
            className="ml-auto flex size-11 items-center justify-center rounded-full bg-card text-card-foreground shadow-control"
            to={webRoutes.settings}
            aria-label="Settings"
          >
            <SettingsIcon />
          </Link>
        </header>
      )}
      <main className={mainClassName}>
        <Outlet />
      </main>
      <SignInAlert
        className="bottom-[calc(var(--tab-bar-gap)+4.75rem)] mb-3"
        access={access}
        view={view}
      />
      <nav
        className="sticky bottom-(--tab-bar-gap) mx-5.5 mb-(--tab-bar-gap) h-16 rounded-full border border-card bg-card/95 p-1.5 shadow-floating backdrop-blur-[20px] backdrop-saturate-[1.6]"
        aria-label="Main"
      >
        <ul className="flex h-full gap-1">
          {tabs.map(({ name, path, Icon }) => (
            <li className="flex-1" key={path}>
              <NavLink
                className="flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-3xs font-extrabold text-muted-foreground aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
                to={path}
              >
                <Icon />
                {name}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
