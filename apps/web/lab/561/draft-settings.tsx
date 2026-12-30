import { webRoutes } from "@bloom/contracts/web-routes";
import { Switch } from "@base-ui/react/switch";
import { useState } from "react";
import { Route, Router, Routes } from "react-router";
import { Button } from "#ui/button";
import type { OpenedProps } from "../../src/app/access-state.ts";
import { Settings } from "../../src/app/settings.tsx";
import { account } from "./encounters.ts";
import { HeartIcon } from "./heart-icons.tsx";
import { Inserted } from "./inserted.tsx";

const doNothing = () => undefined;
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
  subscribe: () => doNothing,
  open: finish,
  refresh: finish,
  startSignIn: finish,
  dismissProblem: doNothing,
  signOut: finish,
  isOnline: () => true,
  close: doNothing,
};
const navigator = {
  createHref: () => "#",
  go: doNothing,
  push: doNothing,
  replace: doNothing,
};

function aboveYourData(host: HTMLElement) {
  const main = document.querySelector("main");
  main?.prepend(host);
  return main !== null;
}

function belowHeader(host: HTMLElement) {
  const main = document.querySelector("main");
  main?.before(host);
  return main !== null;
}

export function DraftSettings({
  isOn,
  isNotSaved = false,
}: {
  readonly isOn: boolean;
  readonly isNotSaved?: boolean;
}) {
  const [isEnabled, setIsEnabled] = useState(isOn);
  return (
    <Router location={webRoutes.settings} navigator={navigator}>
      <Routes>
        <Route
          path={webRoutes.settings}
          element={<Settings access={access} view={view} />}
        />
      </Routes>
      {isNotSaved && (
        <Inserted place={belowHeader}>
          <div
            role="alert"
            className="sticky top-[calc(var(--header-gap)+0.25rem)] z-10 mx-4 mt-1 mb-2.5 flex min-h-16 items-center gap-3 rounded-2xl bg-card py-2.5 pr-2.5 pl-3.5 shadow-floating ring-2 ring-destructive"
          >
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blush font-black text-destructive"
            >
              !
            </span>
            <div className="min-w-0 flex-1 leading-[1.3]">
              <p className="font-extrabold">Not saved</p>
              <p className="text-sm font-semibold text-muted-foreground">
                Sexual activity is still on.
              </p>
            </div>
            <Button size="compact" className="px-5 font-black shadow-none">
              Retry
            </Button>
          </div>
        </Inserted>
      )}
      <Inserted place={aboveYourData}>
        <section
          className="flex flex-col gap-1.5"
          aria-labelledby="sexual-activity"
        >
          <h2
            className="ml-3.5 text-xs font-black tracking-[0.06em] text-muted-foreground uppercase"
            id="sexual-activity"
          >
            Sexual activity
          </h2>
          <label
            htmlFor="log-sexual-activity"
            className="flex min-h-13 items-center gap-3 rounded-xl bg-card pr-3.5 pl-3 font-bold shadow-card"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-lilac text-lilac-foreground">
              <HeartIcon />
            </span>
            <span className="flex-1">Log sexual activity</span>
            <Switch.Root
              id="log-sexual-activity"
              checked={isEnabled}
              onCheckedChange={setIsEnabled}
              aria-describedby="sexual-activity-note"
              className="group/switch flex h-11 w-13 shrink-0 items-center rounded-full"
            >
              <span className="flex h-8 w-13 items-center rounded-full bg-switch-off p-0.5 group-data-checked/switch:bg-primary">
                <Switch.Thumb className="size-7 rounded-full bg-card shadow-control transition-transform duration-140 ease-squish data-checked:translate-x-5 motion-reduce:transition-none" />
              </span>
            </Switch.Root>
          </label>
          <p
            id="sexual-activity-note"
            className="mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground"
          >
            {isEnabled
              ? "Turning this off hides the section. Saved entries are kept."
              : "Turn this on to log encounters in a day. Any saved entries are kept while it’s off."}
          </p>
        </section>
      </Inserted>
    </Router>
  );
}
