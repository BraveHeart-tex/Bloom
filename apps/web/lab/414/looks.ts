interface Look {
  readonly calendar: string;
  readonly headline: string;
  readonly title: string;
}

const reflow = [
  "contents",
  "[&>div:first-child]:h-auto [&>div:first-child]:min-h-14 [&>div:first-child]:flex-wrap",
  "[&>div:first-child>h1]:basis-auto",
  "[&>div:first-child>button:nth-of-type(1)]:ml-auto",
].join(" ");

const pairKeptTogether =
  "[&>div:first-child>button:nth-of-type(1)]:mr-13.5 [&>div:first-child>button:nth-of-type(2)]:-ml-13.5";
const closerPairKeptTogether =
  "[&>div:first-child]:gap-1.5 [&>div:first-child>button:nth-of-type(1)]:mr-12.5 [&>div:first-child>button:nth-of-type(2)]:-ml-12.5";

const daysStay44Wide =
  "[&>div:nth-of-type(2)]:px-[clamp(0px,(100%+1.25rem-308px)/2,0.625rem)]";

const largerKey =
  "[&_section_li]:text-base [&_section_ul]:grid-cols-[repeat(auto-fit,minmax(8.25rem,1fr))]";

export const fitsThePhone: Look = {
  calendar: `${reflow} ${pairKeptTogether} ${daysStay44Wide} ${largerKey} narrow:[&_h1]:text-4xl`,
  headline: "text-6xl narrow:text-5xl",
  title: "narrow:text-4xl",
};

export const oneSmallerTitle: Look = {
  calendar: `${reflow} ${pairKeptTogether} ${daysStay44Wide} ${largerKey} [&_h1]:text-4xl [&_ol_button]:text-xl`,
  headline: "text-5xl",
  title: "text-4xl",
};

export const quietYear: Look = {
  calendar: `${reflow} ${closerPairKeptTogether} ${daysStay44Wide} ${largerKey} [&_h1>span]:text-lg`,
  headline: "text-6xl",
  title: "",
};
