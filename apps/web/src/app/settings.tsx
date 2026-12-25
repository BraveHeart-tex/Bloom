import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, type Ref, useRef, useState } from "react";
import { Link } from "react-router";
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
  OfflineIcon,
  SignInIcon,
  SignOutIcon,
} from "#ui/icons";
import type { OpenedProps } from "./access-state.ts";
import {
  headerClassName,
  linkClassName,
  mainClassName,
  pageClassName,
} from "./class-names.ts";
import { SignInAlert } from "./sign-in-alert.tsx";

export function Settings({ access, view }: OpenedProps) {
  const [isAsking, setIsAsking] = useState(false);
  const signOutRow = useRef<HTMLButtonElement>(null);
  const signOut = () => {
    void access.signOut();
  };
  return (
    <div className={pageClassName}>
      <header className={headerClassName}>
        <Link
          className={`${linkClassName} gap-0.5 text-lg`}
          to={webRoutes.today}
        >
          <BackIcon />
          Today
        </Link>
        <h1 className="pointer-events-none absolute inset-x-0 text-center text-xl">
          Settings
        </h1>
      </header>
      <SignInAlert
        className="top-[calc(var(--header-gap)+0.25rem)] mt-1 mb-2.5"
        access={access}
        view={view}
      />
      <main className={cn(mainClassName, "items-stretch px-4 pt-1.5")}>
        <section className="flex flex-col gap-1.5" aria-labelledby="your-data">
          <h2
            className="ml-3.5 text-xs font-black tracking-[0.06em] text-muted-foreground uppercase"
            id="your-data"
          >
            Your data
          </h2>
          <div className="divide-y divide-border rounded-xl bg-card shadow-card">
            {view.session === "expired" && (
              <Row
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
              </Row>
            )}
            <Row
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
            </Row>
          </div>
        </section>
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

function Row({
  ref,
  className,
  icon,
  onClick,
  children,
}: {
  readonly ref?: Ref<HTMLButtonElement>;
  readonly className?: string;
  readonly icon: ReactNode;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        "flex min-h-11.5 w-full items-center gap-3 py-1.5 pr-3.5 pl-3 text-left font-bold first:rounded-t-xl last:rounded-b-xl focus-visible:-outline-offset-2",
        className,
      )}
      onClick={onClick}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-accent text-accent-foreground">
        {icon}
      </span>
      {children}
    </button>
  );
}
