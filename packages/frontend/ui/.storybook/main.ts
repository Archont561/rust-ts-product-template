import type { StorybookConfig } from "@storybook/svelte-vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import UnoCSS from "unocss/vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.ts"],
  addons: ["@storybook/addon-vitest"],
  framework: { name: "@storybook/svelte-vite", options: {} },
  viteFinal: (vite) => {
    vite.plugins ??= [];
    // @storybook/svelte-vite only declares @sveltejs/vite-plugin-svelte as a peer and
    // pushes its own docgen transform onto the plugin list. Both plugins have to be
    // unshifted so they run before that docgen transform sees raw .svelte source.
    vite.plugins.unshift(UnoCSS(), svelte());
    return vite;
  },
};

export default config;
