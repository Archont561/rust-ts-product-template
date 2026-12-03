import { Data } from "effect";
import type { DocumentId, ProjectId } from "./ids.schema";

/**
 * Raised when a document cannot be resolved by id.
 *
 * `Data.TaggedError` gives the error a stable `_tag` for exhaustive matching in an Effect
 * error channel and makes it yieldable inside `Effect.gen`.
 */
export class DocumentNotFound extends Data.TaggedError("DocumentNotFound")<{
  readonly documentId: DocumentId;
}> {}

/** Raised when a write would discard a revision another writer has already advanced. */
export class DocumentConflict extends Data.TaggedError("DocumentConflict")<{
  readonly documentId: DocumentId;
  readonly projectId: ProjectId;
  readonly expectedRevision: number;
  readonly actualRevision: number;
}> {}

/** Raised when a title violates a client-side invariant before any transport is involved. */
export class InvalidDocumentTitle extends Data.TaggedError("InvalidDocumentTitle")<{
  readonly title: string;
}> {}
