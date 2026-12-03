import { Context, type Effect } from "effect";

/**
 * Injectable clock capability.
 *
 * Effect 4 defines a service by extending `Context.Service` with the service class as the
 * first type parameter and its shape as the second; the string key is the service's runtime
 * identity in a `Context`, so it carries the package and file path.
 *
 * Deliberately no `static layer` here: contracts declare capabilities, and concrete `Layer`
 * implementations belong in `packages/infrastructure/*`. Tests supply their own deterministic
 * layer, which is what makes time-dependent code testable without a real clock.
 */
export class Clock extends Context.Service<
  Clock,
  {
    /** Current wall-clock time in milliseconds since the Unix epoch. */
    readonly now: () => Effect.Effect<number>;
  }
>()("@product/contracts/capabilities/Clock") {}
