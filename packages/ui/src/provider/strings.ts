/**
 * Every user-facing text of `@qntx/ui`: accessibility labels and fallbacks that a component renders
 * when its props give none. Products must supply complete translations through `UiProvider`.
 */
export type UiStrings = {
  readonly audioPosition: string;
  readonly back: string;
  readonly cancel: string;
  readonly close: string;
  readonly copyDetails: string;
  readonly hidePanel: string;
  readonly imageOptions: string;
  readonly loading: string;
  readonly moveDown: string;
  readonly moveUp: string;
  readonly next: string;
  /** Relative time under a minute. */
  readonly now: string;
  readonly pause: string;
  readonly play: string;
  readonly previous: string;
  readonly reorderHint: string;
  readonly retry: string;
  readonly showPanel: string;
  readonly somethingWentWrong: string;
  readonly unmute: string;
  /** An avatar image's alt text. */
  readonly avatarAlt: (name: string) => string;
  /** Formatted list plus overflow count, e.g. `"Alice, Bob and 3 others"`. */
  readonly andOthers: (names: string, others: number) => string;
  /** The image viewer's position, 1-based. */
  readonly imagePosition: (position: number, count: number) => string;
  /** The reorder list's announcement after a move, 1-based. */
  readonly movedTo: (position: number, count: number) => string;
};
