import { Schema } from "effect";

/**
 * Branded document identifier.
 *
 * Branding keeps `DocumentId`, `ProjectId` and `UserId` mutually incompatible at compile
 * time while all three stay plain strings on the wire, so a document id can never be handed
 * to something that expects a user id.
 */
export const DocumentId = Schema.String.pipe(Schema.brand("DocumentId"));

/** Decoded representation of the {@link DocumentId} schema. */
export type DocumentId = typeof DocumentId.Type;

/** Branded project identifier. */
export const ProjectId = Schema.String.pipe(Schema.brand("ProjectId"));

/** Decoded representation of the {@link ProjectId} schema. */
export type ProjectId = typeof ProjectId.Type;

/** Branded user identifier. */
export const UserId = Schema.String.pipe(Schema.brand("UserId"));

/** Decoded representation of the {@link UserId} schema. */
export type UserId = typeof UserId.Type;
