# `packages/domain`

Pure TypeScript domain models, `Effect` `Schema` definitions, branded IDs, value objects, and client-side invariants shared across every frontend runtime.

## What Belongs Here

- Branded domain IDs (`DocumentId`, `ProjectId`, `UserId`) and value objects (`DocumentTitle`) in `src/ids.schema.ts`.
- `Effect` `Schema` decoders/encoders for runtime validation at external boundaries (HTTP responses, Tauri events, MV3 extension messages, storage reads): the `Document` aggregate plus `decodeDocument` / `encodeDocument` in `src/document.schema.ts`.
- Pure domain calculations, predicates, and sorting rules in `src/document.ts` (`isOwnedBy`, `newestFirst`, `nextRevision`).
- Tagged domain error types via `Data.TaggedError` in `src/errors.ts` (`DocumentNotFound`, `DocumentConflict`, `InvalidDocumentTitle`).

## What Does NOT Belong Here

- Side effects, `fetch`, `localStorage`, `window`/`document`, `@tauri-apps/*`, or `@wxt-dev/*`.
- Effect `Context.Tag` service interfaces (belong in `packages/contracts`).
- Use-case orchestration (belongs in `packages/application`).
- Svelte components or CSS/UnoCSS classes.

## Dependencies & Build

- **Zero internal workspace dependencies** (root of the TypeScript package DAG); its only runtime dependency is `effect`, and `packages/contracts` depends on it for the branded IDs and the `Document` aggregate.
- Strict TypeScript (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), `@/*` internal aliases, bundled cleanly with `bunup`.
- Tested with fast pure unit tests via `bun test`. Property-based tests are not written yet (`fast-check` is not installed).
