import { webRoutes } from "@bloom/contracts/web-routes";
import { useSyncExternalStore } from "react";
import {
  BrowserRouter,
  Route,
  Routes,
  matchPath,
  useLocation,
} from "react-router";
import { useReducedMotion } from "../motion/reduced-motion.ts";
import type { OfflineReadiness } from "../pwa/offline-readiness.ts";
import "./app.css";
import {
  AccessRemoved,
  OpenFailed,
  OpeningScreen,
  SignIn,
} from "./access-screens.tsx";
import type { AccessState, OpenedProps } from "./access-state.ts";
import { useBrowserAnimatedBack } from "./browser-animated-back.ts";
import { Calendar } from "./calendar.tsx";
import { useHistory } from "./history.ts";
import { Insights } from "./insights.tsx";
import { Log } from "./placeholders.tsx";
import { Screens, useScreenChange } from "./screens.tsx";
import { Settings } from "./settings.tsx";
import { Shell } from "./shell.tsx";
import { useTabPlaces } from "./tab-places.ts";
import { Today } from "./today.tsx";

export function App({
  access,
  readiness,
}: {
  readonly access: AccessState;
  readonly readiness: OfflineReadiness;
}) {
  const view = useSyncExternalStore(access.subscribe, access.view);
  const startSignIn = () => {
    void access.startSignIn();
  };
  switch (view.kind) {
    case "opening":
      return <OpeningScreen />;
    case "opened":
      return (
        <BrowserRouter useTransitions={false}>
          <ShellRoutes
            key={view.account.accountId}
            access={access}
            view={view}
            readiness={readiness}
          />
        </BrowserRouter>
      );
    case "sign-in":
      return (
        <SignIn
          problem={view.problem}
          attempt={view.attempt}
          onContinue={startSignIn}
        />
      );
    case "access-removed":
      return <AccessRemoved onContinue={startSignIn} />;
    case "open-failed":
      return <OpenFailed failure={view.failure} />;
  }
}

function ShellRoutes({
  access,
  view,
  readiness,
}: OpenedProps & { readonly readiness: OfflineReadiness }) {
  const history = useHistory(view.account);
  const { returnToStart } = useTabPlaces(view.account, history);
  const location = useLocation();
  const isSettings = matchPath(webRoutes.settings, location.pathname) !== null;
  const { tabsScreen, settingsButton, backButton } =
    useScreenChange(isSettings);
  const isReduced = useReducedMotion();
  const didBrowserAnimate = useBrowserAnimatedBack();
  const isInstant = isReduced || didBrowserAnimate;
  return (
    <Screens
      isSettings={isSettings}
      isInstant={isInstant}
      tabsScreen={tabsScreen}
    >
      <Routes location={location}>
        <Route
          element={
            <Shell
              access={access}
              view={view}
              isInstant={isInstant}
              settingsButton={settingsButton}
              onReopenTab={returnToStart}
            />
          }
        >
          <Route
            path={webRoutes.today}
            element={<Today account={view.account} history={history} />}
          />
          <Route path={webRoutes.log} element={<Log />} />
          <Route
            path={webRoutes.calendar}
            element={<Calendar account={view.account} history={history} />}
          />
          <Route
            path={webRoutes.insights}
            element={<Insights account={view.account} history={history} />}
          />
        </Route>
        <Route
          path={webRoutes.settings}
          element={
            <Settings
              key={view.account.accountId}
              access={access}
              view={view}
              history={history}
              readiness={readiness}
              backButton={backButton}
            />
          }
        />
      </Routes>
    </Screens>
  );
}
