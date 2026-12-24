import { webkit } from "@playwright/test";

export default async function warmUp() {
  const browser = await webkit.launch();
  const page = await browser.newPage();
  await page.goto(`http://localhost:${process.env.WORKER_PORT ?? ""}/`);
  await browser.close();
}
