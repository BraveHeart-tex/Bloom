import { webRoutes } from "@bloom/contracts/web-routes";
import { Link, useLocation, useNavigate } from "react-router";
import { Button } from "#ui/button";
import { BackIcon } from "#ui/icons";
import {
  headerClassName,
  linkClassName,
  mainClassName,
  pageClassName,
} from "./class-names.ts";

export function Today() {
  return (
    <>
      <h1>Today</h1>
      <Link className={linkClassName} to={webRoutes.log}>
        Log
      </Link>
    </>
  );
}

export function Log() {
  const navigate = useNavigate();
  const isFirstPage = useLocation().key === "default";
  return (
    <>
      <Button
        onClick={() => {
          void (isFirstPage
            ? navigate(webRoutes.today, { replace: true })
            : navigate(-1));
        }}
      >
        Back
      </Button>
      <h1>Log</h1>
    </>
  );
}

export function Calendar() {
  return <h1>Calendar</h1>;
}

export function Insights() {
  return <h1>Insights</h1>;
}

export function Settings() {
  return (
    <div className={pageClassName}>
      <header className={headerClassName}>
        <Link
          className={`${linkClassName} gap-0.5 text-lg`}
          to={webRoutes.today}
        >
          <BackIcon />
          Today
        </Link>
        <h1 className="pointer-events-none absolute inset-x-0 text-center text-xl">
          Settings
        </h1>
      </header>
      <main className={mainClassName} />
    </div>
  );
}
