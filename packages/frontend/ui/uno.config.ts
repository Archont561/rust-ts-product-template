import { defineConfig, presetWind4 } from "unocss";

// Utility-first styling for the Storybook catalog. presetWind4 supplies the
// Tailwind-compatible scale the components use (spacing, type, colour).
export default defineConfig({
  presets: [presetWind4()],
});
