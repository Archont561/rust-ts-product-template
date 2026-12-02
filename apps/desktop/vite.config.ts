import { svelte } from "@sveltejs/vite-plugin-svelte";
import UnoCSS from "unocss/vite";
import { defineConfig } from "vite";

// Tauri desktop shell. The Tauri shell loads this bundle from tauri.conf.json
// (devUrl in dev, frontendDist in release builds).
export default defineConfig({
  plugins: [UnoCSS(), svelte()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    target: "esnext",
    emptyOutDir: true,
  },
});
