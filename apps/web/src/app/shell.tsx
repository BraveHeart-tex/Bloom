import { webRoutes } from "@bloom/contracts/web-routes";
import { useRef } from "react";
import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Link, NavLink, Outlet, useMatch, useNavigate } from "react-router";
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

function canSlide() {
  return (
    "startViewTransition" in document &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function opensHere(event: MouseEvent) {
  return (
    event.button === 0 &&
    !(event.metaKey || event.altKey || event.ctrlKey || event.shiftKey)
  );
}

function ignoreSkippedSlide() {
  return undefined;
}

export function Shell({
  access,
  view,
  onReopenTab,
}: OpenedProps & { readonly onReopenTab: () => void }) {
  const isToday = useMatch(webRoutes.today) !== null;
  const today = useToday(view.account);
  const navigate = useNavigate();
  const waitingSlides = useRef(0);
  const slideTo = (path: string) => (event: MouseEvent) => {
    const isCurrent = event.currentTarget.hasAttribute("aria-current");
    if (!opensHere(event)) return;
    const anotherTabWillOpen = waitingSlides.current > 0;
    if (isCurrent && !anotherTabWillOpen) {
      onReopenTab();
      return;
    }
    if (!canSlide()) return;
    event.preventDefault();
    waitingSlides.current += 1;
    const { ready } = document.startViewTransition(() => {
      waitingSlides.current -= 1;
      flushSync(() => {
        void navigate(path, { replace: path === location.pathname });
      });
    });
    ready.catch(ignoreSkippedSlide);
  };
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
                className="group relative flex h-full rounded-full text-3xs font-extrabold text-muted-foreground aria-[current=page]:text-accent-foreground"
                to={path}
                onClick={slideTo(path)}
              >
                <span className="absolute inset-0 hidden rounded-full bg-accent [view-transition-name:tab-pill] group-aria-[current=page]:block" />
                <span
                  className="relative m-auto flex flex-col items-center gap-0.5"
                  style={{ viewTransitionName: `tab-${name.toLowerCase()}` }}
                >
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
