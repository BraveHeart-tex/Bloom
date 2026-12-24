import type { ReactNode } from "react";
import { Button } from "#ui/button";
import { mainClassName, pageClassName } from "./class-names.ts";

const failures = {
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
  return (
    <AccessScreen>
      <p role="status">Opening Bloom</p>
    </AccessScreen>
  );
}

export function SignIn() {
  return (
    <AccessScreen>
      <h1>Sign in</h1>
      <p>Sign in to use Bloom on this device.</p>
    </AccessScreen>
  );
}

export function OpenFailed({
  failure,
}: {
  readonly failure: keyof typeof failures;
}) {
  const { title, message } = failures[failure];
  return (
    <AccessScreen>
      <h1>{title}</h1>
      <p role="alert">{message}</p>
      <Button
        onClick={() => {
          window.location.reload();
        }}
      >
        Reload
      </Button>
    </AccessScreen>
  );
}
