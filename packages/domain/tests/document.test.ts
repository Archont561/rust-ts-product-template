import { describe, expect, test } from "bun:test";
import { Effect } from "effect";
import {
  DocumentConflict,
  DocumentNotFound,
  decodeDocument,
  encodeDocument,
  isOwnedBy,
  newestFirst,
  nextRevision,
} from "@/src/index";

const payload = {
  id: "doc_01",
  projectId: "prj_01",
  ownerId: "usr_01",
  title: "Design notes",
  revision: 3,
  updatedAt: "2026-11-16T09:00:00.000Z",
};

describe("@product/domain document schema", () => {
  test("decodes a valid boundary payload into a typed document", () => {
    const document = Effect.runSync(decodeDocument(payload));
    expect(String(document.id)).toBe("doc_01");
    expect(String(document.projectId)).toBe("prj_01");
    expect(String(document.title)).toBe("Design notes");
    expect(document.revision).toBe(3);
  });

  test("round-trips through the encoder without changing the wire shape", () => {
    const document = Effect.runSync(decodeDocument(payload));
    expect(Effect.runSync(encodeDocument(document))).toEqual(payload);
  });

  test("rejects payloads that violate a declared invariant", () => {
    // Empty title: `DocumentTitle` is a non-empty string.
    expect(() => Effect.runSync(decodeDocument({ ...payload, title: "" }))).toThrow();
    // Fractional revision: `revision` is `Schema.Int`.
    expect(() => Effect.runSync(decodeDocument({ ...payload, revision: 3.5 }))).toThrow();
    // Missing field entirely.
    expect(() => Effect.runSync(decodeDocument({ ...payload, updatedAt: undefined }))).toThrow();
    // Wrong type on a branded id.
    expect(() => Effect.runSync(decodeDocument({ ...payload, id: 42 }))).toThrow();
  });

  test("carries tagged domain errors with a stable _tag and their payload", () => {
    const document = Effect.runSync(decodeDocument(payload));
    const notFound = new DocumentNotFound({ documentId: document.id });
    expect(notFound._tag).toBe("DocumentNotFound");
    expect(String(notFound.documentId)).toBe("doc_01");
    expect(notFound).toBeInstanceOf(Error);

    const conflict = new DocumentConflict({
      documentId: document.id,
      projectId: document.projectId,
      expectedRevision: 3,
      actualRevision: 4,
    });
    expect(conflict._tag).toBe("DocumentConflict");
    expect(conflict.actualRevision).toBe(4);
  });
});

describe("@product/domain pure calculations", () => {
  const document = Effect.runSync(decodeDocument(payload));
  const older = Effect.runSync(
    decodeDocument({ ...payload, id: "doc_02", updatedAt: "2026-11-15T09:00:00.000Z" }),
  );

  test("isOwnedBy compares branded owner ids", () => {
    expect(isOwnedBy(document, document.ownerId)).toBe(true);
    const other = Effect.runSync(decodeDocument({ ...payload, id: "doc_03", ownerId: "usr_02" }));
    expect(isOwnedBy(document, other.ownerId)).toBe(false);
  });

  test("newestFirst orders by write time and leaves the input untouched", () => {
    const input = [older, document];
    const sorted = newestFirst(input);
    expect(sorted.map((entry) => String(entry.id))).toEqual(["doc_01", "doc_02"]);
    expect(input.map((entry) => String(entry.id))).toEqual(["doc_02", "doc_01"]);
  });

  test("nextRevision advances the optimistic-concurrency counter", () => {
    expect(nextRevision(document)).toBe(4);
  });
});
