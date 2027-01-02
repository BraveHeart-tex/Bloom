import { screen, within } from "@testing-library/react";
import { Calendar } from "../app/calendar.tsx";
import { useHistory } from "../app/history.ts";
import type { AccountSession } from "../local";
import { renderComponent } from "./render-component.ts";

function CalendarTab({ account }: { readonly account: AccountSession }) {
  return <Calendar account={account} history={useHistory(account)} />;
}

export async function renderCalendarTab(account: AccountSession) {
  const rendered = renderComponent(<CalendarTab account={account} />);
  await screen.findByRole("heading", { level: 2 });
  const tap = (name: string) =>
    rendered.user.click(screen.getByRole("button", { name }));
  const marksSheet = async () => {
    await tap("What do the marks mean?");
    const sheet = await screen.findByRole("dialog");
    const groups = within(sheet)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => [
        heading.textContent,
        within(heading.closest("section") ?? sheet)
          .getAllByRole("listitem")
          .map(({ textContent }) => textContent),
      ]);
    await tap("Done");
    return groups;
  };
  return { ...rendered, account, marksSheet, tap };
}

const list = () =>
  screen.getByRole("list", {
    name: screen.getByRole("heading", { level: 1 }).textContent,
  });

export const named = (text: string) =>
  within(list())
    .getAllByRole("button")
    .map((button) => button.querySelector(".sr-only")?.textContent ?? "")
    .filter((name) => name.includes(text));

export const stripsOf = (strip: "expected" | "fertile" | "late") =>
  within(list())
    .getAllByRole("listitem")
    .flatMap((item, index) =>
      Array.from(
        item.querySelectorAll<HTMLElement>(`[data-strip="${strip}"]`),
        (run) => {
          const last = index + parseFloat(run.style.width) / 100;
          const open = run.classList.contains("border-l-0") ? " " : "(";
          const close = run.classList.contains("border-r-0") ? " " : ")";
          return `${open}${String(index + 1)}-${String(last)}${close}`;
        },
      ),
    );

export const eggDays = (egg: "behind" | "below") =>
  within(list())
    .getAllByRole("listitem")
    .flatMap((item, index) =>
      item.querySelector(`[data-egg="${egg}"]`) ? [index + 1] : [],
    );

export const cardText = () =>
  screen
    .getByRole("heading", { level: 2 })
    .closest("section")
    ?.textContent.trim();
