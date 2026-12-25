import { cn } from "cn";
import { Button } from "#ui/button";
import { CloseIcon, OfflineIcon } from "#ui/icons";
import { problems } from "./access-screens.tsx";
import type { OpenedProps } from "./access-state.ts";

export function SignInAlert({
  access,
  view: { problem, attempt },
  className,
}: OpenedProps & { readonly className: string }) {
  if (problem === undefined) {
    return null;
  }
  const isOffline = problem === "offline";
  return (
    <div
      key={attempt}
      role="alert"
      className={cn(
        "sticky z-10 mx-4 flex min-h-16 items-center gap-3 rounded-2xl bg-card py-2.5 pr-2.5 pl-3.5 shadow-floating ring-2",
        isOffline ? "ring-butter-foreground" : "ring-destructive",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full font-black [&_svg]:size-5",
          isOffline
            ? "bg-butter text-butter-foreground"
            : "bg-blush text-destructive",
        )}
      >
        {isOffline ? <OfflineIcon /> : "!"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="leading-[1.3] font-extrabold">
          {problems[problem].title}
        </p>
        {!isOffline && (
          <p className="text-sm leading-[1.35] font-bold text-muted-foreground">
            Your history is still here.
          </p>
        )}
      </div>
      {problem === "failed" ? (
        <Button
          className="shadow-none"
          size="compact"
          onClick={() => {
            void access.startSignIn();
          }}
        >
          Try again
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="icon"
          aria-label="Close"
          onClick={access.dismissProblem}
        >
          <CloseIcon />
        </Button>
      )}
    </div>
  );
}
