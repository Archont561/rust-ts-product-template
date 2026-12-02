import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { type ToolContext, tool } from "@archont561/tasknest";

/**
 * Enforce that the stack the READMEs advertise is the stack the workspace installs.
 *
 * `alint` cannot express this: it needs to read prose in one file and cross-reference the
 * dependency graph in nineteen others. The gap it closes is real — six libraries were
 * documented across the READMEs (`effect`, `bits-ui`, `@zag-js/core`, `playwright`,
 * `vaul-svelte`, `fast-check`) while being declared nowhere, so every reader and every
 * coding agent was handed an architecture the code did not implement.
 *
 * Detection is deliberately a curated vocabulary rather than a scan for npm-shaped tokens.
 * Backtick extraction across the READMEs yields 152 distinct tokens, the large majority of
 * them config filenames (`biome.json`), alint rule names (`boundary-domain-is-leaf`), Rust
 * crates (`serde`), and prose (`default`, `false`). A vocabulary is reviewable, has no false
 * positives, and gains an entry whenever a library is adopted.
 *
 * Surface patterns are case-sensitive on purpose: `\bEffect\b` matches the library in
 * "an Effect capability tag" while skipping the English phrase "every side effect".
 */

interface VocabularyEntry {
  /** Case-sensitive pattern matching the library's name in prose. */
  readonly pattern: RegExp;
  /** npm specifier that must be resolvable for the mention to be truthful. */
  readonly specifier: string;
}

/** Libraries whose prose names imply an installable npm package. */
const VOCABULARY: readonly VocabularyEntry[] = [
  { pattern: /\bEffect\b/g, specifier: "effect" },
  { pattern: /\bBits\s+UI\b/g, specifier: "bits-ui" },
  { pattern: /\bZag(?:\.js)?\b/g, specifier: "@zag-js/core" },
  { pattern: /\bPlaywright\b/g, specifier: "playwright" },
  { pattern: /\bStorybook\b/g, specifier: "storybook" },
  { pattern: /\bUnoCSS\b/g, specifier: "unocss" },
  { pattern: /\bVitest\b/g, specifier: "vitest" },
  { pattern: /\bvaul-svelte\b/g, specifier: "vaul-svelte" },
  { pattern: /\bfast-check\b/g, specifier: "fast-check" },
  { pattern: /\bFumadocs\b/g, specifier: "fumadocs-core" },
  { pattern: /\bSvelte\b/g, specifier: "svelte" },
  { pattern: /\bVite\b/g, specifier: "vite" },
  { pattern: /\bWXT\b/g, specifier: "wxt" },
  { pattern: /\bWrangler\b/g, specifier: "wrangler" },
  { pattern: /\bBiome\b/g, specifier: "@biomejs/biome" },
  { pattern: /\bTasknest\b/g, specifier: "@archont561/tasknest" },
];

/**
 * Documented-but-unbuilt intent. Each entry is a debt that CI now tracks instead of hides.
 *
 * The list is a ratchet, not an exemption: an entry whose specifier becomes resolvable, or
 * which no README mentions any more, is reported as stale and must be deleted. Install the
 * library or strike the prose — the list can only shrink.
 */
interface Allowance {
  readonly specifier: string;
  readonly reason: string;
}

const ALLOWANCES: readonly Allowance[] = [
  {
    specifier: "effect",
    reason:
      "the documented architecture of packages/{contracts,domain,application,infrastructure/*} " +
      "(Effect.gen, Context.Tag capability tags, Layer implementations) is not implemented yet",
  },
  {
    specifier: "bits-ui",
    reason:
      "packages/frontend/ui/README.md advertises Bits UI headless primitives; the package ships one component",
  },
  {
    specifier: "@zag-js/core",
    reason:
      "packages/frontend/ui/README.md advertises Zag.js state machines; the package ships one component",
  },
  {
    specifier: "playwright",
    reason:
      "packages/testing/README.md still advertises Playwright fixtures and a browser test lane; " +
      "the frontend READMEs now state plainly that browser-level specs are not implemented",
  },
  {
    specifier: "vaul-svelte",
    reason: "apps/mobile/README.md names vaul-svelte for the drawer primitive; not adopted",
  },
  {
    specifier: "fast-check",
    reason: "packages/testing/README.md names fast-check for property-based tests; not adopted",
  },
];

/** Directories never worth walking for READMEs. */
const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "target",
  ".next",
  ".output",
  ".wxt",
  "storybook-static",
  "coverage",
  ".pixi",
  ".tasknest",
]);

interface Mention {
  readonly file: string;
  readonly line: number;
}

function walkReadmes(dir: string, root: string, out: string[]): void {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    let isDir = false;
    try {
      isDir = statSync(full).isDirectory();
    } catch {
      continue;
    }
    if (isDir) {
      walkReadmes(full, root, out);
    } else if (entry === "README.md") {
      out.push(relative(root, full));
    }
  }
}

/** Every specifier declared in any workspace manifest. */
function declaredSpecifiers(root: string): Set<string> {
  const found = new Set<string>();
  const seenDirs = new Set<string>();
  const visit = (dir: string): void => {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      if (SKIP_DIRS.has(entry)) continue;
      const full = join(dir, entry);
      let isDir = false;
      try {
        isDir = statSync(full).isDirectory();
      } catch {
        continue;
      }
      if (isDir) {
        visit(full);
        continue;
      }
      if (entry !== "package.json") continue;
      if (seenDirs.has(dir)) continue;
      seenDirs.add(dir);
      let manifest: unknown;
      try {
        manifest = JSON.parse(readFileSync(full, "utf8"));
      } catch {
        continue;
      }
      if (typeof manifest !== "object" || manifest === null) continue;
      for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
        const deps = (manifest as Record<string, unknown>)[field];
        if (typeof deps !== "object" || deps === null) continue;
        for (const name of Object.keys(deps as Record<string, unknown>)) found.add(name);
      }
    }
  };
  visit(root);
  return found;
}

/**
 * Every package name pinned in bun.lock, whatever the version.
 *
 * bun.lock is JSONC — trailing commas, so `JSON.parse` rejects it. Each entry in the
 * `packages` map repeats its own key with a version as the first array element
 * (`"tar": ["tar@8.0.5", …]`), which is a precise enough anchor to read without a
 * JSONC parser.
 */
function lockedSpecifiers(root: string): Set<string> {
  const found = new Set<string>();
  let text: string;
  try {
    text = readFileSync(join(root, "bun.lock"), "utf8");
  } catch {
    return found;
  }
  const entry = /"([^"\n]+)": \["\1@/g;
  for (const match of text.matchAll(entry)) {
    const name = match[1];
    if (name !== undefined) found.add(name);
  }
  return found;
}

export const lintDocs = tool(
  {
    name: "lint-docs",
    description:
      "Verify every library the READMEs name is resolvable in the workspace dependency graph.",
    marks: ["lint", "docs", "fast", "offline"],
    requires: [],
  },
  (ctx: ToolContext) => {
    const root = ctx.repoRoot;
    const readmes: string[] = [];
    walkReadmes(root, root, readmes);
    readmes.sort();

    const declared = declaredSpecifiers(root);
    const locked = lockedSpecifiers(root);
    const resolvable = (specifier: string): boolean =>
      declared.has(specifier) || locked.has(specifier);

    const mentions = new Map<string, Mention[]>();
    for (const file of readmes) {
      const lines = readFileSync(join(root, file), "utf8").split("\n");
      lines.forEach((text, index) => {
        for (const entry of VOCABULARY) {
          entry.pattern.lastIndex = 0;
          if (entry.pattern.test(text)) {
            const list = mentions.get(entry.specifier) ?? [];
            list.push({ file, line: index + 1 });
            mentions.set(entry.specifier, list);
          }
        }
      });
    }

    const drift: string[] = [];
    const allowed = new Set<string>();

    for (const allowance of ALLOWANCES) {
      allowed.add(allowance.specifier);
      const hits = mentions.get(allowance.specifier) ?? [];
      if (resolvable(allowance.specifier)) {
        drift.push(
          `stale allowance: ${allowance.specifier} is now resolvable — delete its entry from ALLOWANCES`,
        );
      } else if (hits.length === 0) {
        drift.push(
          `stale allowance: no README mentions ${allowance.specifier} any more — delete its entry from ALLOWANCES`,
        );
      }
    }

    const untracked: string[] = [];
    for (const [specifier, hits] of [...mentions.entries()].sort((a, b) =>
      a[0].localeCompare(b[0]),
    )) {
      if (resolvable(specifier) || allowed.has(specifier)) continue;
      const first = hits[0];
      untracked.push(
        `${specifier} is named in ${hits.length} place(s), first at ${first?.file}:${first?.line}, ` +
          `but is declared in no workspace manifest and pinned in no bun.lock`,
      );
    }

    process.stdout.write(
      `Scanned ${readmes.length} README(s) against a ${VOCABULARY.length}-entry vocabulary; ` +
        `${declared.size} declared and ${locked.size} locked specifier(s).\n`,
    );

    const debt = ALLOWANCES.filter((a) => mentions.has(a.specifier));
    if (debt.length > 0) {
      process.stdout.write(
        `\nTracked documentation debt (${debt.length}), allowed but not resolved:\n`,
      );
      for (const entry of debt) {
        const hits = mentions.get(entry.specifier) ?? [];
        process.stdout.write(
          `  ! ${entry.specifier} — ${hits.length} mention(s): ${entry.reason}\n`,
        );
      }
    }

    if (drift.length > 0 || untracked.length > 0) {
      process.stdout.write("\nDocumentation drift:\n");
      for (const line of [...untracked, ...drift]) process.stdout.write(`  x ${line}\n`);
      process.stdout.write(
        `\n${untracked.length + drift.length} problem(s). Either declare the library, ` +
          "strike the prose, or record the gap in ALLOWANCES with a reason.\n",
      );
      throw new Error("READMEs advertise libraries the workspace does not install.");
    }

    process.stdout.write("\nNo untracked documentation drift.\n");
  },
);
