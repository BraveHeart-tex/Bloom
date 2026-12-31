import { createHash } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA, type VitePWAOptions } from "vite-plugin-pwa";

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

function precacheWithSha256Revisions(): Pick<
  VitePWAOptions,
  "injectManifest" | "integration"
> {
  let outDir = "";
  const sha256 = (url: string) =>
    createHash("sha256")
      .update(readFileSync(join(outDir, url)))
      .digest("base64");
  return {
    integration: {
      configureOptions: ({ root, build }) => {
        outDir = resolve(root, build.outDir);
      },
    },
    injectManifest: {
      globPatterns: ["**/*"],
      manifestTransforms: [
        (entries) => ({
          manifest: entries.map((entry) => ({
            ...entry,
            revision: entry.revision === null ? null : sha256(entry.url),
          })),
        }),
      ],
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    preloadSameFontUrlAsCssInDev,
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src/pwa",
      filename: "service-worker.ts",
      injectRegister: false,
      manifest: false,
      ...precacheWithSha256Revisions(),
    }),
  ],
});
