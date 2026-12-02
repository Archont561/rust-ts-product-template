import { type ToolContext, tool } from "@archont561/tasknest";

export const typecheck = tool(
  {
    name: "typecheck",
    description: "Type-check the WXT extension entrypoints and configs (apps/extension).",
    requires: ["bun"],
  },
  (ctx: ToolContext) => {
    // `wxt prepare` regenerates .wxt/, which is gitignored and supplies the ambient
    // types for WXT's auto-imported globals (defineBackground, browser, …). Without it
    // a fresh clone fails with TS2304 on every entrypoint.
    ctx.run(["bun", "run", "typecheck"]);
  },
);
