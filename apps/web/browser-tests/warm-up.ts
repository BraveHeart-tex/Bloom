import { webkit } from "@playwright/test";
import { capture, showApp } from "./frames-check.ts";

export default async function warmUp() {
  const browser = await webkit.launch();
  await showApp(
    { browser, baseURL: `http://localhost:${process.env.WORKER_PORT ?? ""}` },
    {
      stem: "warm-up",
      account: "open",
      session: "signed-out",
      connection: "online",
      url: "/",
      data: { periods: [], failsSave: false },
      steps: [],
    },
    capture,
  );
  await browser.close();
}
