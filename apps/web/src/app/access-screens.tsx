import { webRoutes } from "@bloom/contracts/web-routes";
import { type ComponentType, type ReactNode, useEffect, useState } from "react";
import { cn } from "cn";
import { Button } from "#ui/button";
import { Companion, type CompanionPose } from "#ui/companion";
import googleLogo from "../ui/google-logo.png?no-inline";
import {
  AccountRefusedIcon,
  LockIcon,
  OfflineIcon,
  RetryIcon,
} from "#ui/icons";
import type { SignInProblem } from "./access-state.ts";
import { mainClassName, pageClassName } from "./class-names.ts";

const wordsAfterMs = 1_000;

export const failures = {
  "reload-required": {
    title: "Reload Bloom",
    message:
      "This page is older than the Bloom data on this device. Reload to get the current version.",
  },
  "migration-failed": {
    title: "Bloom could not update your data",
    message:
      "Your data is still on this device and was not changed. Reload to try again.",
  },
  "storage-failed": {
    title: "Bloom could not open its storage",
    message:
      "Reload to try again. If this keeps happening, check that this device has free space.",
  },
};

function AccessScreen({ children }: { readonly children: ReactNode }) {
  return (
    <div className={pageClassName}>
      <main className={mainClassName}>{children}</main>
    </div>
  );
}

export function OpeningScreen() {
  const [hasWords, setHasWords] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setHasWords(true);
    }, wordsAfterMs);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  const isToday = window.location.pathname === webRoutes.today;
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl">
      <div
        className={cn(
          "relative flex min-h-[calc(21.375rem+var(--header-gap)+min(2.25rem,var(--inset-top)))] flex-col items-center gap-[calc(1.875rem+min(0.25rem,var(--inset-top)))] overflow-hidden rounded-b-5xl px-6 pt-[calc(4.5rem+var(--header-gap)+min(0.25rem,var(--inset-top)))] pb-6 text-center",
          isToday && "bg-blush",
        )}
      >
        {isToday && (
          <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        )}
        <div
          className={cn(
            "relative size-[calc(6.75rem+min(1.25rem,var(--inset-top)))] rounded-full",
            isToday && "bg-card/75",
          )}
        />
        <p role="status" className="sr-only">
          Opening Bloom
        </p>
        {hasWords && (
          <p aria-hidden="true" className="relative text-5xl font-black">
            Opening Bloom
          </p>
        )}
      </div>
    </main>
  );
}

interface Message {
  readonly pose: CompanionPose;
  readonly Icon?: ComponentType;
  readonly title: string;
  readonly detail?: string;
}

const welcome: Message = {
  pose: "waving",
  title: "Welcome to Bloom",
  detail: "Sign in to use Bloom on this device.",
};

export const problems: Record<SignInProblem, Message> = {
  refused: {
    pose: "thinking",
    Icon: AccountRefusedIcon,
    title: "This Google account can’t use Bloom",
  },
  failed: {
    pose: "surprised",
    Icon: RetryIcon,
    title: "Sign-in didn’t finish",
    detail: "Try again.",
  },
  offline: {
    pose: "sleeping",
    Icon: OfflineIcon,
    title: "You need internet to sign in",
  },
};

const accessRemoved: Message = {
  pose: "hugging",
  Icon: LockIcon,
  title: "Your access has ended",
  detail: "Your history is still on this device.",
};

function ContinueScreen({
  message: { pose, Icon, title, detail },
  isProblem = false,
  attempt,
  onContinue,
}: {
  readonly message: Message;
  readonly isProblem?: boolean;
  readonly attempt?: number;
  readonly onContinue: () => void;
}) {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl pb-[max(1.5rem,var(--inset-bottom))]">
      <div className="relative flex min-h-[calc(31.125rem+var(--inset-top))] flex-col items-center gap-8.5 overflow-hidden rounded-b-5xl bg-blush px-6 pt-[calc(3.125rem+var(--inset-top))] pb-6 text-center">
        <div className="absolute -top-22.5 -left-15 size-65 rounded-full bg-card/40" />
        <div className="relative">
          <Companion pose={pose} className="size-62.5" />
          {Icon && (
            <span className="absolute right-2 bottom-4.5 flex size-13 items-center justify-center rounded-full bg-card text-accent-foreground shadow-control">
              <Icon />
            </span>
          )}
        </div>
        <div
          key={attempt}
          className="relative flex flex-col items-center gap-2.5"
          role={isProblem ? "alert" : undefined}
        >
          <h1 className="text-balance">{title}</h1>
          {detail !== undefined && (
            <p className="max-w-75 text-lg leading-[1.45] text-muted-foreground">
              {detail}
            </p>
          )}
        </div>
      </div>
      <div className="px-6 pt-26">
        <Button variant="google" className="w-full" onClick={onContinue}>
          <img className="size-6.5" src={googleLogo} alt="" />
          Continue with Google
        </Button>
      </div>
    </main>
  );
}

export function SignIn({
  problem,
  attempt,
  onContinue,
}: {
  readonly problem: SignInProblem | undefined;
  readonly attempt: number;
  readonly onContinue: () => void;
}) {
  return (
    <ContinueScreen
      message={problem ? problems[problem] : welcome}
      isProblem={problem !== undefined}
      attempt={attempt}
      onContinue={onContinue}
    />
  );
}

export function AccessRemoved({
  onContinue,
}: {
  readonly onContinue: () => void;
}) {
  return <ContinueScreen message={accessRemoved} onContinue={onContinue} />;
}

interface FailureProps {
  readonly failure: keyof typeof failures;
}

export function OpenFailed({ failure }: FailureProps) {
  return (
    <AccessScreen>
      <FailureMessage failure={failure} />
    </AccessScreen>
  );
}

export function FailureMessage({ failure }: FailureProps) {
  const { title, message } = failures[failure];
  return (
    <>
      <h1>{title}</h1>
      <p role="alert">{message}</p>
      <Button
        onClick={() => {
          window.location.reload();
        }}
      >
        Reload
      </Button>
    </>
  );
}
