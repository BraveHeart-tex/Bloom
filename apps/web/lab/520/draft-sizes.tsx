import { AppIcon } from "./app-icon.tsx";

const sizes = [
  { use: "Home Screen", points: 60, className: "size-15" },
  { use: "Search", points: 40, className: "size-10" },
  { use: "iOS Settings", points: 29, className: "size-7.25" },
  { use: "Notification", points: 20, className: "size-5" },
];

export function DraftSizes({ artwork }: { readonly artwork: string }) {
  return (
    <main className="flex min-h-dvh flex-col gap-6 bg-background px-6 pt-20 pb-8">
      <h1 className="text-3xl font-black">Icon sizes</h1>
      <figure className="flex flex-col items-center gap-3">
        <AppIcon artwork={artwork} className="size-45" />
        <figcaption className="text-sm font-bold text-muted-foreground">
          180 px, the Apple touch icon
        </figcaption>
      </figure>
      <Sizes artwork={artwork} className="bg-card text-foreground" />
      <Sizes artwork={artwork} className="bg-foreground text-background" />
    </main>
  );
}

function Sizes({
  artwork,
  className,
}: {
  readonly artwork: string;
  readonly className: string;
}) {
  return (
    <ul className={`flex flex-col gap-3 rounded-xl p-4 ${className}`}>
      {sizes.map(({ use, points, className: size }) => (
        <li key={use} className="flex items-center gap-4 font-bold">
          <span className="flex w-15 justify-center">
            <AppIcon artwork={artwork} className={size} />
          </span>
          <span className="flex-1">{use}</span>
          <span className="text-sm">{points} pt</span>
        </li>
      ))}
    </ul>
  );
}
