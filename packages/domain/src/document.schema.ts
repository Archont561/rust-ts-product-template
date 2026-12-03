import { Schema } from "effect";
import { DocumentId, ProjectId, UserId } from "./ids.schema";

/**
 * Document title value object: non-empty on the wire, and branded so it cannot be confused
 * with any other string in a call signature.
 */
export const DocumentTitle = Schema.NonEmptyString.pipe(Schema.brand("DocumentTitle"));

/** Decoded representation of the {@link DocumentTitle} schema. */
export type DocumentTitle = typeof DocumentTitle.Type;

/**
 * The canonical document aggregate, validated at every external boundary.
 *
 * `Schema.Class` gives one declaration three uses: the runtime decoder, the encoded wire
 * shape, and the TypeScript type.
 */
export class Document extends Schema.Class<Document>("@product/domain/Document")({
  id: DocumentId,
  projectId: ProjectId,
  ownerId: UserId,
  title: DocumentTitle,
  /** Monotonic write counter; the basis for optimistic-concurrency conflict detection. */
  revision: Schema.Int,
  /** ISO-8601 timestamp of the last accepted write. */
  updatedAt: Schema.String,
}) {}

/** Decoded representation of the {@link Document} schema. */
export type DocumentType = typeof Document.Type;

/**
 * Decode an untrusted payload — HTTP response, Tauri event, MV3 extension message, or
 * storage read — into a {@link Document}. Returns an `Effect` so the parse failure stays in
 * the error channel instead of throwing across a boundary.
 */
export const decodeDocument = Schema.decodeUnknownEffect(Document);

/** Encode a {@link Document} back into its plain wire representation. */
export const encodeDocument = Schema.encodeEffect(Document);
