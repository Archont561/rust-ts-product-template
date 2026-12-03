import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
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
  /**
   * Set when the library IS installed somewhere in the workspace, but these packages still
   * document it without declaring it. Resolution is repo-wide by necessity — a README is prose
   * and cannot be attributed to a dependency graph — so one declaration anywhere silences every
   * README. Naming the packages keeps that debt visible, and the list is checked in both
   * directions: a package that adopts the library or drops the prose makes its entry stale, and
   * a package that newly documents the library without declaring it is reported as untracked.
   */
  readonly packages?: readonly string[];
}

const ALLOWANCES: readonly Allowance[] = [
  {
    specifier: "effect",
    packages: [
      "@product/app-docs",
      "@product/app-extension",
      "@product/application",
      "@product/features",
      "@product/infrastructure-extension",
      "@product/infrastructure-http",
      "@product/infrastructure-memory",
      "@product/infrastructure-tauri",
      "@product/infrastructure-wasm",
      "@product/testing",
      "@product/ui",
    ],
    reason:
      "declared and implemented only in packages/{contracts,domain} (Context.Service capability " +
      "keys, Effect Schema, Data.TaggedError); these packages still document Effect.gen / Layer " +
      "architectures they have not written",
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

/** Every specifier declared by each workspace manifest, keyed by package name. */
function declaredByPackage(root: string): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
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
      const record = manifest as Record<string, unknown>;
      const name = typeof record.name === "string" ? record.name : dir;
      const declared = found.get(name) ?? new Set<string>();
      for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
        const block = record[field];
        if (typeof block !== "object" || block === null) continue;
        for (const dep of Object.keys(block as Record<string, unknown>)) declared.add(dep);
      }
      found.set(name, declared);
    }
  };
  visit(root);
  return found;
}

/**
 * The workspace package a README belongs to: the nearest enclosing manifest, walking up.
 *
 * The repository root manifest is deliberately not an owner. It is the workspace definition
 * rather than a package, and the READMEs that resolve to it (`packages/frontend/`,
 * `rust/adapters/wasm/`) describe a layer rather than a dependency graph, so they are checked
 * against the workspace as a whole instead.
 */
function owningPackage(file: string, root: string): string | undefined {
  let dir = join(root, dirname(file));
  for (;;) {
    if (dir === root) return undefined;
    let manifest: unknown;
    try {
      manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    } catch {
      manifest = undefined;
    }
    if (typeof manifest === "object" && manifest !== null) {
      const name = (manifest as Record<string, unknown>).name;
      if (typeof name === "string") return name;
    }
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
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

    const declaredPackages = declaredByPackage(root);
    const declared = new Set<string>();
    for (const deps of declaredPackages.values()) {
      for (const name of deps) declared.add(name);
    }
    const locked = lockedSpecifiers(root);
    const resolvable = (specifier: string): boolean =>
      declared.has(specifier) || locked.has(specifier);

    const mentions = new Map<string, Mention[]>();
    /** Mention counts per owning package, for allowances scoped to a package set. */
    const mentionsByPackage = new Map<string, Map<string, number>>();
    for (const file of readmes) {
      const owner = owningPackage(file, root);
      const lines = readFileSync(join(root, file), "utf8").split("\n");
      lines.forEach((text, index) => {
        for (const entry of VOCABULARY) {
          entry.pattern.lastIndex = 0;
          if (entry.pattern.test(text)) {
            const list = mentions.get(entry.specifier) ?? [];
            list.push({ file, line: index + 1 });
            mentions.set(entry.specifier, list);
            if (owner === undefined) continue;
            const perSpecifier = mentionsByPackage.get(owner) ?? new Map<string, number>();
            perSpecifier.set(entry.specifier, (perSpecifier.get(entry.specifier) ?? 0) + 1);
            mentionsByPackage.set(owner, perSpecifier);
          }
        }
      });
    }

    const drift: string[] = [];
    const allowed = new Set<string>();

    for (const allowance of ALLOWANCES) {
      allowed.add(allowance.specifier);
      const hits = mentions.get(allowance.specifier) ?? [];
      /** Packages whose READMEs name the specifier while their manifest does not declare it. */
      const owing = [...declaredPackages.entries()]
        .filter(([name, deps]) => {
          if (deps.has(allowance.specifier)) return false;
          return (mentionsByPackage.get(name)?.get(allowance.specifier) ?? 0) > 0;
        })
        .map(([name]) => name)
        .sort();

      if (allowance.packages === undefined) {
        if (resolvable(allowance.specifier)) {
          drift.push(
            `stale allowance: ${allowance.specifier} is now resolvable — delete its entry from ALLOWANCES`,
          );
        } else if (hits.length === 0) {
          drift.push(
            `stale allowance: no README mentions ${allowance.specifier} any more — delete its entry from ALLOWANCES`,
          );
        }
        continue;
      }

      if (!resolvable(allowance.specifier)) {
        drift.push(
          `stale allowance: ${allowance.specifier} is declared nowhere — drop its \`packages\` list and use the plain entry form`,
        );
      }
      for (const name of allowance.packages) {
        if (declaredPackages.get(name)?.has(allowance.specifier) === true) {
          drift.push(
            `stale allowance: ${name} now declares ${allowance.specifier} — remove it from that ALLOWANCES entry`,
          );
        } else if (!owing.includes(name)) {
          drift.push(
            `stale allowance: no README in ${name} mentions ${allowance.specifier} any more — remove it from that ALLOWANCES entry`,
          );
        }
      }
      for (const name of owing) {
        if (!allowance.packages.includes(name)) {
          drift.push(
            `${name} documents ${allowance.specifier} without declaring it — adopt it there, ` +
              "strike the prose, or add the package to that ALLOWANCES entry",
          );
        }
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
        const outstanding =
          entry.packages === undefined
            ? ""
            : ` — still undeclared in ${entry.packages.length} package(s): ${entry.packages.join(", ")}`;
        process.stdout.write(
          `  ! ${entry.specifier} — ${hits.length} mention(s)${outstanding}: ${entry.reason}\n`,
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
