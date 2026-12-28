import { defineConfig } from "vite";
import lab from "../../lab/vite.config.ts";

export default defineConfig({
  ...lab,
  base: "/local-lab/",
  build: {
    outDir: "../../node_modules/.tmp/browser-tests/lab",
    emptyOutDir: true,
  },
});
