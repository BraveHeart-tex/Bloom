import { realpathSync } from "node:fs";
import { join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const font =
  "/node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2";

const preloadSameFontUrlAsCssInDev: Plugin = {
  name: "preload-same-font-url-as-css-in-dev",
  apply: "serve",
  transformIndexHtml: (html) =>
    html.replace(
      font,
      join("/@fs/", realpathSync(join(import.meta.dirname, font))),
    ),
};

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadSameFontUrlAsCssInDev],
});
