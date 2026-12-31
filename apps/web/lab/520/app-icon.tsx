import { useId } from "react";

const mask =
  "M512 0C868 0 1024 156 1024 512S868 1024 512 1024S0 868 0 512S156 0 512 0Z";

export function AppIcon({
  artwork,
  className,
}: {
  readonly artwork: string;
  readonly className: string;
}) {
  const id = useId();
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 1024 1024">
      <clipPath id={id}>
        <path d={mask} />
      </clipPath>
      <image
        href={artwork}
        width="1024"
        height="1024"
        clipPath={`url(#${id})`}
      />
    </svg>
  );
}

export function OtherApp({ className }: { readonly className: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 1024 1024">
      <path d={mask} fill="currentColor" />
    </svg>
  );
}
