import type { ReactNode } from "react";

function Drawn({
  className = "size-7",
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

function Face({ children }: { readonly children: ReactNode }) {
  return (
    <Drawn className="size-7 text-butter-foreground">
      <circle cx="12" cy="12" r="8.6" className="fill-mood-face" />
      {children}
    </Drawn>
  );
}

const tinted = { fill: "currentColor", fillOpacity: ".22" };
const solid = { fill: "currentColor", stroke: "none" };
const bolt = "M2.2-5.2 0-1.8h2.6L.8 1.4";

const waist =
  "M7.2 3.2c-.5 3 .8 5 .8 7.4 0 3-2.8 4.6-2.8 9.9h13.6c0-5.3-2.8-6.9-2.8-9.9 0-2.4 1.3-4.4.8-7.4";
const leg =
  "M8.2 3h6.6c0 3-.5 5-.8 7.5-.3 2.6-.2 4.6-.4 6.8 1.4.5 3.5.8 4.2 1.8.5.8 0 1.6-.8 1.6H9.2c-.6 0-1-.4-1-1 0-3 .7-5 .4-8.2C8.4 9 7.9 6 8.2 3Z";

export const LowerBackPainIcon = (
  <Drawn>
    <g transform="translate(-2.6 0)">
      <path d={waist} {...tinted} />
      <path d="M12 4.2v.1M12 7.6v.1M12 11v.1M12 14.4v.1M12 17.6v.1" />
    </g>
    <path transform="translate(18.6 12.4)" d={bolt} />
  </Drawn>
);

export const LegPainIcon = (
  <Drawn>
    <g transform="translate(-2.8 0)">
      <path d={leg} {...tinted} />
    </g>
    <path transform="translate(17.4 10.6)" d={bolt} />
  </Drawn>
);

export const SensitiveIcon = (
  <Face>
    <g {...solid}>
      <circle cx="8.8" cy="11.6" r="2.3" />
      <circle cx="15.2" cy="11.6" r="2.3" />
    </g>
    <g className="fill-mood-face" stroke="none">
      <circle cx="8.1" cy="10.8" r=".85" />
      <circle cx="14.5" cy="10.8" r=".85" />
    </g>
    <path d="M7 7.6l2-.8M17 7.6l-2-.8M10.6 16.8c.8-.7 2-.7 2.8 0" />
  </Face>
);

export const MoodSwingsIcon = (
  <Drawn className="size-7 text-butter-foreground">
    <circle cx="16" cy="7.8" r="5.8" className="fill-mood-face" />
    <path d="M14.4 6.4v.1M17.9 6.4v.1M14.8 10c.7-.7 2.2-.7 2.9 0" />
    <circle cx="8.6" cy="15" r="6.2" className="fill-mood-face" />
    <path d="M6.4 13.6v.1M10.8 13.6v.1M6 16.4c1 1.7 4.2 1.7 5.2 0" />
  </Drawn>
);
