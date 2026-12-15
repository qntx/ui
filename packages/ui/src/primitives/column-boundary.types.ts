/**
 * The collision boundary supplied to web popovers. `T` is the DOM `Element` on web and `unknown` on
 * native, where the DOM lib is unavailable and action sheets never read the context.
 */
export type ColumnBoundaryValue<T = unknown> = T | undefined;
