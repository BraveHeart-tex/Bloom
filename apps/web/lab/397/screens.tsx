import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Place } from "./navigation.ts";
import { tabPaths } from "./navigation.ts";
import { type Motion, springTo, still, stop } from "./springs.ts";
import { springOf, valueOf } from "./tuning.ts";

type Layers = RefObject<Map<string, HTMLDivElement>>;

const below = "below";
const dim = "dim";

function layersFor({ path, tab, move }: Place, shown: readonly string[]) {
  switch (move) {
    case "none":
      return [path];
    case "tab":
      return [...shown, path];
    case "push":
    case "pop":
      return [tab, webRoutes.settings];
  }
}

export function useScreens(place: Place) {
  const layers: Layers = useRef(new Map<string, HTMLDivElement>());
  const [shown, setShown] = useState<readonly string[]>([place.path]);
  const [seen, setSeen] = useState(place);

  if (seen !== place) {
    setSeen(place);
    setShown([...new Set(layersFor(place, shown))]);
  }

  return { layers, shown, setShown };
}

const shrunk = () => ({
  shift: -valueOf("Push: Today moves"),
  scale: 1 - valueOf("Push: Today shrinks") / 100,
});
const inPlace = { shift: 0, scale: 1 };

export function useScreenMotion(
  place: Place,
  { layers, shown, setShown }: ReturnType<typeof useScreens>,
) {
  const last = useRef(place);

  useLayoutEffect(() => {
    const before = last.current;
    last.current = place;
    if (before === place) return;
    const layer = (name: string) => layers.current.get(name);
    const leaves = (path: string) => (isDone: boolean) => {
      if (isDone) setShown((paths) => paths.filter((other) => other !== path));
    };
    const settings = layer(webRoutes.settings);
    const tabs = layer(below);
    const shade = layer(dim);
    const arriving = layer(place.path);

    if (place.move === "none") {
      for (const element of layers.current.values()) stop(element);
      return;
    }

    const frozen =
      place.move === "tab"
        ? layer(before.path)
        : place.move === "push"
          ? tabs
          : settings;
    if (frozen) frozen.scrollTop = place.leftAt;

    if (place.move === "tab") {
      if (arriving) {
        const from: Motion = still({
          opacity: 0,
          y: valueOf("Tab: rise"),
        });
        void springTo(arriving, { opacity: 1, y: 0 }, springOf("Tab: appear"), {
          from,
        });
      }
      const leaving = layer(before.path);
      if (leaving)
        void springTo(
          leaving,
          { opacity: 0, y: 0 },
          springOf("Tab: fade out"),
          { holds: true },
        ).then(leaves(before.path));
      return;
    }

    const isPush = place.move === "push";
    const spring = springOf("Push: slide");
    const shade0 = { opacity: valueOf("Push: Today dims") / 100 };
    if (tabs) {
      tabs.style.transformOrigin = isPush
        ? "50% 50%"
        : `50% ${String(document.documentElement.scrollTop + window.innerHeight / 2)}px`;
      const moved = springTo(tabs, isPush ? shrunk() : inPlace, spring, {
        from: still(isPush ? inPlace : shrunk()),
        holds: isPush,
      });
      if (isPush) void moved.then(leaves(before.path));
    }
    if (shade)
      void springTo(shade, isPush ? shade0 : { opacity: 0 }, spring, {
        from: still(isPush ? { opacity: 0 } : shade0),
      });
    if (settings) {
      const moved = springTo(settings, { shift: isPush ? 0 : 100 }, spring, {
        from: still({ shift: isPush ? 100 : 0 }),
        holds: !isPush,
      });
      if (!isPush) void moved.then(leaves(webRoutes.settings));
    }
  }, [place, layers, setShown]);

  return shown;
}

function Layer({
  name,
  layers,
  isLeaving,
  className,
  children,
}: {
  readonly name: string;
  readonly layers: Layers;
  readonly isLeaving: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      ref={(element) => {
        if (!element) return;
        const { current } = layers;
        current.set(name, element);
        return () => {
          current.delete(name);
        };
      }}
      data-layer={name}
      data-leaving={isLeaving || undefined}
      inert={isLeaving}
      aria-hidden={isLeaving || undefined}
      className={cn(
        isLeaving ? "fixed inset-0 overflow-hidden" : "relative",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Screens({
  place,
  layers,
  shown,
  tabBar,
  tab,
  settings,
}: {
  readonly place: Place;
  readonly layers: Layers;
  readonly shown: readonly string[];
  readonly tabBar: ReactNode;
  readonly tab: (path: string) => ReactNode;
  readonly settings: ReactNode;
}) {
  const isOnSettings = place.path === webRoutes.settings;
  const tabsShown = tabPaths.filter((path) => shown.includes(path));
  return (
    <div className="isolate overflow-x-clip">
      {tabsShown.length > 0 && (
        <Layer
          key={below}
          name={below}
          layers={layers}
          isLeaving={isOnSettings}
          className="z-0"
        >
          {tabsShown.map((path) => (
            <Layer
              key={path}
              name={path}
              layers={layers}
              isLeaving={!isOnSettings && path !== place.path}
            >
              {tab(path)}
            </Layer>
          ))}
          {tabBar}
        </Layer>
      )}
      <div
        ref={(element) => {
          if (element) layers.current.set(dim, element);
        }}
        className="pointer-events-none fixed inset-0 z-10 bg-foreground opacity-0"
      />
      {shown.includes(webRoutes.settings) && (
        <Layer
          key={webRoutes.settings}
          name={webRoutes.settings}
          layers={layers}
          isLeaving={!isOnSettings}
          className="z-20 min-h-dvh bg-background"
        >
          {settings}
        </Layer>
      )}
    </div>
  );
}
