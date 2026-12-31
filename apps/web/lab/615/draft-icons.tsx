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

export const BackWithMarks = (
  <Drawn>
    <path d={waist} {...tinted} />
    <path d="M12 4v5.4" />
    <circle cx="12" cy="15.4" r="1.5" {...solid} />
    <path d="M9 13.4a3.6 3.6 0 0 0 0 4M15 13.4a3.6 3.6 0 0 1 0 4" />
  </Drawn>
);

export const LegWithMarks = (
  <Drawn>
    <path d={leg} {...tinted} />
    <path d="M5.4 9.6 3.8 8.8M5.2 12.4H3.4M5.4 15.2l-1.6.8M17.2 9.6l1.6-.8M17.4 12.4h1.8" />
  </Drawn>
);

export const BackWithBolt = (
  <Drawn>
    <g transform="translate(-2.6 0)">
      <path d={waist} {...tinted} />
      <path d="M12 4.2v.1M12 7.6v.1M12 11v.1M12 14.4v.1M12 17.6v.1" />
    </g>
    <path transform="translate(18.6 12.4)" d={bolt} />
  </Drawn>
);

export const LegWithBolt = (
  <Drawn>
    <g transform="translate(-2.8 0)">
      <path d={leg} {...tinted} />
    </g>
    <path transform="translate(17.4 10.6)" d={bolt} />
  </Drawn>
);

export const BackOnFigure = (
  <Drawn>
    <circle cx="12" cy="4.6" r="2.4" {...tinted} />
    <path
      d="M5.4 20.8v-6.4c0-3.2 2.4-5 6.6-5s6.6 1.8 6.6 5v6.4M8.6 14.4v6.4M15.4 14.4v6.4"
      {...tinted}
    />
    <circle cx="12" cy="17.4" r="2" {...solid} />
  </Drawn>
);

export const LegOnFigure = (
  <Drawn>
    <path d="M6.2 3.2h11.6l-.9 17.6h-3.5L12 10l-1.4 10.8H7.1Z" {...tinted} />
    <path d="M6 6.6h12" />
    <circle cx="15.1" cy="13.6" r="1.3" {...solid} />
  </Drawn>
);

export const SensitiveTear = (
  <Face>
    <g {...solid}>
      <circle cx="9.2" cy="10.6" r="1.2" />
      <circle cx="14.8" cy="10.6" r="1.2" />
    </g>
    <path d="M9.6 16.2c.9-.8 2.3-.8 3.2 0" />
    <path
      d="M16.2 12.6c1 1.4 1.5 2.2 1.5 3a1.5 1.5 0 0 1-3 0c0-.8.5-1.6 1.5-3Z"
      className="fill-sky-foreground"
      stroke="none"
    />
  </Face>
);

export const SensitiveWelling = (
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

export const SensitiveCrying = (
  <Face>
    <path d="M7.4 10.2c.8.8 2 .8 2.8 0M13.8 10.2c.8.8 2 .8 2.8 0" />
    <path d="M9.8 16.4c1.2-1 3.2-1 4.4 0" />
    <path
      d="M8.4 12.8v3M15.6 12.8v3"
      className="stroke-sky-foreground"
      strokeWidth="2"
    />
  </Face>
);

export const SwingsSplit = (
  <Face>
    <path
      d="M12 3.4a8.6 8.6 0 0 1 0 17.2Z"
      fill="currentColor"
      fillOpacity=".35"
      stroke="none"
    />
    <path d="M12 3.4v17.2" strokeWidth="1.2" />
    <path d="M6.8 10.8c.6-1.1 2-1.1 2.6 0M6.8 14.2c.6 1.6 1.8 2.4 3.2 2.5" />
    <circle cx="15.6" cy="10.8" r="1.2" {...solid} />
    <path d="M16.8 16c-.5-.9-1.4-1.4-2.5-1.4" />
  </Face>
);

export const SwingsPair = (
  <Drawn className="size-7 text-butter-foreground">
    <circle cx="16" cy="7.8" r="5.8" className="fill-mood-face" />
    <path d="M14.4 6.4v.1M17.9 6.4v.1M14.8 10c.7-.7 2.2-.7 2.9 0" />
    <circle cx="8.6" cy="15" r="6.2" className="fill-mood-face" />
    <path d="M6.4 13.6v.1M10.8 13.6v.1M6 16.4c1 1.7 4.2 1.7 5.2 0" />
  </Drawn>
);

export const SwingsArrows = (
  <Drawn className="size-7 text-butter-foreground">
    <circle cx="9" cy="12" r="7" className="fill-mood-face" />
    <path d="M6.6 10.4v.1M11.4 10.4v.1M6.2 14.4c.9-1.1 1.9-1.1 2.8 0s1.9 1.1 2.8 0" />
    <path d="M20 5.4v13.2M18 7.4l2-2 2 2M18 16.6l2 2 2-2" />
  </Drawn>
);
