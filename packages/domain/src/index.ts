import { version } from "@/package.json" with { type: "json" };

export const VERSION: string = version;

export * from "./document";
export * from "./document.schema";
export * from "./errors";
export * from "./ids.schema";
