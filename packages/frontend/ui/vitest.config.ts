import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { defineConfig } from "vitest/config";

// Story tests for the UI catalog. `@storybook/addon-vitest` turns every export in a
// `*.stories.ts` file into a Vitest case that mounts the story and fails on a render or
// runtime error, so the catalog is verified without a browser: `@vitest/browser` and
// `@vitest/browser-playwright` are optional peers of the addon and are deliberately not
// installed. jsdom supplies the DOM Svelte mounts into.
//
// This is a separate lane from `bun test`, which only discovers `*.test.ts` / `*.spec.ts`
// and therefore never sees `*.stories.ts`.
export default defineConfig({
  plugins: [storybookTest({ configDir: ".storybook" })],
  test: {
    environment: "jsdom",
  },
});
