import { type ToolContext, tool } from "@archont561/tasknest";

export const build = tool(
  {
    name: "build",
    description: "Build or zip the WXT MV3 browser extension for Chrome, Firefox, or Safari.",
    marks: ["build", "release"],
    requires: ["bun"],
    // WXT resolves @product/* through the "import" export condition, which points
    // at dist/. The workspace packages must be compiled before the bundle starts.
    depends: [
      "pkg.contracts.build",
      "pkg.domain.build",
      "pkg.features.build",
      "pkg.ui.build",
      "pkg.application.build",
      "pkg.build-utils.build",
      "pkg.infra.http.build",
      "pkg.infra.extension.build",
      "pkg.infra.memory.build",
    ],
    options: [
      {
        name: "browser",
        type: "string",
        choices: ["chrome", "firefox", "safari"],
        default: "chrome",
        description: "Target browser.",
      },
      {
        name: "zip",
        type: "boolean",
        default: false,
        description: "Produce a store-ready zip archive (chrome or firefox).",
      },
    ],
  },
  (ctx: ToolContext, args) => {
    const browser = String(args.browser ?? "chrome");
    const shouldZip = args.zip === true;
    const prefix = shouldZip && browser !== "safari" ? "zip" : "build";
    const script = browser === "chrome" ? prefix : `${prefix}:${browser}`;
    ctx.run(["bun", "run", script]);
  },
);
