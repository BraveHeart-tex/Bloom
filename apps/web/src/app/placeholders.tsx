import { webRoutes } from "@bloom/contracts/web-routes";
import { useLocation, useNavigate } from "react-router";
import { Button } from "#ui/button";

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
