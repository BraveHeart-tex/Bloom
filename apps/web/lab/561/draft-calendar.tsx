import { webRoutes } from "@bloom/contracts/web-routes";
import { ShellFrame } from "../shell-frame.tsx";
import { CalendarTab } from "../tabs.tsx";
import { account } from "./encounters.ts";
import { HeartMarker } from "./heart-icons.tsx";
import { Inserted } from "./inserted.tsx";

const encounterDays = [10, 12, 18, 20];

const places = encounterDays.map((number) => ({
  number,
  place: (host: HTMLElement) => {
    const day = document.querySelector(
      `ol[aria-labelledby=calendar-month] > li:nth-child(${String(number)}) button`,
    );
    day?.lastElementChild?.append(host);
    return day !== null;
  },
}));

function beforeToday(host: HTMLElement) {
  if (!document.querySelector("ol[aria-labelledby=calendar-month]"))
    return false;
  const today = document.querySelector(
    "[aria-labelledby=calendar-key] > ul > li:last-child",
  );
  today?.before(host);
  return today !== null;
}

export function DraftCalendar() {
  return (
    <ShellFrame account={account} path={webRoutes.calendar}>
      <CalendarTab account={account} />
      {places.map(({ number, place }) => (
        <Inserted key={number} place={place}>
          <HeartMarker />
        </Inserted>
      ))}
      <Inserted place={beforeToday}>
        <li className="flex items-center gap-2.5 text-base font-bold">
          <span aria-hidden="true" className="flex w-7.5 justify-center">
            <HeartMarker />
          </span>
          Intimacy
        </li>
      </Inserted>
    </ShellFrame>
  );
}
