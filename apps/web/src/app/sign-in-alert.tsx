import { Button } from "#ui/button";
import { CloseIcon } from "#ui/icons";
import { problems } from "./access-screens.tsx";
import type { OpenedProps } from "./access-state.ts";
import { FloatingAlert } from "./floating-alert.tsx";
import { MessagePresence } from "./moving-message.tsx";

export function SignInAlert({
  access,
  view: { problem, attempt },
  className,
}: OpenedProps & { readonly className: string }) {
  const isOffline = problem === "offline";
  return (
    <MessagePresence>
      {problem !== undefined && (
        <FloatingAlert
          key={attempt}
          isOffline={isOffline}
          className={className}
        >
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
        </FloatingAlert>
      )}
    </MessagePresence>
  );
}
