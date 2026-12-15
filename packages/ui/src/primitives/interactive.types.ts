/** The event fields {@link owns} reads to decide whether the nearest interactive ancestor wins. */
export type InteractiveEvent = {
  readonly target: unknown;
  readonly currentTarget: unknown;
};
