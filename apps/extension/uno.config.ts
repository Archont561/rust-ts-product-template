import { defineConfig, presetWind4 } from "unocss";

// Utility-first styling for the WXT browser extension frontend. presetWind4 supplies the
// Tailwind-compatible scale the Svelte components use (spacing, type, colour).
// UnoCSS extracts candidates from every module Vite transforms, so the .svelte
// files need no extra content globs.
export default defineConfig({
  presets: [presetWind4()],
});
