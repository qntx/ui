/**
 * Every user-facing default text of `@qntx/ui`: accessibility labels and fallbacks that a component
 * renders when its props give none. Products pass translations through `UiProvider`.
 */
export type UiStrings = {
  readonly amountHidden: string;
  readonly audioPosition: string;
  readonly back: string;
  readonly cancel: string;
  readonly close: string;
  readonly copyDetails: string;
  readonly decimalPoint: string;
  readonly delete: string;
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
  /** "Alice, Bob and 3 others": `names` is already a formatted list. */
  readonly andOthers: (names: string, others: number) => string;
  /** The image viewer's position, 1-based. */
  readonly imagePosition: (position: number, count: number) => string;
  /** The reorder list's announcement after a move, 1-based. */
  readonly movedTo: (position: number, count: number) => string;
};

export const defaultStrings: UiStrings = {
  amountHidden: "Amount hidden",
  audioPosition: "Audio position",
  back: "Back",
  cancel: "Cancel",
  close: "Close",
  copyDetails: "Copy details",
  decimalPoint: "Decimal point",
  delete: "Delete",
  hidePanel: "Hide panel",
  imageOptions: "Image options",
  loading: "Loading",
  moveDown: "Move down",
  moveUp: "Move up",
  next: "Next",
  now: "now",
  pause: "Pause",
  play: "Play",
  previous: "Previous",
  reorderHint: "Press the up or down arrow to move",
  retry: "Retry",
  showPanel: "Show panel",
  somethingWentWrong: "Something went wrong",
  unmute: "Unmute",
  avatarAlt: (name) => `${name}'s avatar`,
  andOthers: (names, others) => `${names} and ${others} ${others === 1 ? "other" : "others"}`,
  imagePosition: (position, count) => `Image ${position} of ${count}`,
  movedTo: (position, count) => `Moved to position ${position} of ${count}`,
};
