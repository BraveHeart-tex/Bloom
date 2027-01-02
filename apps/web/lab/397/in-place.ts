import { motionOf, springTo, still, stop } from "./springs.ts";
import { isInstant, springOf } from "./tuning.ts";

const monthDays = "[aria-labelledby=calendar-month]";
const marker = `${monthDays} button[aria-pressed=true] > .bg-foreground`;

const find = (selector: string, within: ParentNode = document) =>
  within.querySelector<HTMLElement>(selector);

function keptScroll(element: HTMLElement) {
  let scroller = element.parentElement;
  while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY))
    scroller = scroller.parentElement;
  const kept = scroller ?? document.documentElement;
  const top = kept.scrollTop;
  return () => {
    kept.scrollTop = top;
  };
}

function quietCopy(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute("aria-labelledby");
  copy.inert = true;
  copy.ariaHidden = "true";
  return copy;
}

const clones = new WeakMap<HTMLElement, HTMLElement>();

function slideMonth(days: HTMLElement, direction: number) {
  const card = days.parentElement;
  if (!card) return undefined;
  moving.get(days)?.land();
  const height = card.getBoundingClientRect().height;
  const cardMotion = motionOf(card);
  const daysMotion = motionOf(days);
  const shift = daysMotion.shift ?? { value: 0, velocity: 0 };
  const copy = quietCopy(days);
  const { offsetWidth } = days;
  const restoreScroll = keptScroll(card);
  return () => {
    clones.get(card)?.remove();
    stop(days);
    stop(card);
    card.style.position = "relative";
    card.style.overflow = "clip";
    Object.assign(copy.style, {
      position: "absolute",
      left: `${String(days.offsetLeft)}px`,
      top: `${String(days.offsetTop)}px`,
      width: `${String(offsetWidth)}px`,
    });
    card.append(copy);
    clones.set(card, copy);
    const spring = springOf("Month: slide");
    const distance = direction * 106;
    void springTo(copy, { shift: -distance }, spring, {
      from: { shift },
      holds: true,
    }).then(() => {
      copy.remove();
    });
    void springTo(days, { shift: 0 }, spring, {
      from: {
        shift: { value: shift.value + distance, velocity: shift.velocity },
      },
    });
    const to = card.getBoundingClientRect().height;
    void springTo(card, { height: to }, spring, {
      from: {
        height: { value: height, velocity: cardMotion.height?.velocity ?? 0 },
      },
    }).then((isDone) => {
      if (isDone) card.style.removeProperty("overflow");
    });
    restoreScroll();
  };
}

const numbers = "button > span.h-8";
const moving = new WeakMap<
  HTMLElement,
  { readonly cover: HTMLElement; readonly land: () => void }
>();

function circleOf(mark: HTMLElement, days: HTMLElement) {
  const { x, y, width, height } = mark.getBoundingClientRect();
  const within = days.getBoundingClientRect();
  return {
    circleX: x + width / 2 - within.x,
    circleY: y + height / 2 - within.y,
    radius: width / 2,
  };
}

function coverOf(days: HTMLElement) {
  const cover = quietCopy(days);
  Object.assign(cover.style, {
    position: "absolute",
    left: `${String(days.offsetLeft)}px`,
    top: `${String(days.offsetTop)}px`,
    width: `${String(days.offsetWidth)}px`,
    backgroundColor: "var(--color-foreground)",
    pointerEvents: "none",
  });
  for (const child of cover.children)
    if (child instanceof HTMLElement) child.style.visibility = "hidden";
  for (const number of cover.querySelectorAll<HTMLElement>(numbers))
    Object.assign(number.style, {
      visibility: "visible",
      color: "var(--color-primary-foreground)",
    });
  return cover;
}

function moveMarker(before: HTMLElement, days: HTMLElement, day: HTMLElement) {
  const running = moving.get(days);
  const from = {
    ...still(circleOf(before, days)),
    ...(running && motionOf(running.cover)),
  };
  const { color } = getComputedStyle(day);
  return () => {
    const mark = find(marker);
    const number =
      mark?.parentElement?.querySelector<HTMLElement>(":scope > span.h-8");
    const card = days.parentElement;
    if (!mark || !number || !card || mark === before) return;
    moving.get(days)?.land();
    if (!motionOf(days).shift) {
      card.style.position = "relative";
      const cover = coverOf(days);
      mark.style.visibility = "hidden";
      number.style.color = color;
      card.append(cover);
      const land = () => {
        cover.remove();
        mark.style.removeProperty("visibility");
        number.style.removeProperty("color");
        moving.delete(days);
      };
      moving.set(days, { cover, land });
      void springTo(
        cover,
        circleOf(mark, days),
        springOf("Day marker: slide"),
        { from, holds: true },
      ).then((isDone) => {
        if (isDone && moving.get(days)?.cover === cover) land();
      });
    }
    const dayCard = card.nextElementSibling;
    if (dayCard instanceof HTMLElement && !dayCard.ariaHidden) {
      stop(dayCard);
      void springTo(dayCard, { opacity: 1 }, springOf("Day card: fade"), {
        from: still({ opacity: 0 }),
      });
    }
  };
}

const leftovers = new WeakMap<HTMLElement, HTMLElement>();

function expand(opener: HTMLElement) {
  const card = opener.closest("section");
  if (!card) return undefined;
  const middleOf = () =>
    [...card.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        child !== leftovers.get(card) &&
        child.tagName !== "H3" &&
        Boolean(
          child.compareDocumentPosition(opener) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        ),
    );
  const top = card.getBoundingClientRect().top;
  const height = card.getBoundingClientRect().height;
  const openerTop = opener.getBoundingClientRect().top - top;
  const copies = middleOf().map((child) => ({
    copy: quietCopy(child),
    top: child.offsetTop,
    left: child.offsetLeft,
    width: child.offsetWidth,
  }));
  const isClosing = opener.ariaExpanded === "true";
  const restoreScroll = keptScroll(card);
  return () => {
    const tail = [opener, opener.nextElementSibling].filter(
      (element) => element instanceof HTMLElement,
    );
    leftovers.get(card)?.remove();
    [card, ...tail, ...middleOf()].forEach(stop);
    const to = card.getBoundingClientRect();
    const moved = openerTop - (opener.getBoundingClientRect().top - to.top);
    const spring = springOf("Methods: open");
    Object.assign(card.style, {
      position: "relative",
      isolation: "isolate",
      overflow: "clip",
    });
    for (const element of tail) {
      element.dataset.tail = "";
      void springTo(element, { y: 0 }, spring, {
        from: still({ y: moved }),
      }).then((isDone) => {
        if (isDone) delete element.dataset.tail;
      });
    }
    if (isClosing) {
      const old = document.createElement("div");
      Object.assign(old.style, {
        position: "absolute",
        inset: "0",
        zIndex: "-1",
      });
      for (const { copy, ...place } of copies) {
        Object.assign(copy.style, {
          position: "absolute",
          top: `${String(place.top)}px`,
          left: `${String(place.left)}px`,
          width: `${String(place.width)}px`,
        });
        old.append(copy);
      }
      card.append(old);
      leftovers.set(card, old);
      void springTo(old, { opacity: 0 }, spring, { holds: true }).then(() => {
        old.remove();
      });
    } else {
      for (const element of middleOf())
        void springTo(element, { opacity: 1 }, spring, {
          from: still({ opacity: 0 }),
        });
    }
    void springTo(card, { height: to.height }, spring, {
      from: still({ height }),
    }).then((isDone) => {
      if (isDone) card.style.removeProperty("overflow");
    });
    restoreScroll();
  };
}

function changeFor(target: Element) {
  const button = target.closest<HTMLElement>("button");
  if (!button) return undefined;
  if (button.ariaExpanded !== null) return expand(button);
  const days = find(monthDays);
  if (!days) return undefined;
  if (button.ariaLabel === "Next month") return slideMonth(days, 1);
  if (button.ariaLabel === "Previous month") return slideMonth(days, -1);
  const mark = days.contains(button) ? find(marker) : undefined;
  return mark ? moveMarker(mark, days, button) : undefined;
}

export function animateInPlace(target: EventTarget) {
  if (isInstant() || !(target instanceof Element)) return;
  const play = changeFor(target);
  if (play) requestAnimationFrame(play);
}
