import { webRoutes } from "@bloom/contracts/web-routes";
import { useEffect, useMemo, useState } from "react";
import type { Navigator, To } from "react-router";
import { isInstant, tune } from "./tuning.ts";

export const tabPaths: readonly string[] = [
  webRoutes.today,
  webRoutes.calendar,
  webRoutes.insights,
];

interface Entry {
  readonly path: string;
  readonly from?: string | undefined;
}

export interface Place extends Entry {
  readonly tab: string;
  readonly move: "none" | "tab" | "push" | "pop";
  readonly leftAt: number;
}

const depthOf = (path: string) => (tabPaths.includes(path) ? 0 : 1);

const entryNow = (): Entry => {
  const state = window.history.state as Partial<Entry> | null;
  return { path: state?.path ?? webRoutes.today, from: state?.from };
};

const pathOf = (to: To) =>
  typeof to === "string" ? to : (to.pathname ?? webRoutes.today);

function placeAt(entry: Entry, before: Place | undefined, moves: boolean) {
  const change = before ? depthOf(entry.path) - depthOf(before.path) : 0;
  const kind = change > 0 ? "push" : change < 0 ? "pop" : "tab";
  return {
    ...entry,
    tab: tabPaths.includes(entry.path)
      ? entry.path
      : (before?.tab ?? webRoutes.today),
    move: moves && before?.path !== entry.path ? kind : "none",
    leftAt: Math.max(document.documentElement.scrollTop, 0),
  } satisfies Place;
}

export function usePlace(): readonly [Place, Navigator] {
  const [place, setPlace] = useState<Place>(() =>
    placeAt(entryNow(), undefined, false),
  );

  useEffect(() => {
    const goBack = (event: PopStateEvent) => {
      const report = (event as { hasUAVisualTransition?: boolean })
        .hasUAVisualTransition;
      tune({
        lastBack:
          report === undefined
            ? "Last back: the browser reports nothing, so Bloom animated."
            : report
              ? "Last back: the browser animated it, so Bloom did not."
              : "Last back: the browser did not animate it, so Bloom did.",
      });
      const moves = report !== true && !isInstant();
      const next = (before: Place) => placeAt(entryNow(), before, moves);
      setPlace(next);
    };
    window.addEventListener("popstate", goBack);
    return () => {
      window.removeEventListener("popstate", goBack);
    };
  }, []);

  const navigator = useMemo<Navigator>(() => {
    const open = (entry: Entry, isNew: boolean) => {
      if (isNew) window.history.pushState(entry, "");
      else window.history.replaceState(entry, "");
      setPlace((before) => placeAt(entry, before, !isInstant()));
    };
    return {
      createHref: () => "#",
      go: (steps) => {
        window.history.go(steps);
      },
      replace: (to) => {
        open({ path: pathOf(to) }, false);
      },
      push: (to) => {
        const path = pathOf(to);
        const now = entryNow();
        const leavesSettings =
          now.path === webRoutes.settings && path === webRoutes.today;
        if (!leavesSettings) open({ path, from: now.path }, true);
        else if (now.from === webRoutes.today) window.history.back();
        else open({ path }, false);
      },
    };
  }, []);

  return [place, navigator];
}
