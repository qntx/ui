export type SliderProps = {
  value: number;
  onValueChange: (value: number) => void;
  /**
   * Fired once when the user releases a drag or completes a tap, keyboard, or accessibility step.
   * `onValueChange` still fires while the value moves.
   */
  onValueCommit?: ((value: number) => void) | undefined;
  min: number;
  max: number;
  step?: number | undefined;
  /** Accessible name; not rendered visually. */
  label: string;
  /**
   * `scrubber` is the fullscreen video progress bar: the same custom slider on every platform,
   * drawn as a hairline that grows into a thick rounded bar while dragged.
   */
  variant?: "default" | "scrubber" | undefined;
  /** Scrubber only: `scrim` paints over video (white), `ink` paints over a light card (audio). */
  tone?: "scrim" | "ink" | undefined;
  /** Scrubber only: a drag started — the stream pauses and pins the chrome. */
  onScrubStart?: (() => void) | undefined;
  /** Scrubber only: the drag released — the stream resumes. */
  onScrubEnd?: (() => void) | undefined;
  disabled?: boolean | undefined;
  testID?: string | undefined;
};
