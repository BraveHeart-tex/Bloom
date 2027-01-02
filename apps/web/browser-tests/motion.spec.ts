import { expect, test } from "@playwright/test";
import { openHarness } from "./harness-page.ts";

test("a part moves without breaking the production Content Security Policy", async ({
  context,
  request,
}) => {
  const policy = (await request.get("/")).headers()["content-security-policy"];
  expect(policy).toContain("style-src 'self'");
  const page = await openHarness(context, {
    "Content-Security-Policy": policy ?? "",
  });

  const run = await page.evaluate(async () => {
    const violations: string[] = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(event.effectiveDirective);
    });
    const moveTo = window.localHarness.showMovingPart();
    await moveTo("start");
    const between = await moveTo("end");
    const refused = new Promise((resolve) => {
      document.addEventListener("securitypolicyviolation", resolve, {
        once: true,
      });
    });
    const style = document.createElement("style");
    style.textContent = "p { color: red }";
    document.head.append(style);
    await refused;
    return { between, violations };
  });
  expect(run.between.length).toBeGreaterThan(3);
  expect(run.violations).toEqual(["style-src-elem"]);
});

test("with reduced motion a part is at its end at once, also when the setting changes", async ({
  context,
}) => {
  const page = await openHarness(context);
  const between = await page.evaluateHandle(() =>
    window.localHarness.showMovingPart(),
  );
  const moveTo = (place: "start" | "end") =>
    between.evaluate((move, to) => move(to), place);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await moveTo("end")).toEqual([]);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect((await moveTo("start")).length).toBeGreaterThan(3);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await moveTo("end")).toEqual([]);
});
