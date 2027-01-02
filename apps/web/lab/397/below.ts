import { motionOf, springTo, still, stop } from "./springs.ts";
import { type Setting, springOf } from "./tuning.ts";

const fade: Setting = "Below calendar: fade";
const ghosts = new WeakMap<HTMLElement, readonly HTMLElement[]>();

export function quietCopy(element: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute("aria-labelledby");
  copy.inert = true;
  copy.ariaHidden = "true";
  return copy;
}

function itemsBelow(card: HTMLElement) {
  const old = ghosts.get(card) ?? [];
  const items: HTMLElement[] = [];
  let next = card.nextElementSibling;
  while (next) {
    const boxes =
      getComputedStyle(next).display === "contents"
        ? [...next.children]
        : [next];
    for (const box of boxes)
      if (box instanceof HTMLElement && !old.includes(box)) items.push(box);
    next = next.nextElementSibling;
  }
  return items;
}

function placeIn(page: HTMLElement, item: HTMLElement) {
  const within = page.getBoundingClientRect();
  const { top, left, width, height } = item.getBoundingClientRect();
  return { top: top - within.top, left: left - within.left, width, height };
}

export function settleBelow(card: HTMLElement) {
  const page = card.parentElement;
  if (!page) return () => undefined;
  const cardHeight = card.getBoundingClientRect().height;
  const cardSpeed = motionOf(card).height?.velocity ?? 0;
  const before = itemsBelow(card).map((item) => ({
    item,
    copy: quietCopy(item),
    content: item.innerHTML,
    motion: motionOf(item),
    place: placeIn(page, item),
  }));

  return (setting: Setting) => {
    const spring = springOf(setting);
    const fading = springOf(fade);
    const leaving = { ...fading, seconds: fading.seconds * 0.4 };
    ghosts.get(card)?.forEach((ghost) => {
      ghost.remove();
    });
    page.style.position = "relative";
    const now = itemsBelow(card);
    [card, ...before.map(({ item }) => item), ...now].forEach(stop);

    const cardEnd = card.getBoundingClientRect().height;
    const ends = new Map(now.map((item) => [item, placeIn(page, item)]));
    if (Math.abs(cardEnd - cardHeight) > 0.5)
      void springTo(card, { height: cardEnd }, spring, {
        from: { height: { value: cardHeight, velocity: cardSpeed } },
      });

    const isRearranged =
      before.some(({ item }) => !ends.has(item)) ||
      now.some((item) => !before.some((old) => old.item === item));
    const passes = ({ item, place }: (typeof before)[number]) => {
      const end = ends.get(item);
      const pushed = place.top + cardEnd - cardHeight;
      return isRearranged && end && Math.abs(end.top - pushed) > 0.5;
    };

    const left: HTMLElement[] = [];
    for (const old of before) {
      const { item, copy, content, place } = old;
      const isPassing = passes(old);
      const end = ends.get(item);
      if (end && !isPassing && item.innerHTML === content) continue;
      Object.assign(copy.style, {
        position: "absolute",
        margin: "0",
        overflow: "clip",
        top: `${String(place.top)}px`,
        left: `${String(place.left)}px`,
        width: `${String(place.width)}px`,
        height: `${String(place.height)}px`,
      });
      page.append(copy);
      left.push(copy);
      void springTo(
        copy,
        {
          opacity: 0,
          y: end && !isPassing ? end.top - place.top : cardEnd - cardHeight,
          ...(end && { height: end.height }),
        },
        {
          opacity: end && !isPassing ? fading : leaving,
          y: spring,
          height: spring,
        },
        { from: still({ height: place.height }), holds: true },
      ).then(() => {
        copy.remove();
      });
      if (end && Math.abs(end.height - place.height) > 0.5) {
        item.style.overflow = "clip";
        void springTo(item, { height: end.height }, spring, {
          from: still({ height: place.height }),
        }).then((isDone) => {
          if (isDone) item.style.removeProperty("overflow");
        });
      }
    }
    ghosts.set(card, left);

    const starts = now.map((item) => placeIn(page, item).top);
    now.forEach((item, index) => {
      const same = before.find((one) => one.item === item);
      const old = same && !passes(same) ? same : undefined;
      const offset = old ? old.place.top - (starts[index] ?? 0) : 0;
      const height = motionOf(item).height;
      const isMoved = Math.abs(offset) > 0.5;
      const opacity = old ? old.motion.opacity : { value: 0, velocity: 0 };
      if (!isMoved && !opacity) return;
      void springTo(
        item,
        {
          ...(isMoved && { y: 0 }),
          ...(opacity && { opacity: 1 }),
          ...(height && { height: ends.get(item)?.height ?? 0 }),
        },
        { y: spring, opacity: fading, height: spring },
        {
          from: {
            y: { value: offset, velocity: old?.motion.y?.velocity ?? 0 },
            ...(opacity && { opacity }),
          },
        },
      ).then((isDone) => {
        if (isDone) item.style.removeProperty("overflow");
      });
    });
  };
}
