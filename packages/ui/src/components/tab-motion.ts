/**
 * A tab switch, measured frame by frame at 120fps: the content slides one screen width, the
 * indicator glides to the new tab and the labels trade places, all in ~220ms on a quadratic
 * ease-out. Sharing one timing keeps the three moving together.
 */
export const TAB_SWITCH = {
  duration: 220,
  easing: (t: number): number => {
    "worklet";
    return 1 - (1 - t) * (1 - t);
  },
};
