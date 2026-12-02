import { type ToolContext, tool } from "@archont561/tasknest";

/**
 * Type-check the Tasknest automation tools under `tools/`.
 *
 * `tools/` is the only substantial TypeScript in the repository with no tsconfig of its own:
 * `tsconfig.base.json` is extended by every package and app, but nothing at the root ever
 * included the automation tree, so all 24 tool files were Biome-linted (syntax and style) and
 * never type-checked. This task and `tsconfig.tools.json` close that gap.
 *
 * The task is named `typecheck` on purpose — `tools run --each typecheck` matches any canonical
 * name ending in `.typecheck`, so the tools tree joins the package and app type-checks in the
 * existing CI `typescript` job without a workflow change.
 */
export const typecheck = tool(
  {
    name: "typecheck",
    description: "Type-check the Tasknest automation tools under tools/ (tsconfig.tools.json).",
    marks: ["lint", "fast", "offline"],
    requires: ["bun"],
  },
  (ctx: ToolContext) => {
    ctx.run(["bun", "x", "--bun", "--no-install", "tsc", "--noEmit", "-p", "tsconfig.tools.json"]);
  },
);
