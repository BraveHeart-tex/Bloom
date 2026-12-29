import { linkClassName } from "../../src/app/class-names.ts";
import { tickets } from "../registry.ts";

const textLink = `${linkClassName} py-3 underline`;

export function AllTickets() {
  return (
    <a className={textLink} href="/">
      All tickets
    </a>
  );
}

export function DraftIndex() {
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

export function DraftRecovery() {
  return (
    <main className="flex max-w-2xl flex-col items-start gap-6 p-6">
      <h1>Page not found</h1>
      <p>This ticket or frame isn’t in the design lab.</p>
      <AllTickets />
    </main>
  );
}

export function DraftOverview() {
  const ticket = tickets[428];
  if (!ticket) throw new Error("Missing production-screen fixtures");
  return (
    <main className="flex flex-col items-start gap-6 p-6">
      <AllTickets />
      <h1 className="max-w-full">#428 {ticket.title}</h1>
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
                    <a
                      className={textLink}
                      href={`?frame=${encodeURIComponent(frame)}`}
                    >
                      {frame}
                    </a>
                    <iframe
                      className="shrink-0 bg-card shadow-card"
                      title={frame}
                      src={`?frame=${encodeURIComponent(frame)}&safe-area=installed`}
                      width={402}
                      height={874}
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
