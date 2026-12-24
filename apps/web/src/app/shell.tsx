import { webRoutes } from "@bloom/contracts/web-routes";
import { NavLink, Outlet } from "react-router";

const tabs = [
  { name: "Today", path: webRoutes.today },
  { name: "Calendar", path: webRoutes.calendar },
  { name: "Insights", path: webRoutes.insights },
];

export function Shell() {
  return (
    <div className="shell">
      <header className="shell-header">
        <NavLink className="shell-link" to={webRoutes.settings}>
          Settings
        </NavLink>
      </header>
      <main>
        <Outlet />
      </main>
      <nav className="shell-tabs" aria-label="Main">
        <ul>
          {tabs.map(({ name, path }) => (
            <li key={path}>
              <NavLink className="shell-link" to={path}>
                {name}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
