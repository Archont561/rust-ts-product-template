import type {
  Document,
  DocumentConflict,
  DocumentId,
  DocumentNotFound,
  ProjectId,
} from "@product/domain";
import { Context, type Effect } from "effect";
import type { CapabilityUnavailable } from "./errors";

/**
 * Document persistence capability.
 *
 * Every method returns an `Effect` whose error channel names exactly what can go wrong, so an
 * adapter for memory, HTTP, Tauri, WASM, or the MV3 extension cannot widen the failure surface
 * without a type error here. `DocumentNotFound` and `DocumentConflict` are answers about the
 * data; `CapabilityUnavailable` means the operation never ran and may be retried.
 *
 * Concrete `Layer` implementations live in `packages/infrastructure/*`, never here.
 */
export class DocumentRepository extends Context.Service<
  DocumentRepository,
  {
    /** Resolve one document by id. */
    readonly get: (
      id: DocumentId,
    ) => Effect.Effect<Document, CapabilityUnavailable | DocumentNotFound>;

    /** Every document in a project, in no guaranteed order. */
    readonly list: (
      projectId: ProjectId,
    ) => Effect.Effect<readonly Document[], CapabilityUnavailable>;

    /**
     * Persist a document, advancing its revision. Fails with `DocumentConflict` when the
     * stored revision has moved past the one this write was based on.
     */
    readonly save: (
      document: Document,
    ) => Effect.Effect<Document, CapabilityUnavailable | DocumentConflict>;
  }
>()("@product/contracts/capabilities/DocumentRepository") {}
