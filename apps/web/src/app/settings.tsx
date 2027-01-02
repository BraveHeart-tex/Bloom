import { webRoutes } from "@bloom/contracts/web-routes";
import { summarizeCycles } from "@bloom/domain";
import { cn } from "cn";
import { type ReactNode, type RefObject, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Button } from "#ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "#ui/drawer";
import {
  BackIcon,
  ChevronIcon,
  HeartIcon,
  OfflineIcon,
  SignInIcon,
  SignOutIcon,
} from "#ui/icons";
import { Switch } from "#ui/switch";
import type { OfflineReadiness } from "../pwa/offline-readiness.ts";
import { useUpdateHold } from "../pwa/use-update-hold.ts";
import { failures } from "./access-screens.tsx";
import type { OpenedProps } from "./access-state.ts";
import {
  headerClassName,
  linkClassName,
  mainClassName,
  pageClassName,
} from "./class-names.ts";
import { CycleLength } from "./cycle-length.tsx";
import { FloatingAlert } from "./floating-alert.tsx";
import { MessagePresence } from "./moving-message.tsx";
import type { History } from "./history.ts";
import { OfflineUse } from "./offline-use.tsx";
import { opensHere } from "./opens-here.ts";
import { SettingsRow } from "./settings-row.tsx";
import { SignInAlert } from "./sign-in-alert.tsx";
import { UsualPeriodLength } from "./usual-period-length.tsx";

export const fromToday = "opened from Today";

const alertPlace = "top-[calc(var(--header-gap)+0.25rem)] mt-1 mb-2.5";
const noteClassName =
  "mx-3.5 text-xs leading-[1.35] font-bold text-muted-foreground";

export function Settings({
  access,
  view,
  history,
  readiness,
  backButton,
}: OpenedProps & {
  readonly history: Pick<
    History,
    "periods" | "sexualActivity" | "usualPeriodLength" | "cycleLength"
  >;
  readonly readiness: OfflineReadiness;
  readonly backButton?: RefObject<HTMLAnchorElement | null>;
}) {
  const navigate = useNavigate();
  const isFromToday = useLocation().state === fromToday;
  const { periods, sexualActivity, usualPeriodLength, cycleLength } = history;
  const averageDays =
    periods.kind === "read"
      ? summarizeCycles(periods.value.periods, periods.value.gaps).average
      : undefined;
  const average =
    averageDays === undefined
      ? undefined
      : `Your recorded cycles average ${String(averageDays)} days`;
  const [refused, setRefused] = useState<boolean>();
  const toggle = useRef<HTMLElement>(null);
  const isOn =
    sexualActivity.kind === "read" ? sexualActivity.value.enabled : undefined;
  const turn = async (enabled: boolean) => {
    setRefused(undefined);
    const { kind } = await view.account.setSexualActivityVisibility({
      enabled,
    });
    if (kind !== "committed") setRefused(enabled);
  };
  const isNotSaved = isOn !== undefined && refused === !isOn;
  useUpdateHold(isNotSaved);
  const [isAsking, setIsAsking] = useState(false);
  const signOutRow = useRef<HTMLButtonElement>(null);
  const signOut = () => {
    void access.signOut();
  };
  return (
    <div className={pageClassName}>
      <header className={headerClassName}>
        <Link
          ref={backButton}
          className={`${linkClassName} gap-0.5 text-lg`}
          to={webRoutes.today}
          replace
          onClick={(event) => {
            if (!isFromToday || !opensHere(event)) return;
            event.preventDefault();
            void navigate(-1);
          }}
        >
          <BackIcon />
          Today
        </Link>
        <h1 className="pointer-events-none absolute inset-x-0 text-center text-xl">
          Settings
        </h1>
      </header>
      <SignInAlert className={alertPlace} access={access} view={view} />
      <MessagePresence>
        {isNotSaved && (
          <FloatingAlert className={alertPlace}>
            <div className="min-w-0 flex-1 leading-[1.3]">
              <p className="font-extrabold">Not saved</p>
              <p className="text-sm font-semibold text-muted-foreground">
                Sexual activity is still {isOn ? "on" : "off"}.
              </p>
            </div>
            <Button
              size="compact"
              className="px-5 font-black shadow-none"
              onClick={() => {
                toggle.current?.focus();
                void turn(refused);
              }}
            >
              Retry
            </Button>
          </FloatingAlert>
        )}
      </MessagePresence>
      <main className={cn(mainClassName, "items-stretch px-4 pt-1.5")}>
        {(usualPeriodLength.kind === "read" || cycleLength.kind === "read") && (
          <Group title="Your cycle">
            <div className="divide-y divide-border rounded-xl bg-card shadow-card">
              {usualPeriodLength.kind === "read" && (
                <UsualPeriodLength
                  account={view.account}
                  days={usualPeriodLength.value.days}
                />
              )}
              {cycleLength.kind === "read" && (
                <CycleLength
                  account={view.account}
                  days={cycleLength.value.days}
                  average={average}
                />
              )}
            </div>
            {cycleLength.kind === "read" &&
              cycleLength.value.days !== undefined &&
              average && <p className={noteClassName}>{average}</p>}
          </Group>
        )}
        {isOn !== undefined && (
          <Group title="Sexual activity">
            <label
              htmlFor="log-sexual-activity"
              className="flex min-h-13 items-center gap-3 rounded-xl bg-card pr-3.5 pl-3 font-bold shadow-card"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-lilac text-lilac-foreground">
                <HeartIcon />
              </span>
              <span className="flex-1">Log sexual activity</span>
              <Switch
                ref={toggle}
                id="log-sexual-activity"
                checked={isOn}
                onCheckedChange={(enabled) => {
                  void turn(enabled);
                }}
                aria-describedby="sexual-activity-note"
              />
            </label>
            <p id="sexual-activity-note" className={noteClassName}>
              {isOn
                ? "Turning this off hides the section. Saved entries are kept."
                : "Turn this on to log encounters in a day. Any saved entries are kept while it’s off."}
            </p>
          </Group>
        )}
        {sexualActivity.kind === "storage-failed" && (
          <Group title="Sexual activity">
            <div className="flex items-center gap-3 rounded-xl bg-card px-3.5 py-3 shadow-card">
              <p
                role="alert"
                className="min-w-0 flex-1 text-sm leading-[1.35] font-semibold"
              >
                {failures["storage-failed"].message}
              </p>
              <Button
                size="compact"
                className="px-5 font-black shadow-none"
                onClick={() => {
                  window.location.reload();
                }}
              >
                Reload
              </Button>
            </div>
          </Group>
        )}
        <Group title="This app">
          <OfflineUse readiness={readiness} />
        </Group>
        <Group title="Your data">
          <div className="divide-y divide-border rounded-xl bg-card shadow-card">
            {view.session === "expired" && (
              <SettingsRow
                className="min-h-13.5"
                icon={<SignInIcon />}
                onClick={() => {
                  void access.startSignIn();
                }}
              >
                <span className="flex-1">
                  <span className="block leading-[1.3] font-extrabold text-accent-foreground">
                    Sign in again
                  </span>{" "}
                  <span className="block text-xs leading-[1.35] text-muted-foreground">
                    Session ended. Tracking still works.
                  </span>
                </span>
                <span className="text-muted-foreground">
                  <ChevronIcon />
                </span>
              </SettingsRow>
            )}
            <SettingsRow
              ref={signOutRow}
              icon={<SignOutIcon />}
              onClick={() => {
                if (access.isOnline()) {
                  signOut();
                } else {
                  setIsAsking(true);
                }
              }}
            >
              Sign out
            </SettingsRow>
          </div>
        </Group>
      </main>
      <Drawer open={isAsking} onOpenChange={setIsAsking}>
        <DrawerContent
          className="gap-5 px-6 pt-5 pb-[max(1.25rem,var(--inset-bottom))]"
          finalFocus={signOutRow}
        >
          <span className="flex size-13 shrink-0 items-center justify-center rounded-lg bg-butter text-butter-foreground [&_svg]:size-7">
            <OfflineIcon />
          </span>
          <div className="flex flex-col gap-2">
            <DrawerTitle>Sign out?</DrawerTitle>
            <DrawerDescription className="text-lg leading-[1.45] text-muted-foreground">
              Your history stays on this device. You need internet to sign in
              again.
            </DrawerDescription>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <Button className="shadow-none" onClick={signOut}>
              Sign out
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setIsAsking(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function Group({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="flex flex-col gap-1.5" aria-labelledby={id}>
      <h2
        className="ml-3.5 text-xs font-black tracking-[0.06em] text-muted-foreground uppercase"
        id={id}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
