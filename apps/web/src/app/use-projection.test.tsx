import { act, cleanup, render, screen } from "@testing-library/react";
import { expect, onTestFinished, test } from "vitest";
import type { QueryResult } from "../local";
import { useProjection } from "./use-projection.ts";

function source() {
  const listeners = new Set<(result: QueryResult<string>) => void>();
  return {
    listeners,
    observe: (listener: (result: QueryResult<string>) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit: (result: QueryResult<string>) => {
      act(() => {
        for (const listener of listeners) listener(result);
      });
    },
  };
}

function View({ observe }: Pick<ReturnType<typeof source>, "observe">) {
  const result = useProjection(observe);
  return <p>{result.kind === "read" ? result.value : result.kind}</p>;
}

const shown = () => screen.getByRole("paragraph").textContent;

test("a view follows its projection from loading through each result and stops on unmount", () => {
  onTestFinished(cleanup);
  const account = source();
  const { unmount } = render(<View observe={account.observe} />);
  expect(shown()).toBe("loading");

  account.emit({ kind: "read", value: "first" });
  expect(shown()).toBe("first");
  account.emit({ kind: "storage-failed", code: "unavailable" });
  expect(shown()).toBe("storage-failed");
  account.emit({ kind: "fenced" });
  expect(shown()).toBe("fenced");

  unmount();
  expect(account.listeners.size).toBe(0);
});

test("another account's projection replaces the first, whose records are gone at once", () => {
  onTestFinished(cleanup);
  const [first, second] = [source(), source()];
  const { rerender } = render(<View observe={first.observe} />);
  first.emit({ kind: "read", value: "first account" });

  rerender(<View observe={second.observe} />);

  expect(shown()).toBe("loading");
  expect(first.listeners.size).toBe(0);
  second.emit({ kind: "read", value: "second account" });
  expect(shown()).toBe("second account");
});
