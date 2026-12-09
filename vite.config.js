import { defineConfig } from "vite";

// Static build for GitHub Pages project pages: relative asset URLs,
// output lands in webapp/ where the Cognition OS builder picks it up.
export default defineConfig({
  base: "./",
  build: {
    outDir: "webapp",
    emptyOutDir: true,
    target: "es2020",
  },
});
