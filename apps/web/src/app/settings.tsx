import { webRoutes } from "@bloom/contracts/web-routes";
import { cn } from "cn";
import { type ReactNode, type Ref, useRef } from "react";
import { Link } from "react-router";
import { Button } from "#ui/button";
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
  const question = useRef<HTMLDialogElement>(null);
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
                  question.current?.showModal();
                  question.current?.focus();
                }
              }}
            >
              Sign out
            </Row>
          </div>
        </section>
      </main>
      <dialog
        ref={question}
        tabIndex={-1}
        className="top-auto bottom-0 max-h-dvh w-full max-w-none flex-col gap-5 overflow-y-auto overscroll-contain rounded-t-4xl bg-card px-6 pt-2.5 pb-[max(1.25rem,var(--inset-bottom))] text-card-foreground outline-none backdrop:bg-foreground/34 open:flex"
        aria-labelledby="sign-out-title"
        aria-describedby="sign-out-detail"
        onClose={() => signOutRow.current?.focus()}
      >
        <span className="mx-auto h-1.25 w-9.5 shrink-0 rounded-full bg-border" />
        <span className="flex size-13 shrink-0 items-center justify-center rounded-lg bg-butter text-butter-foreground [&_svg]:size-7">
          <OfflineIcon />
        </span>
        <div className="flex flex-col gap-2">
          <h2
            className="text-4xl leading-[1.15] font-black"
            id="sign-out-title"
          >
            Sign out?
          </h2>
          <p
            className="text-lg leading-[1.45] text-muted-foreground"
            id="sign-out-detail"
          >
            Your history stays on this device. You need internet to sign in
            again.
          </p>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <Button className="shadow-none" onClick={signOut}>
            Sign out
          </Button>
          <Button variant="ghost" onClick={() => question.current?.close()}>
            Cancel
          </Button>
        </div>
      </dialog>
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
