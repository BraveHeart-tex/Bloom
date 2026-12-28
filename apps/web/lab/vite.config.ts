import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const refuseWorkspaceOnNetwork: Plugin = {
  name: "refuse-workspace-on-network",
  config: ({ server }, { command, isPreview }) => {
    if (command === "serve" && !isPreview && server?.host) {
      throw new Error(
        "The development server offers the whole workspace. Use pnpm lab:phone, which serves only the built lab.",
      );
    }
  },
};

export default defineConfig({
  appType: "mpa",
  plugins: [react(), tailwindcss(), refuseWorkspaceOnNetwork],
  build: { outDir: "../node_modules/.tmp/lab", emptyOutDir: true },
});
