/**
 * Spring parameters for the sign-in motion. Native runs them through `withSpring`; the web plays
 * the same curves as CSS `linear()` easings, sampled once from a unit-step simulation of the same
 * damped spring (40 stops, settled when within 0.001 of the target).
 */
export const SPRING_MOTION = {
  /** The sign-in card settling with a slight overshoot. */
  card: {
    damping: 20,
    stiffness: 190,
    mass: 1,
    cssDurationMs: 720,
    cssEasing:
      "linear(0, 0.032, 0.104, 0.201, 0.31, 0.421, 0.523, 0.622, 0.711, 0.788, 0.852, 0.905, 0.946, 0.978, 1.001, 1.017, 1.027, 1.033, 1.035, 1.035, 1.033, 1.03, 1.026, 1.022, 1.019, 1.015, 1.012, 1.009, 1.006, 1.004, 1.003, 1.001, 1, 1, 0.999, 0.999, 0.999, 0.999, 0.999, 0.999, 1)",
  },
  /**
   * Option rows rising like an accordion: critically damped (zeta ~ 1), so no overshoot and a
   * ~700ms settle.
   */
  accordion: {
    damping: 26,
    stiffness: 170,
    mass: 1,
    cssDurationMs: 725,
    cssEasing:
      "linear(0, 0.028, 0.088, 0.165, 0.251, 0.342, 0.425, 0.501, 0.571, 0.634, 0.689, 0.737, 0.779, 0.814, 0.845, 0.872, 0.893, 0.911, 0.927, 0.939, 0.95, 0.959, 0.966, 0.972, 0.977, 0.981, 0.985, 0.988, 0.99, 0.992, 0.993, 0.994, 0.996, 0.996, 0.997, 0.998, 0.998, 0.998, 0.999, 0.999, 1)",
  },
} as const;

/** How long a revealed block takes to leave: its travel eases in, its fade eases out. */
export const REVEAL_EXIT_MS = 240;
export const EXIT_TRAVEL_EASING = "cubic-bezier(0.4, 0, 1, 1)";
