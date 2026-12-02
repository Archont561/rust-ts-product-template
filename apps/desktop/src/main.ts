import "@unocss/reset/tailwind.css";
import "virtual:uno.css";
import { mount } from "svelte";
import App from "./App.svelte";

const target = document.getElementById("app");
if (target) {
  mount(App, { target });
}
