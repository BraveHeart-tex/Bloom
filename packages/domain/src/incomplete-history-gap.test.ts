import { describe, expect, test } from "vitest";
import { validateIncompleteHistoryGap } from "./index";

describe("incomplete history gap validation", () => {
  test.each([
    { kind: "between", earlier: "period-a", later: "period-b" },
    { kind: "before-earliest", earliest: "period-a" },
    { kind: "after-latest", latest: "period-b" },
  ])("accepts the $kind anchor unchanged", (anchor) => {
    expect(validateIncompleteHistoryGap({ anchor })).toEqual({
      kind: "valid",
      value: { anchor },
    });
  });

  test("an accepted gap stores only its anchor", () => {
    const result = validateIncompleteHistoryGap({
      anchor: { kind: "before-earliest", earliest: "period-a" },
    });
    expect(result.kind).toBe("valid");
    if (result.kind === "valid") {
      expect(Object.keys(result.value)).toEqual(["anchor"]);
      expect(Object.keys(result.value.anchor).sort()).toEqual([
        "earliest",
        "kind",
      ]);
    }
  });

  test.each([
    { input: undefined },
    { input: null },
    { input: "period-a" },
    { input: [] },
    { input: {} },
    { input: { anchor: null } },
    { input: { anchor: { kind: "within", earlier: "a", later: "b" } } },
    { input: { anchor: { kind: "between", earlier: "a" } } },
    { input: { anchor: { kind: "between", later: "b" } } },
    { input: { anchor: { kind: "between", earlier: "a", later: "a" } } },
    { input: { anchor: { kind: "between", earlier: "", later: "b" } } },
    { input: { anchor: { kind: "between", earlier: 1, later: "b" } } },
    { input: { anchor: { kind: "before-earliest" } } },
    { input: { anchor: { kind: "before-earliest", latest: "a" } } },
    { input: { anchor: { kind: "after-latest", earliest: "a" } } },
    { input: { anchor: { kind: "after-latest", latest: "" } } },
  ])("rejects $input", ({ input }) => {
    const result = validateIncompleteHistoryGap(input);
    expect(result.kind).toBe("invalid");
    expect(Object.keys(result).sort()).toEqual(["kind", "reasons"]);
  });

  test.each([
    {
      anchor: { kind: "between", earlier: "a", later: "b" },
      start: "2024-02-01",
    },
    {
      anchor: { kind: "after-latest", latest: "b", missingStart: "2024-02-01" },
    },
    {
      anchor: { kind: "before-earliest", earliest: "a", end: "2023-12-01" },
    },
  ])("stores no dates: rejects a gap carrying one", (input) => {
    expect(validateIncompleteHistoryGap(input)).toMatchObject({
      kind: "invalid",
      reasons: [{ code: "unknown-field" }],
    });
  });
});
