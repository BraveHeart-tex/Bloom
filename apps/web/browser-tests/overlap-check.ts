import type { Page } from "@playwright/test";
import type { PageTools } from "./design-check.ts";
import { controls } from "./page-checks.ts";

export function findOverlaps(page: Page) {
  return page.evaluate((controls) => {
    interface Box {
      left: number;
      right: number;
      top: number;
      bottom: number;
    }
    interface Item {
      kind: "text" | "control" | "artwork";
      element: Element;
      box: Box;
    }

    const slack = 1;
    const { isVisible, place } = (
      window as unknown as { frameTools: PageTools }
    ).frameTools;

    const isSeeThrough = (color: string) => {
      const alpha = /(?:^rgba\(.*, |\/ )([\d.]+)\)$/.exec(color)?.[1];
      return alpha !== undefined && Number(alpha) < 0.5;
    };
    const isPainted = (element: Element) => {
      const { backgroundColor, backgroundImage } = getComputedStyle(element);
      return backgroundImage !== "none" || !isSeeThrough(backgroundColor);
    };
    // CONSTRAINT: WebKit rounds boxes when it hit-tests, so it reports a neighbor that starts up to 1.5px after the point.
    const reaches = (element: Element, x: number) => {
      const { left, right } = element.getBoundingClientRect();
      return left <= x && x <= right;
    };
    const floatsOver = (element: Element, other: Element) => {
      let painted = false;
      for (
        let box: Element | null = element;
        box && !box.contains(other);
        box = box.parentElement
      ) {
        painted ||= isPainted(box);
        if (painted && /fixed|sticky/.test(getComputedStyle(box).position))
          return true;
      }
      return false;
    };

    // CONSTRAINT: Calendar's marker repeats the month's numbers in place and shows them only inside its circle, which boxes cannot tell.
    const isInMarker = (element: Element) =>
      element.closest("[data-marker][aria-hidden=true]") !== null;

    const intersect = (a: Box, b: Box): Box => ({
      left: Math.max(a.left, b.left),
      right: Math.min(a.right, b.right),
      top: Math.max(a.top, b.top),
      bottom: Math.min(a.bottom, b.bottom),
    });
    const hasArea = ({ left, right, top, bottom }: Box) =>
      right - left > slack && bottom - top > slack;

    const clipped = (start: Element | null, whole: Box) => {
      let box = whole;
      let position = "static";
      for (
        let parent = start;
        parent && parent !== document.body;
        parent = parent.parentElement
      ) {
        const style = getComputedStyle(parent);
        const escapes =
          position === "fixed" ||
          (position === "absolute" && style.position === "static");
        if (escapes) continue;
        if (style.overflow !== "visible")
          box = intersect(box, parent.getBoundingClientRect());
        position = style.position;
      }
      return box;
    };

    const items: Item[] = [];
    const add = (kind: Item["kind"], element: Element, whole: Box) => {
      const box = clipped(element, whole);
      if (hasArea(box)) items.push({ kind, element, box });
    };
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      const element = text.parentElement;
      if (!element || !text.data.trim() || !isVisible(element)) continue;
      if (isInMarker(element)) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      const { fontSize, lineHeight } = getComputedStyle(element);
      const height = Math.min(
        parseFloat(fontSize),
        parseFloat(lineHeight) || Infinity,
      );
      for (const { left, right, top, bottom } of range.getClientRects()) {
        const trim = Math.max(0, (bottom - top - height) / 2);
        add("text", element, {
          left,
          right,
          top: top + trim,
          bottom: bottom - trim,
        });
      }
    }
    for (const element of document.querySelectorAll(controls))
      if (isVisible(element))
        add("control", element, element.getBoundingClientRect());
    for (const element of document.querySelectorAll("svg, img"))
      if (isVisible(element) && !element.parentElement?.closest("svg"))
        add("artwork", element, element.getBoundingClientRect());

    const problems = new Set<string>();
    const covered = new Set<Element>();
    const everyBoxAnswers = document.createElement("style");
    everyBoxAnswers.textContent = "* { pointer-events: auto !important }";
    document.head.append(everyBoxAnswers);
    for (const { kind, element, box } of items) {
      if (kind === "artwork") continue;
      const y = (box.top + box.bottom) / 2;
      for (const x of [
        box.left + slack,
        (box.left + box.right) / 2,
        box.right - slack,
      ])
        for (const above of document.elementsFromPoint(x, y)) {
          if (above.contains(element)) break;
          if (
            element.contains(above) ||
            !reaches(above, x) ||
            !isVisible(above) ||
            !isPainted(above) ||
            isInMarker(above) ||
            floatsOver(above, element)
          )
            continue;
          covered.add(element);
          problems.add(`${place(element)} is covered by ${place(above)}`);
          break;
        }
    }
    everyBoxAnswers.remove();

    const mayTouch = (a: Item, b: Item) => {
      const kinds = [a.kind, b.kind];
      if (a.element === b.element) return true;
      if (kinds.every((kind) => kind === "text")) return false;
      if (kinds.every((kind) => kind === "artwork")) return true;
      if (a.element.contains(b.element) || b.element.contains(a.element))
        return true;
      if (kinds.every((kind) => kind === "control")) return false;
      return [a, b].some(
        ({ kind, element }) => kind === "control" && !isPainted(element),
      );
    };
    for (const [index, a] of items.entries())
      for (const b of items.slice(index + 1))
        if (
          hasArea(intersect(a.box, b.box)) &&
          !mayTouch(a, b) &&
          !covered.has(a.element) &&
          !covered.has(b.element) &&
          !floatsOver(a.element, b.element) &&
          !floatsOver(b.element, a.element)
        )
          problems.add(`${place(a.element)} overlaps ${place(b.element)}`);
    return [...problems];
  }, controls);
}
