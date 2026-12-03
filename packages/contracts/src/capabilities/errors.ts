import { Data } from "effect";

/**
 * Raised when a capability cannot serve a request at all — the adapter is absent on this
 * platform, the transport is down, or the runtime refused to schedule the work.
 *
 * Distinct from a domain failure: a `CapabilityUnavailable` says the operation never ran, so
 * callers may retry it, whereas a domain error such as `DocumentNotFound` is an answer.
 */
export class CapabilityUnavailable extends Data.TaggedError("CapabilityUnavailable")<{
  readonly capability: string;
  readonly reason: string;
}> {}
