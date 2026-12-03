import { describe, expect, test } from "bun:test";
import { DocumentNotFound, decodeDocument } from "@product/domain";
import { Context, Effect, Layer } from "effect";
import { CapabilityUnavailable, Clock, DocumentRepository } from "@/src/capabilities/index";

const stored = Effect.runSync(
  decodeDocument({
    id: "doc_01",
    projectId: "prj_01",
    ownerId: "usr_01",
    title: "Design notes",
    revision: 3,
    updatedAt: "2026-11-16T09:00:00.000Z",
  }),
);

const missing = Effect.runSync(decodeDocument({ ...stored, id: "doc_missing" }));

/** Deterministic clock: the whole point of injecting time instead of reading it. */
const ClockLayer = Layer.succeed(Clock, {
  now: () => Effect.succeed(1_763_283_600_000),
});

/** In-memory repository: answers from one stored document, fails for anything else. */
const RepoLayer = Layer.succeed(DocumentRepository, {
  get: (id) =>
    id === stored.id
      ? Effect.succeed(stored)
      : Effect.fail(new DocumentNotFound({ documentId: id })),
  list: () => Effect.succeed([stored]),
  save: (document) => Effect.succeed(document),
});

const both = Layer.merge(ClockLayer, RepoLayer);

describe("@product/contracts capability tags", () => {
  test("compose from layers and carry typed values through Effect.gen", () => {
    const program = Effect.gen(function* () {
      const clock = yield* Clock;
      const repository = yield* DocumentRepository;
      const document = yield* repository.get(stored.id);
      const now = yield* clock.now();
      return { title: document.title, revision: document.revision, now };
    });

    const result = Effect.runSync(Effect.provide(program, both));
    expect({ ...result, title: String(result.title) }).toEqual({
      title: "Design notes",
      revision: 3,
      now: 1_763_283_600_000,
    });
  });

  test("surface a domain answer in the error channel, not a throw", () => {
    const program = Effect.gen(function* () {
      const repository = yield* DocumentRepository;
      return yield* repository.get(missing.id);
    });

    const failure = Effect.runSync(Effect.flip(Effect.provide(program, both)));
    expect(failure._tag).toBe("DocumentNotFound");
    const notFound = failure._tag === "DocumentNotFound" ? failure : undefined;
    expect(String(notFound?.documentId)).toBe("doc_missing");
  });

  test("are enforced by the context: an unprovided capability is a defect, not a default", () => {
    const program = Effect.gen(function* () {
      return yield* DocumentRepository;
    });

    // Only the clock is provided, so the repository key is genuinely absent. The types already
    // forbid running a program with unmet requirements; the cast is deliberate, to prove the
    // runtime guard behind them. Note this surfaces as a defect (it throws) rather than as a
    // value in the error channel: a missing capability is a wiring bug, not an answer.
    const incomplete = Effect.provide(program, ClockLayer) as unknown as Effect.Effect<
      never,
      unknown
    >;
    expect(() => Effect.runSync(incomplete)).toThrow(/Service not found/);
    expect(Context.isServiceNotFoundError).toBeTypeOf("function");
  });

  test("distinguish 'never ran' from 'the data said no'", () => {
    const unavailable = new CapabilityUnavailable({
      capability: "DocumentRepository",
      reason: "no adapter registered for this platform",
    });
    expect(unavailable._tag).toBe("CapabilityUnavailable");
    expect(unavailable.reason).toContain("no adapter");
    expect(unavailable).toBeInstanceOf(Error);
  });
});
