# `packages/contracts`

The architectural spine of the TypeScript workspace: **composable Effect capability contracts** — `Context.Service` keys whose methods return `Effect`s with typed error channels — alongside **generated transport bindings** from Rust (`OpenAPI`, `tauri-specta`, `wasm-bindgen`), which are not generated yet.

## What Belongs Here

- Fine-grained Effect capability services in `src/capabilities/`. Implemented today:
  - `Clock` — injectable time, so time-dependent code is testable without a real clock
  - `DocumentRepository` — `get` / `list` / `save` over the domain `Document` aggregate
  - `CapabilityUnavailable` — the shared "the operation never ran, retry is safe" error

  Planned, not written yet: `FileSystem`, `Authentication`, `Notifications`, `Synchronization`,
  `Search`, `Secrets` / `Clipboard`.

  Effect 4 defines a service by extending `Context.Service<Self, Shape>()("key")`; `Context.Tag`
  no longer exists. No service attaches a `static layer` here on purpose — implementations belong
  in `packages/infrastructure/*`, so a capability cannot silently ship a default.

  Capabilities are exported from the **`@product/contracts/capabilities` subpath**, not from the
  main entry. Their `Context.Service()` calls run at module load in class-heritage position, so a
  bundler cannot tree-shake them: re-exporting them from `src/index.ts` cost the extension bundle
  15 kB of Effect runtime that none of its entrypoints use (29 kB before `sideEffects: false`).
  Transport types stay in the main entry, which imports no Effect at runtime.
- Explicit operational semantics documented on every capability method: atomicity, conflict behavior, local-vs-remote durability, typed `Effect` error channels, cancellation, and retry safety.
- Generated transport types and clients (`src/generated/`) — **not generated yet**; the
  directory does not exist. Planned sources:
  - OpenAPI client/types from `@hey-api/openapi-ts`
  - Tauri v2 IPC bindings from `tauri-specta`
  - WASM module bindings from `rust/adapters/wasm`

  The only codegen task that exists today is `tools run web openapi`, which emits the OpenAPI
  JSON spec from the Axum server; it writes none of these bindings.

## What Does NOT Belong Here

- Concrete `Layer` implementations (belong in `packages/infrastructure/*`).
- Application workflows or Svelte components.
- Platform-only assumptions baked into universal capabilities (e.g., desktop window management or mobile camera should be separate optional capability tags, not mandatory everywhere).

## Build & Import Rules

- Imports use `@/*` (package root), `@<org>/domain`, or `./`—no parent (`../`) traversal.
- Bundled with `bunup` from two entries (`src/index.ts`, `src/capabilities/index.ts`) with `packages: "external"` and `dts: { inferTypes: true }`. `publint` and `attw` are documented but not wired into a task yet.
- `src/generated/` would be excluded from `.codecov.yml` (the `**/generated/**` pattern is already there); no drift-check task exists yet.
