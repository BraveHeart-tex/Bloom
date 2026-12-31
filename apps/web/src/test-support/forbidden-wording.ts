const phase = String.raw`\b(phase|follicular|luteal|ovulat\w*)\b`;
const feeling = String.raw`\b(feel\w*|moods?|energy|energetic|productiv\w*|sociab\w*|creativ\w*|appetite|irritab\w*|tired\w*|calm\w*|happ\w+|sad\w*|anxi\w*)\b`;

const forbidden = {
  "safe days": /\b(un)?safe\b.{0,20}\b(days?|times?|window|sex)\b/i,
  effectiveness: /\b(in)?effective(ness|ly)?\b/i,
  probability: /\b(probab\w*|chances?|odds|likel(y|ihood))\b|\d\s?%(?=\s|$)/i,
  "confirmed ovulation":
    /\bconfirm\w*\b.*\b(ovulat\w*|fertil\w*)\b|\b(ovulat\w*|fertil\w*)\b.*\bconfirm\w*\b/i,
  "phase to feeling": new RegExp(
    `${phase}.*${feeling}|${feeling}.*${phase}`,
    "i",
  ),
};

export const forbiddenWording = (texts: readonly string[]) =>
  texts.flatMap((text) =>
    Object.entries(forbidden)
      .filter(([, pattern]) => pattern.test(text))
      .map(([rule]) => `${rule}: ${text}`),
  );

export function renderedTexts(root: Element): string[] {
  return [...root.querySelectorAll("*")].flatMap((element) => [
    ...([...element.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    )
      ? [element.textContent]
      : []),
    ...["aria-label", "alt", "title", "placeholder"].flatMap(
      (name) => element.getAttribute(name) ?? [],
    ),
  ]);
}
