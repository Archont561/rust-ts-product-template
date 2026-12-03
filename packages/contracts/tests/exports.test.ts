import { describe, expect, test } from "bun:test";
import { Clock, DocumentRepository } from "@product/contracts/capabilities";

/**
 * The capabilities live behind a subpath export rather than the main entry, so consumers that
 * only need the transport types never pull the Effect runtime into their bundle. This test
 * imports through the published specifier to prove the `exports` map resolves.
 */
describe("@product/contracts/capabilities subpath export", () => {
  test("resolves the capability service keys", () => {
    expect(Clock).toBeDefined();
    expect(DocumentRepository).toBeDefined();
  });
});
