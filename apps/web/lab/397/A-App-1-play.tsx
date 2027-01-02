import { webRoutes } from "@bloom/contracts/web-routes";
import { useLayoutEffect, useRef } from "react";
import { Link, NavLink, Router } from "react-router";
import { CalendarIcon, InsightsIcon, SettingsIcon, TodayIcon } from "#ui/icons";
import type { OpenedProps } from "../../src/app/access-state.ts";
import { Calendar } from "../../src/app/calendar.tsx";
import {
  headerClassName,
  mainClassName,
  pageClassName,
} from "../../src/app/class-names.ts";
import { weekdayDate } from "../../src/app/dates.ts";
import { useHistory } from "../../src/app/history.ts";
import { Insights } from "../../src/app/insights.tsx";
import { Settings } from "../../src/app/settings.tsx";
import { useTabPlaces } from "../../src/app/tab-places.ts";
import { Today } from "../../src/app/today.tsx";
import { readinessAt } from "../fixtures.ts";
import { animateInPlace } from "./in-place.ts";
import { type Place, tabPaths, usePlace } from "./navigation.ts";
import { account } from "./scene.ts";
import { Screens, useScreenMotion, useScreens } from "./screens.tsx";
import { springTo, still } from "./springs.ts";
import { Tuner } from "./tuner.tsx";
import { isInstant, springOf } from "./tuning.ts";

const nothing = () => undefined;
const finish = () => Promise.resolve();
const view: OpenedProps["view"] = {
  kind: "opened",
  account,
  session: "valid",
  problem: undefined,
  attempt: 0,
};
const access: OpenedProps["access"] = {
  view: () => view,
  subscribe: () => nothing,
  open: finish,
  refresh: finish,
  startSignIn: finish,
  dismissProblem: nothing,
  signOut: finish,
  isOnline: () => true,
  close: nothing,
};
const readiness = readinessAt("ready");

const tabs = [
  { name: "Today", path: webRoutes.today, Icon: TodayIcon },
  { name: "Calendar", path: webRoutes.calendar, Icon: CalendarIcon },
  { name: "Insights", path: webRoutes.insights, Icon: InsightsIcon },
];

const pillAt = (index: number) => ({ shift: index * 100, x: index * 4 });

function TabBar({
  path,
  onReopen,
}: {
  readonly path: string;
  readonly onReopen: () => void;
}) {
  const index = tabPaths.indexOf(path);
  const pill = useRef<HTMLSpanElement>(null);
  const last = useRef(index);
  const { shift, x } = pillAt(index);

  useLayoutEffect(() => {
    const before = last.current;
    last.current = index;
    if (before === index || isInstant() || !pill.current) return;
    void springTo(pill.current, pillAt(index), springOf("Pill: slide"), {
      from: still(pillAt(before)),
    });
  }, [index]);

  return (
    <div className="pointer-events-none sticky bottom-(--tab-bar-gap) z-10 mx-auto -mt-[calc(4rem+var(--tab-bar-gap))] mb-(--tab-bar-gap) w-full max-w-2xl pr-(--inset-right) pl-(--inset-left)">
      <nav
        className="pointer-events-auto mx-5.5 h-16 rounded-full border border-card bg-card/95 p-1.5 shadow-floating backdrop-blur-[20px] backdrop-saturate-[1.6]"
        aria-label="Main"
      >
        <ul className="relative flex h-full gap-1">
          <span
            ref={pill}
            data-pill
            className="absolute inset-y-0 left-0 w-[calc((100%-0.5rem)/3)] rounded-full bg-accent"
            style={{
              transform: `translateX(${String(shift)}%) translate(${String(x)}px, 0px)`,
            }}
          />
          {tabs.map(({ name, path: to, Icon }) => (
            <li className="flex-1" key={to}>
              <NavLink
                className="relative flex h-full rounded-full text-3xs font-extrabold text-muted-foreground aria-[current=page]:text-accent-foreground"
                to={to}
                aria-current={to === path ? "page" : undefined}
                onClick={(event) => {
                  if (to !== path) return;
                  event.preventDefault();
                  onReopen();
                }}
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

function App({ place }: { readonly place: Place }) {
  const history = useHistory(account);
  const screens = useScreens(place);
  const { returnToStart } = useTabPlaces(account, history);
  useScreenMotion(place, screens);

  const contents: Readonly<Record<string, React.ReactNode>> = {
    [webRoutes.today]: <Today account={account} history={history} />,
    [webRoutes.calendar]: <Calendar account={account} history={history} />,
    [webRoutes.insights]: <Insights account={account} history={history} />,
  };
  return (
    <div
      onClickCapture={({ target }) => {
        animateInPlace(target);
      }}
    >
      <Screens
        place={place}
        layers={screens.layers}
        shown={screens.shown}
        tabBar={<TabBar path={place.tab} onReopen={returnToStart} />}
        tab={(path) => (
          <div
            className={`${pageClassName} pb-[calc(4rem+var(--tab-bar-gap))]`}
          >
            {path === webRoutes.today && (
              <header className={`${headerClassName} z-10`}>
                <p className="pl-2 text-lg font-extrabold">
                  {weekdayDate(account.today())}
                </p>
                <Link
                  className="ml-auto flex size-11 items-center justify-center rounded-full bg-card text-card-foreground shadow-control"
                  to={webRoutes.settings}
                  aria-label="Settings"
                >
                  <SettingsIcon />
                </Link>
              </header>
            )}
            <main className={mainClassName}>{contents[path]}</main>
          </div>
        )}
        settings={
          <Settings
            access={access}
            view={view}
            history={history}
            readiness={readiness}
          />
        }
      />
      <Tuner />
    </div>
  );
}

export function MotionPlay() {
  const [place, navigator] = usePlace();
  return (
    <Router location={place.path} navigator={navigator}>
      <App place={place} />
    </Router>
  );
}
