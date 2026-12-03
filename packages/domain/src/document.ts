import type { Document } from "./document.schema";
import type { UserId } from "./ids.schema";

/**
 * Pure domain calculations over {@link Document}.
 *
 * Nothing here touches a clock, a transport, or the platform: every function is referentially
 * transparent, which is what keeps them fast to unit-test and safe to call from a WASM build.
 */

/** True when `userId` owns the document, the single client-side authorization predicate. */
export const isOwnedBy = (document: Document, userId: UserId): boolean =>
  document.ownerId === userId;

/**
 * Documents ordered by most recent write first.
 *
 * ISO-8601 timestamps sort lexicographically in chronological order, and the input is copied
 * so the caller's array is never mutated.
 */
export const newestFirst = (documents: readonly Document[]): readonly Document[] =>
  documents.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

/** Revision a successful write against this document must produce. */
export const nextRevision = (document: Document): number => document.revision + 1;
