interface Look {
  readonly headline: string;
  readonly title: string;
}

export const fitsThePhone: Look = {
  headline: "text-6xl narrow:text-5xl",
  title: "narrow:text-4xl",
};
