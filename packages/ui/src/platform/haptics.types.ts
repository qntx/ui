/** Binds the settings gate; `read` is consulted at fire time, so flips apply immediately. */
export type BindHapticsEnabled = (read: () => boolean) => void;

export type Haptics = {
  /**
   * A discrete value changed while it is being adjusted — segmented control, picker/keypad step,
   * reorder slot change, scrub edges.
   */
  selection: () => void;
  /** A boolean control flipped; `on` is the state the press moves to. */
  toggle: (on: boolean) => void;
  /** A drag crossed a commit threshold — drawer release, pull-to-refresh, viewer dismiss. */
  threshold: () => void;
  /** A long-press gesture committed to its action. */
  longPress: () => void;
  success: () => void;
  error: () => void;
};
