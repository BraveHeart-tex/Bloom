import { AppIcon, OtherApp } from "./app-icon.tsx";

const others = [
  "text-sky",
  "text-card",
  "text-mint",
  "text-butter",
  "text-card",
  "text-lilac",
  "text-sky",
  "text-mint",
  "text-card",
  "text-butter",
  "text-lilac",
];
const dock = ["text-mint", "text-card", "text-sky", "text-butter"];

export function DraftHomeScreen({ artwork }: { readonly artwork: string }) {
  return (
    <main
      aria-label="Home Screen"
      className="flex min-h-dvh flex-col justify-between bg-past-estimate px-6 pt-20 pb-8"
    >
      <ul className="grid grid-cols-4 gap-y-7">
        {others.map((color, index) => (
          <li key={index} className="flex flex-col items-center">
            <OtherApp className={`size-15 ${color}`} />
          </li>
        ))}
        <li className="flex flex-col items-center gap-1 text-2xs font-semibold text-primary-foreground">
          <AppIcon artwork={artwork} className="size-15" />
          Bloom
        </li>
      </ul>
      <ul className="grid grid-cols-4">
        {dock.map((color, index) => (
          <li key={index} className="flex flex-col items-center">
            <OtherApp className={`size-15 ${color}`} />
          </li>
        ))}
      </ul>
    </main>
  );
}
