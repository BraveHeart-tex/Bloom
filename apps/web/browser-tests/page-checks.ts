import type { Page } from "@playwright/test";

export const controls = `a[href], button, input, select, textarea, summary,
  [role=button], [role=link], [role=checkbox], [role=radio], [role=switch],
  [role=tab], [role=slider], [role=combobox], [role=option], [role=menuitem],
  [role=menuitemcheckbox], [role=menuitemradio]`;

export function findSmallTargets(page: Page) {
  return page.evaluate((selector) => {
    const minimum = 43.99;
    const boxOf = (element: Element) => {
      const box = element.getBoundingClientRect();
      const isVisible =
        element.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        }) &&
        (box.width > 1 || box.height > 1);
      return isVisible ? [box] : [];
    };
    const round = (length: number) => String(Math.round(length * 10) / 10);

    return [...document.querySelectorAll(selector)].flatMap((control) => {
      const label = control.matches(
        "a, button:not([role]), [role=button], [role=link]",
      )
        ? null
        : control.closest("label");
      const boxes = [control, ...(label ? [label] : [])].flatMap(boxOf);
      if (!boxes.length) return [];
      const width =
        Math.max(...boxes.map(({ right }) => right)) -
        Math.min(...boxes.map(({ left }) => left));
      const height =
        Math.max(...boxes.map(({ bottom }) => bottom)) -
        Math.min(...boxes.map(({ top }) => top));
      if (width >= minimum && height >= minimum) return [];
      return [
        `touch target ${round(width)}x${round(height)} CSS px, under 44x44: ${control.outerHTML.slice(0, 120)}`,
      ];
    });
  }, controls);
}

export async function findMotion(page: Page) {
  const wasReduced = await page.evaluate(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const found = await page.evaluate(() => {
    const lasts = (durations: string) =>
      durations.split(",").some((duration) => parseFloat(duration) > 0);
    const moves = (style: CSSStyleDeclaration) =>
      (style.transitionProperty !== "none" &&
        lasts(style.transitionDuration)) ||
      (style.animationName !== "none" && lasts(style.animationDuration));
    const report = (element: Element, part = "") =>
      `moves despite reduced motion: ${part}${element.outerHTML.slice(0, 120)}`;

    const styled = [...document.querySelectorAll("html, body, body *")].flatMap(
      (element) => [
        ...(moves(getComputedStyle(element)) ? [report(element)] : []),
        ...["::before", "::after"].flatMap((part) => {
          const style = getComputedStyle(element, part);
          return style.content !== "none" && moves(style)
            ? [report(element, `${part} of `)]
            : [];
        }),
      ],
    );
    const scripted = document.getAnimations().flatMap((animation) => {
      const { effect } = animation;
      return !(animation instanceof CSSAnimation) &&
        !(animation instanceof CSSTransition) &&
        effect instanceof KeyframeEffect &&
        effect.target &&
        effect.getComputedTiming().endTime === Infinity
        ? [report(effect.target)]
        : [];
    });
    return [...styled, ...scripted];
  });
  if (!wasReduced) await page.emulateMedia({ reducedMotion: null });
  return found;
}
