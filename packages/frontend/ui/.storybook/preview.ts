import "@unocss/reset/tailwind.css";
import "virtual:uno.css";
import type { Preview } from "@storybook/svelte-vite";

const preview: Preview = {
  parameters: {
    controls: {
      matchers: { color: /(background|color)$/i, date: /Date$/i },
    },
  },
};

export default preview;
