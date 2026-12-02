import type { Meta, StoryObj } from "@storybook/svelte-vite";
import GreetingCard from "./GreetingCard.svelte";

const meta = {
  title: "Components/GreetingCard",
  component: GreetingCard,
  tags: ["autodocs"],
  argTypes: {
    tone: { control: "radio", options: ["neutral", "error"] },
  },
  args: {
    title: "Desktop (Tauri v2)",
    message: "Hello from the shared UI package.",
    tone: "neutral",
  },
} satisfies Meta<GreetingCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ErrorMessage: Story = {
  args: { tone: "error", message: "The RPC service is unreachable." },
};

export const Empty: Story = {
  args: { message: "" },
};
