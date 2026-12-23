import { defineConfig } from "vite";

export default defineConfig({
  root: "harness",
  build: {
    outDir: "../../node_modules/.tmp/browser-tests/harness",
    emptyOutDir: true,
  },
});
