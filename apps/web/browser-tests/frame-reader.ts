import type { PageTools, Tokens } from "./design-check.ts";

export interface FrameNode {
  shape: string;
  name: string;
  copy: string;
  svg?: string;
  children: FrameNode[];
}

export interface FrameContent {
  rules: string[];
  nodes: FrameNode[];
}

export function readContentInPage(tokens: Tokens): FrameContent {
  const { opaque, corners } = (window as unknown as { frameTools: PageTools })
    .frameTools;
  const probe = document.createElement("div");
  document.documentElement.append(probe);
  const collapse = (text: string | null | undefined) =>
    (text ?? "").replace(/\s+/g, " ").trim();
  const followedBy = (value: string, names: string[]) =>
    names.length ? `${value} (${names.join(" ")})` : value;
  const computed = (
    property: "color" | "borderTopLeftRadius" | "boxShadow",
    value: string,
  ) => {
    probe.style[property] = "";
    probe.style[property] = value;
    return probe.style[property] && getComputedStyle(probe)[property];
  };
  const tokenNames = (kind: keyof Tokens, value: string) =>
    tokens[kind].filter((token) => token.value === value).map((t) => t.name);

  const opaqueTokens = tokens.color.map(({ name, value }) => ({
    name,
    paint: opaque(value),
  }));
  const colorNames = (value: string) => {
    const color = computed("color", value);
    if (!color || value.includes("var(")) return [];
    const alpha = Number(
      /(?:^rgba\(.*, |\/ )([\d.]+)\)$/.exec(color)?.[1] ?? 1,
    );
    if (alpha === 0) return [];
    const paint = opaque(color);
    const names = opaqueTokens
      .filter((token) => token.paint === paint)
      .map(({ name }) => name);
    return names.length && alpha < 1
      ? [...names, `${String(Math.round(alpha * 1000) / 10)}%`]
      : names;
  };
  const nameColors = (property: string, value: string) =>
    value.replace(
      /url\([^)]*\)|"[^"]*"|'[^']*'|#[\da-f]+\b|\b(?:rgba?|hsla?|hwb|(?:ok)?lab|(?:ok)?lch|color|color-mix)\((?:[^()]|\([^()]*\))*\)|(?<![\w#-])[a-z]+(?![\w(-])/gi,
      (part) => {
        const isWord = /^[a-z]+$/i.test(part);
        const holdsColor =
          !/^(?:url\(|["']|(?:currentcolor|inherit|initial|unset|revert)$)/i.test(
            part,
          ) &&
          (!isWord ||
            /color|background|border|outline|shadow|fill|stroke|decoration|^--/.test(
              property,
            ));
        return holdsColor ? followedBy(part, colorNames(part)) : part;
      },
    );

  const nameRadii = (
    value: string,
    corner: number,
    boxes: Element[],
    mayBeOverridden: boolean,
  ) => {
    const drawn = boxes
      .filter((box) => box.getClientRects().length)
      .map(corners);
    if (value.includes("/")) {
      const round = drawn.flat().filter(({ isRound }) => isRound);
      const isFull = round.length > 0 && round.every((one) => one.isFull);
      return followedBy(value, isFull ? ["full"] : []);
    }
    const parts = value.match(/(?:[^\s(]|\([^)]*\))+/g) ?? [];
    const { length } = parts.filter((part) => part !== "!important");
    const partAt = (at: number) =>
      at < length ? at : at === 3 && length > 1 ? 1 : 0;
    return parts
      .map((part, index) => {
        const radius = computed("borderTopLeftRadius", part);
        if (!radius) return part;
        const uses = drawn.flatMap((rounded) =>
          rounded.filter(
            (one, at) =>
              one.isRound &&
              (corner < 0 ? partAt(at) === index : corner === at) &&
              (!mayBeOverridden || one.value === radius),
          ),
        );
        const partial = uses.filter(({ isFull }) => !isFull);
        const values = uses.length ? partial.map((one) => one.value) : [radius];
        const names = [...new Set(values)].flatMap((one) =>
          tokenNames("radius", one),
        );
        if (partial.length < uses.length) names.unshift("full");
        return followedBy(part, names);
      })
      .join(" ");
  };

  const cornerProperties = [
    "border-top-left-radius",
    "border-top-right-radius",
    "border-bottom-right-radius",
    "border-bottom-left-radius",
  ];
  const nameTokens = (
    css: string,
    boxesAt: (offset: number) => Element[],
    mayBeOverridden: boolean,
  ) =>
    css.replace(
      /([\w-]+)(\s*:\s*)((?:"[^"]*"|'[^']*'|\((?:[^()]|\([^()]*\))*\)|[^;{}"'()])+)(?=[;}]|$)/g,
      (_, property: string, colon: string, value: string, at: number) => {
        const name = property.toLowerCase();
        const lead = property + colon;
        const corner = cornerProperties.indexOf(name);
        if (name === "border-radius" || corner >= 0)
          return lead + nameRadii(value, corner, boxesAt(at), mayBeOverridden);
        if (name === "box-shadow") {
          const shadow = value.replace(/\s*!important/, "");
          const names = tokenNames("shadow", computed("boxShadow", shadow));
          if (names.length) return lead + followedBy(value, names);
        }
        return lead + nameColors(name, value);
      },
    );

  const matching = (selector: string) => {
    try {
      return [...document.querySelectorAll(selector)].filter(
        (element) => element !== probe,
      );
    } catch {
      return [];
    }
  };
  const rules = [...document.querySelectorAll("style")]
    .filter((style) => !style.closest("svg"))
    .flatMap((style) => {
      const css = style.textContent
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(
          /data:font\/woff2;base64,[A-Za-z0-9+/=]+/g,
          "data:font/woff2;base64,[embedded]",
        );
      const boxesAt = (offset: number) => {
        const block = css.lastIndexOf("{", offset);
        const selector = css.slice(0, block).split(/[{};]/).at(-1) ?? "";
        return matching(selector.trim());
      };
      return nameTokens(css, boxesAt, true).split("\n");
    })
    .map(collapse)
    .filter(Boolean);

  const nameOf = (element: Element) => {
    const { labels } = element as Partial<HTMLInputElement>;
    const textOf = (elements: Iterable<Element | null>) =>
      collapse([...elements].map((one) => one?.textContent ?? "").join(" "));
    const ids = element.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
    return (
      textOf(ids.map((id) => document.getElementById(id))) ||
      collapse(element.getAttribute("aria-label")) ||
      collapse(element.getAttribute("alt")) ||
      textOf(labels ?? []) ||
      collapse(element.getAttribute("title"))
    );
  };
  const named = [
    "class",
    "style",
    "aria-label",
    "aria-labelledby",
    "alt",
    "title",
  ];
  const shapeOf = (element: Element, isSvg: boolean) => {
    const parts = [element.localName];
    if (isSvg) {
      const { width, height } = getComputedStyle(element);
      parts.push(`${String(parseFloat(width))}x${String(parseFloat(height))}`);
    }
    for (const { name, value } of element.attributes)
      if (
        !named.includes(name) &&
        (!isSvg || /^(?:id|role|aria-.*)$/.test(name))
      )
        parts.push(value ? `${name}="${collapse(value)}"` : name);
    const classes = collapse(element.getAttribute("class"));
    if (classes) parts.push(`class="${classes}"`);
    const style = collapse(element.getAttribute("style"));
    if (style) parts.push(`{${nameTokens(style, () => [element], false)}}`);
    return parts.join(" ");
  };

  const read = (element: Element): FrameNode[] => {
    if (element.matches("script, style, link, meta, title, helmet")) return [];
    const isSvg = element.localName === "svg";
    const node: FrameNode = {
      shape: shapeOf(element, isSvg),
      name: nameOf(element),
      copy: "",
      children: [],
    };
    if (isSvg) {
      const drawn = element.cloneNode(true) as Element;
      for (const name of ["width", "height", "class", "style", "aria-label"])
        drawn.removeAttribute(name);
      node.svg = drawn.outerHTML;
      node.copy = collapse(
        [...element.querySelectorAll("title, text")]
          .map((text) => text.textContent)
          .join(" "),
      );
      return [node];
    }
    node.children = [...element.childNodes].flatMap((child) => {
      if (child instanceof Element) return read(child);
      const copy = child instanceof Text ? collapse(child.data) : "";
      return copy ? [{ shape: "", name: "", copy, children: [] }] : [];
    });
    const [only, ...others] = node.children;
    if (only && !only.shape && !others.length) {
      node.copy = only.copy;
      node.children = [];
    }
    const isWrapper =
      element.matches("body, x-dc") && !element.attributes.length && !node.copy;
    return isWrapper ? node.children : [node];
  };
  return { rules, nodes: read(document.body) };
}
