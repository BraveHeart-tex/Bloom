import { describe, expect, test } from "vitest";
import {
  changeContraceptionContext,
  contraceptionContextNotSet,
  validateContraceptionStatus,
  validateManualPredictionPause,
  validateOngoingContraceptionContext,
} from "./index";
import type { OngoingContraceptionContext } from "./index";
import { day } from "./test-support/calendar-dates";

const changedOn = day("2024-05-10");

describe("ongoing contraception context", () => {
  test.each([
    { input: "using", value: "using" },
    { input: "not-using", value: "not-using" },
    { input: undefined, value: undefined },
  ])("accepts $input", ({ input, value }) => {
    expect(validateContraceptionStatus(input)).toEqual({
      kind: "valid",
      value,
    });
  });

  test.each([
    { input: null },
    { input: "Using" },
    { input: "not-set" },
    { input: "paused" },
    { input: "" },
    { input: true },
    { input: 0 },
  ])("rejects $input", ({ input }) => {
    expect(validateContraceptionStatus(input)).toEqual({
      kind: "invalid",
      reasons: [{ field: "status", code: "not-an-allowed-value" }],
    });
  });

  test("starts not set with no recorded date", () => {
    expect(contraceptionContextNotSet).toEqual({});
  });

  test.each([
    { from: "using", to: "not-using" },
    { from: "using", to: undefined },
  ] as const)(
    "changing from $from to $to records that local date",
    ({ from, to }) => {
      const context: OngoingContraceptionContext = {
        status: from,
        lastChangedAwayFromUsing: day("2023-01-01"),
      };
      expect(changeContraceptionContext(context, to, changedOn)).toEqual(
        to === undefined
          ? { lastChangedAwayFromUsing: changedOn }
          : { status: to, lastChangedAwayFromUsing: changedOn },
      );
    },
  );

  test.each([
    { from: undefined, to: "using" },
    { from: "not-using", to: "using" },
    { from: "using", to: "using" },
    { from: "not-using", to: undefined },
    { from: undefined, to: "not-using" },
  ] as const)(
    "changing from $from to $to keeps the recorded date",
    ({ from, to }) => {
      const recorded = day("2023-01-01");
      const context: OngoingContraceptionContext =
        from === undefined
          ? { lastChangedAwayFromUsing: recorded }
          : { status: from, lastChangedAwayFromUsing: recorded };
      expect(
        changeContraceptionContext(context, to, changedOn)
          .lastChangedAwayFromUsing,
      ).toBe(recorded);
    },
  );

  test("the date stays absent while the context was never Using", () => {
    let context = contraceptionContextNotSet;
    context = changeContraceptionContext(context, "not-using", changedOn);
    context = changeContraceptionContext(context, undefined, changedOn);
    context = changeContraceptionContext(context, "not-using", changedOn);
    expect(context).toEqual({ status: "not-using" });
    expect("lastChangedAwayFromUsing" in context).toBe(false);
  });

  test("validates a stored context", () => {
    expect(
      validateOngoingContraceptionContext({
        status: "not-using",
        lastChangedAwayFromUsing: "2024-05-10",
      }),
    ).toEqual({
      kind: "valid",
      value: { status: "not-using", lastChangedAwayFromUsing: "2024-05-10" },
    });
    expect(validateOngoingContraceptionContext({})).toEqual({
      kind: "valid",
      value: {},
    });
  });

  test.each([
    { input: null },
    { input: { status: "maybe" } },
    { input: { lastChangedAwayFromUsing: "2024-02-30" } },
    { input: { status: "using", method: "Implant" } },
  ])("rejects the stored context $input", ({ input }) => {
    expect(validateOngoingContraceptionContext(input).kind).toBe("invalid");
  });
});

describe("manual prediction pause", () => {
  test.each([true, false])("accepts %s", (input) => {
    expect(validateManualPredictionPause(input)).toEqual({
      kind: "valid",
      value: input,
    });
  });

  test.each([undefined, null, "on", "off", "true", 1, 0, { paused: true }])(
    "rejects %s",
    (input) => {
      expect(validateManualPredictionPause(input)).toEqual({
        kind: "invalid",
        reasons: [{ field: "paused", code: "not-an-allowed-value" }],
      });
    },
  );
});
