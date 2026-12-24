import { webRoutes } from "@bloom/contracts/web-routes";
import { NavLink, Outlet } from "react-router";
import { linkClassName, mainClassName, pageClassName } from "./class-names.ts";

const tabs = [
  { name: "Today", path: webRoutes.today },
  { name: "Calendar", path: webRoutes.calendar },
  { name: "Insights", path: webRoutes.insights },
];

export function Shell() {
  return (
    <div className={pageClassName}>
      <header className="flex justify-end px-4">
        <NavLink className={linkClassName} to={webRoutes.settings}>
          Settings
        </NavLink>
      </header>
      <main className={mainClassName}>
        <Outlet />
      </main>
      <nav
        className="sticky bottom-0 border-t bg-background pb-[env(safe-area-inset-bottom)]"
        aria-label="Main"
      >
        <ul className="flex">
          {tabs.map(({ name, path }) => (
            <li className="flex-1 text-center" key={path}>
              <NavLink className={linkClassName} to={path}>
                {name}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
