import type { ComponentType } from "react";
import { linkClassName } from "../src/app/class-names.ts";
import { createRoot } from "react-dom/client";
import "./lab.css";

interface LabDirection {
  readonly letter: string;
  readonly name: string;
  readonly pitch: string;
  readonly tradeOffs: string;
  readonly frames: Readonly<Record<string, ComponentType>>;
}

interface LabTicket {
  readonly title: string;
  readonly directions: readonly LabDirection[];
}

export type LabTickets = Readonly<Record<string, LabTicket>>;

const primarySize = "402x874";
const sizes = [primarySize, "360x800", "800x360"];
const safariBars = 54 + 96;

const frameUrl = (frame: string, preset: Record<string, string> = {}) =>
  `?${new URLSearchParams({ frame, ...preset }).toString()}`;

function SizedFrame({
  frame,
  size,
  safeArea,
}: {
  readonly frame: string;
  readonly size: string;
  readonly safeArea: string;
}) {
  const [width = 0, height = 0] = size.split("x").map(Number);
  return (
    <iframe
      className="shrink-0 bg-card shadow-card"
      title={frame}
      src={frameUrl(frame, { "safe-area": safeArea })}
      width={width}
      height={safeArea === "safari" ? height - safariBars : height}
    />
  );
}

const textLink = `${linkClassName} py-3 underline`;

function AllTickets() {
  return (
    <a className={textLink} href="./">
      All tickets
    </a>
  );
}

export function Index({ tickets }: { readonly tickets: LabTickets }) {
  return (
    <main className="flex max-w-2xl flex-col gap-6 p-6">
      <h1>Design lab</h1>
      <nav aria-label="Design tickets">
        <ul className="flex flex-col gap-2">
          {Object.entries(tickets).map(([id, { title }]) => (
            <li key={id}>
              <a className={textLink} href={`?ticket=${id}`}>
                #{id} {title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}

export function Recovery() {
  return (
    <main className="flex max-w-2xl flex-col items-start gap-6 p-6">
      <h1>Page not found</h1>
      <p>This ticket or frame isn’t in the design lab.</p>
      <AllTickets />
    </main>
  );
}

export function Overview({
  id,
  ticket,
}: {
  readonly id: string;
  ticket: LabTicket;
}) {
  return (
    <main className="flex flex-col items-start gap-6 p-6">
      <AllTickets />
      <h1 className="max-w-full">
        #{id} {ticket.title}
      </h1>
      <div className="w-full overflow-x-auto">
        <div className="flex w-max items-start gap-10">
          {ticket.directions.map(
            ({ letter, name, pitch, tradeOffs, frames }) => (
              <section
                key={letter}
                aria-labelledby={`direction-${letter}`}
                className="flex w-[402px] flex-col gap-3"
              >
                <h2 id={`direction-${letter}`} className="text-2xl font-black">
                  Direction {letter} “{name}”
                </h2>
                <p>{pitch}</p>
                <p>Trade-offs: {tradeOffs}</p>
                {Object.keys(frames).map((frame) => (
                  <article key={frame} className="flex flex-col gap-2">
                    <a className={textLink} href={frameUrl(frame)}>
                      {frame}
                    </a>
                    <SizedFrame
                      frame={frame}
                      size={primarySize}
                      safeArea="installed"
                    />
                  </article>
                ))}
              </section>
            ),
          )}
        </div>
      </div>
    </main>
  );
}

function Lab({
  tickets,
  params,
}: {
  readonly tickets: LabTickets;
  readonly params: URLSearchParams;
}) {
  const id = params.get("ticket") ?? "";
  const ticket = tickets[id];

  const frame = params.get("frame") ?? "";
  const Frame = Object.values(tickets)
    .flatMap(({ directions }) => directions)
    .find(({ frames }) => frame in frames)?.frames[frame];
  if (!params.has("ticket") && !params.has("frame"))
    return <Index tickets={tickets} />;
  if ((params.has("ticket") && !ticket) || (params.has("frame") && !Frame))
    return <Recovery />;
  if (ticket) return <Overview id={id} ticket={ticket} />;
  if (Frame === undefined) return <Recovery />;

  const size = params.get("size");
  if (size === null) return <Frame />;
  if (!sizes.includes(size)) return <p>Sizes: {sizes.join(", ")}.</p>;
  const safeArea = params.get("safe-area") ?? "installed";
  return <SizedFrame frame={frame} size={size} safeArea={safeArea} />;
}

export function showLab(tickets: LabTickets): void {
  const root = document.getElementById("root");
  if (root === null) throw new Error("Missing #root element");
  const params = new URLSearchParams(window.location.search);
  const safeArea = params.get("safe-area");
  if (safeArea !== null && !params.has("size")) {
    document.documentElement.dataset.safeArea = safeArea;
  }
  createRoot(root).render(<Lab tickets={tickets} params={params} />);
}
