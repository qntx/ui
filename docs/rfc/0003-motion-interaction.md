# RFC 0003: motion, interaction and visual craft

- Status: draft
- Author: QuantX
- Date: 2026-12-15
- Builds on: RFC 0002 ([`0002-design-system-v2.md`](0002-design-system-v2.md), branch `rfc/design-system-v2`, PR #2, approved); its decisions stand, and §14 lists the amendments this study proposes
- Appendix: [A spikes](0003/spikes.md); figures in `docs/rfc/0003/`

## 1. Summary

RFC 0002 fixed the tokens, the architecture and the look, and gave motion five lines of rules (§C.12). This RFC turns those lines into a system that can be built, reviewed and tested:

- Motion tokens in three tiers like colour: Material 3's nine springs as reference values, six roles that a brand maps onto them, and a choreography per component; the generator emits each spring as a CSS `linear()` easing, as a Reanimated spring and as M3's published Bézier fallback (M1, §6).
- No animation library: CSS transitions on Base UI's state attributes on the web, Reanimated springs on native, the platform's own motion for platform controls (M2, M3).
- A choreography for every component of the RFC 0002 catalogue that moves, with the rules that the craft references agree on: anchored popups grow from their anchor, exits take the next faster role, frequent and keyboard-driven changes do not animate, every animation can be interrupted from where it is (M4, §7).
- One Reduce Motion path expressed as token data, a performance budget of compositor-only properties with four measured exceptions, and frame-strip tests (§8, §9, §11).
- Motion lives in the foundation layer and reaches components only through tokens and `data-*` attributes; the class check rejects a literal duration, easing or scale in a recipe (M5, §10).
- Six visual craft rules that RFC 0002 does not state, each from a measurement (§12).

Evidence comes from the published values of eleven systems (§3) and from spikes on the web and the iOS simulator using the proposed tokens (appendix A).

## 2. Context

RFC 0002 §C.12 names durations (`fast` 120 ms to `deliberate` 450 ms), three Bézier easings, four springs from Material 3's standard scheme, what animates and a Reduce Motion rule. §C.11 adds a press scale of 0.97. What it leaves open:

- how a spring becomes a token on two platforms with different engines, and what the web plays where a spring is not possible;
- which spring each component uses, from which pose, and what happens when the user reverses an animation half way;
- what the web plays while Base UI keeps a popup mounted for its exit, and how origin, stacking and indicators are animated;
- how motion is kept out of component code, how it is tested, and what it may cost per frame.

Phase A has the right seed: `packages/ui/src/primitives/spring-motion.ts` samples two springs into CSS `linear()` by hand (40 stops each), and `packages/ui-tokens/src/core.ts` carries four durations, two easings, two springs in two different parameterisations (`damping`/`stiffness` and `dampingRatio`/`duration`) and a press block. Reduced motion is handled in 14 native modules and 2 web modules (RFC 0002 appendix B).

## 3. Benchmark

Values read from source or official documentation on 2026-12-15; t50 and t90 are the times to 50 % and 90 % of the travel, computed by the spike's emitter from the published curves (appendix A, S1).

| System                             | Parameters as published                                                                                                                                                                                                                   | Popup in                                                                           | Popup out                     | Press                                              | Other                                                                                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apple SwiftUI (iOS 17 and later)   | `withAnimation` default: spring, response 0.55 s, damping fraction 1.0 (t50 147 ms, t90 340 ms); `.spring` duration 0.5, bounce 0; `.smooth`, `.snappy`, `.bouncy` duration 0.5, bounce not published; `.interactiveSpring` duration 0.15 | platform                                                                           | platform                      | platform                                           | Bounce guidance: about 0.15 "brisk", 0.3 "noticeable", avoid above 0.4. Liquid Glass "materializes" by modulating lensing instead of fading               |
| Material 3, standard scheme        | spatial ζ 0.9 with k 1400 / 700 / 300; effects ζ 1 with k 3800 / 1600 / 800; web fallbacks cubic-bezier(0.27, 1.06, 0.18, 1) at 350 / 500 / 750 ms and three effects curves at 150 / 200 / 300 ms                                         | —                                                                                  | —                             | —                                                  | "Use springs when possible, otherwise use curves that mimic the springs"                                                                                  |
| Material 3, expressive scheme      | spatial ζ 0.6 k 800, ζ 0.8 k 380, ζ 0.8 k 200 (overshoot 9.5 %, 1.5 %, 1.5 %); effects as standard                                                                                                                                        | —                                                                                  | —                             | —                                                  | Fallbacks with y > 1 (for example 0.42, 1.67, 0.21, 0.90 at 350 ms)                                                                                       |
| Fluent 2 (`@fluentui/tokens`)      | durations 50, 100, 150, 200, 250, 300, 400, 500 ms; nine curves (decelerateMid cubic-bezier(0, 0, 0, 1), easyEase (0.33, 0, 0.67, 1))                                                                                                     | —                                                                                  | —                             | —                                                  | Durations and curves only, no springs                                                                                                                     |
| Radix Themes 3.3.0                 | cubic-bezier(0.16, 1, 0.3, 1)                                                                                                                                                                                                             | 160 ms, 4 px slide + scale 0.97 (t50 16 ms, t90 53 ms); dialog 200 ms, 5 px + 0.97 | 100 ms; dialog 100 ms to 0.99 | —                                                  | Tooltip 140 ms; all motion inside `prefers-reduced-motion: no-preference`                                                                                 |
| Base UI 1.9.0 (official demos)     | `ease-out`                                                                                                                                                                                                                                | 100 ms, scale 0.98 from `--transform-origin` (t50 28 ms, t90 68 ms)                | 100 ms                        | —                                                  | Toast 500 ms cubic-bezier(0.22, 1, 0.36, 1), stack scale 1 − 0.1 · index; tabs indicator 150 ms; accordion height 150 ms; tooltip delay 600, group 400 ms |
| HeroUI v3 (`@heroui/styles` 3.2.9) | `--ease-out-fluid` cubic-bezier(0.32, 0.72, 0, 1)                                                                                                                                                                                         | 150 ms                                                                             | 100 ms                        | scale 0.97 (0.96 / 0.98 by size), transform 250 ms | Toast 350 ms in, 250 ms out; `motion-reduce:transition-none` on every component                                                                           |
| Sonner 2.0.8                       | `ease`                                                                                                                                                                                                                                    | toast 400 ms (transform, opacity, height)                                          | 200 ms                        | —                                                  | Lifetime 4000 ms, gap 14 px, 3 visible, scale 1 − 0.05 · index, dismiss at 45 px or 0.11 px/ms                                                            |
| Vaul 1.1.2                         | 500 ms cubic-bezier(0.32, 0.72, 0, 1) (t50 80 ms, t90 183 ms)                                                                                                                                                                             | sheet                                                                              | sheet                         | —                                                  | Closes past 25 % of its height or at 0.4 px/ms; background inset 16 px                                                                                    |
| number-flow 0.6.2                  | transform 900 ms on a spring-shaped `linear()`, opacity 450 ms `ease-out`                                                                                                                                                                 | —                                                                                  | —                             | —                                                  | One column per digit, direction from the sign of the change, unchanged digits never move; no spin under reduced motion                                    |
| Reanimated 4 `withSpring`          | defaults k 900, damping 120 (ζ 2.0, overdamped; t90 296 ms) or perceptual duration 550 ms with ζ 1; the CSS transition API takes Bézier, `linear()` and steps, no springs                                                                 | —                                                                                  | —                             | —                                                  | `ReduceMotion.System` per animation, `ReducedMotionConfig` per tree                                                                                       |

Product sites (Geist at vercel.com/geist, linear.app, raycast.com) were read from their public pages because their applications need accounts: 100–200 ms with Tailwind's default curve, `ease` or ease-out-quad on hover and colour. cmdk 1.1.1 ships no motion and documents a 100 ms `ease` on `--cmdk-list-height`.

Craft rules, with the source that states them:

| Rule                                                                                                        | Source                                                                                                          |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| UI animations are usually shorter than 300 ms; entrances ease out                                           | Emil Kowalski, "Great animations"                                                                               |
| Never animate keyboard-initiated actions; consider how often the user sees an animation                     | Kowalski, "Great animations"; Apple HIG Motion ("avoid adding motion to UI interactions that occur frequently") |
| Press scale 0.97; never enter from scale 0, start at 0.9 or above                                           | Kowalski, "7 practical animation tips"; HeroUI 0.97; Radix 0.97; Base UI 0.98                                   |
| Popups grow from their trigger (`transform-origin` from the positioner)                                     | Kowalski; Base UI `--transform-origin`; Radix                                                                   |
| Transitions over keyframes, because a transition can be cancelled midway                                    | Base UI animation handbook; Kowalski                                                                            |
| Let people cancel motion; never make them wait for an animation                                             | Apple HIG Motion; Rauno Freiberg, "Invisible details of interaction design"                                     |
| Gestures keep their momentum; lightweight actions trigger during the swipe, destructive ones on release     | Freiberg                                                                                                        |
| Springs are the only animation that stays continuous when started with a velocity                           | Apple, WWDC23 "Animate with springs"                                                                            |
| Successive trays differ in height so the change is unmistakable; overlays keep context                      | Benji Taylor, "Family values"                                                                                   |
| Only changed digits move, in the direction of the change                                                    | number-flow source                                                                                              |
| Reduce Motion removes zoom, scale and peripheral motion, replaces travel with fades and never animates blur | Apple HIG Accessibility                                                                                         |

What the benchmark settles:

1. Springs are the shared model of the two platforms that publish one (Apple, Material 3); everything on the web is a Bézier or a sampled spring. Material 3 alone publishes both the springs and their web curves, and its standard scheme is what RFC 0002 already chose.
2. Web libraries open popups in 100–160 ms with t90 of 53–68 ms; Apple's default spring reaches 90 % at 340 ms. A system serving both must pick per component, not per platform: anchored popups like the web, sheets and dialogs between the two (§7).
3. Every library animates popups from `--transform-origin` or its equivalent, at a starting scale of 0.96–0.98, and closes faster than it opens (Radix 100 / 160 ms, HeroUI 100 / 150 ms, Sonner 200 / 400 ms).
4. Nobody animates keyboard navigation, focus rings or hover highlights in menus and lists.
5. Only HeroUI and Radix declare a reduced-motion path in every component, and both do it by removing transitions; Apple asks for fades instead of travel, which is the stronger rule and the one RFC 0002 adopted.

## 4. Principles

Each principle is a rule a reviewer or a test can check.

1. **Motion explains a change of state or place.** It shows where something came from, where it went, or that an input was received. Forbids: animation on mount of static content, on scroll, on data refresh (rows do not slide in), decorative loops other than progress.
2. **Fast in, faster out.** Every presence has an enter and an exit; the exit uses the next faster role (§6). Forbids: symmetrical durations, exits longer than entrances.
3. **From where it was, to where it goes.** Popups grow from their anchor, toasts from their edge, sheets from the bottom, indicators from the previous item. Forbids: `transform-origin: center` on an anchored part, scale from 0, scale below 0.9.
4. **Interruptible by construction.** Every animation can be reversed or retargeted from its current value: transitions on the web, springs on native. Forbids: CSS keyframe animations for state changes, blocking input during an animation, waiting for an exit before the next entrance.
5. **Frequent means instant.** Changes made from the keyboard or repeated many times a minute (menu and list highlight, arrow keys in tabs and segmented controls, typing, command menu toggling) do not animate. Forbids: transitions on highlight, focus ring and caret.
6. **Springs for movement, curves for colour.** Position, size, scale and opacity of presences use spring roles; colour and Reduce Motion cross-fades use the timed `color` role. Forbids: springs on colour, overshoot on opacity, bounce outside the `celebrate` role.
7. **One source of numbers.** Every duration, easing, distance and scale comes from a motion token. Forbids: literal milliseconds, `cubic-bezier()` or scale values in recipes and components on either tree.
8. **Reduce Motion is a token variant, not a branch.** The reduced values replace the normal ones at the token layer; components contain no reduced-motion conditionals except where the platform requires a different effect (press dims instead of scaling).

## 5. Decisions

### M1. Motion tokens: Material 3 springs as reference values, roles per brand, choreography per component

Decision: the motion part of `@qntx/ui-tokens` has the same three tiers as colour (§6). Tier 1 holds Material 3's nine springs (standard spatial and effects, expressive spatial) as damping ratio and stiffness, each with M3's published web fallback, plus RFC 0002's durations and easings. Tier 2 holds six roles (`press`, `spatial`, `spatial-slow`, `effects`, `effects-fast`, `celebrate`) and the timed `color` role; a brand maps each role to a tier-1 spring. Tier 3 holds the choreography of each component: poses, the role that drives transform and the role that drives opacity, and component constants (toast lifetime, tooltip delays). The generator emits, per role: a CSS `linear()` easing sampled from the spring and its settle duration (web), a Reanimated physics config `{ stiffness, damping, mass }` (native), and the M3 cubic-bezier with its duration (fallback).

Evidence (spike S1, figure `0003/motion-curves.png`):

| Spring             | ζ   | k    | Settle (ms) | t50 | t90 | Overshoot | `linear()` stops (bytes) | M3 fallback t50 / t90 (duration) |
| ------------------ | --- | ---- | ----------- | --- | --- | --------- | ------------------------ | -------------------------------- |
| spatial-fast       | 0.9 | 1400 | 267         | 43  | 91  | 0.2 %     | 36 (517)                 | 44 / 104 (350 ms)                |
| spatial-default    | 0.9 | 700  | 358         | 60  | 129 | 0.2 %     | 37 (534)                 | 63 / 148 (500 ms)                |
| spatial-slow       | 0.9 | 300  | 493         | 92  | 197 | 0.2 %     | 38 (550)                 | 95 / 222 (750 ms)                |
| effects-fast       | 1   | 3800 | 181         | 27  | 63  | 0         | 37 (529)                 | 26 / 64 (150 ms)                 |
| effects-default    | 1   | 1600 | 267         | 42  | 97  | 0         | 37 (532)                 | 42 / 98 (200 ms)                 |
| effects-slow       | 1   | 800  | 363         | 60  | 138 | 0         | 37 (533)                 | 59 / 138 (300 ms)                |
| expressive-default | 0.8 | 380  | 484         | 77  | 153 | 1.5 %     | 38 (540)                 | 77 / 154 (500 ms)                |

- Settle means within 0.001 of the target with a velocity below 0.01 per second; stops are chosen by Ramer–Douglas–Peucker with a maximum error of 0.001, so each easing is about 530 bytes instead of Phase A's fixed 40 stops.
- M3's fallbacks match the springs to within 3 ms at t50 and 25 ms at t90; their published durations are 31–52 % longer than the springs' settle times only because of the invisible tail, so the fallback is faithful wherever `linear()` is not accepted.
- The exit role is the next faster spring, and the ratio falls out of the scale: `press` settles in 267 ms against `spatial`'s 358 ms (0.75, RFC 0002's exit rule), `effects-fast` 181 ms against `effects` 267 ms (0.68).
- `linear()` is supported from Chrome 113, Safari 17.2 and Firefox 112, and Reanimated 4's CSS transitions accept it; the fallback is for consumers that take only cubic-bezier (design tools, Lottie, `@supports not` blocks).

Why the M3 parameterisation and not Apple's duration and bounce: RFC 0002 already chose M3's standard values; M3 publishes the web curves, Apple does not; Apple's two parameters are derivable (perceptual duration 2π/√k, bounce from ζ) and the docs page prints them next to each role for designers who think in SwiftUI terms.

Rejected: Apple's presets as the reference (bounce of `.snappy` and `.bouncy` is not published); hand-sampled easings per component (Phase A, 40 stops each, two parameterisations); durations and curves only like Fluent 2 (no continuity under interruption on native, RFC 0002 §C.12 already chose springs).

### M2. Web: CSS transitions on Base UI state attributes, no animation library

Decision: on the web every component animates with CSS transitions driven by Base UI's attributes (`data-starting-style`, `data-ending-style`, `data-open`, `data-pressed`, `data-checked`) and CSS variables (`--transform-origin`, `--active-tab-left`, `--active-tab-width`, `--accordion-panel-height`, `--toast-index`, `--toast-offset-y`), with the generated role variables as easings and durations. The number ticker is our own component (CSS transitions on digit columns) sharing its digit-diff module with the native ticker. No animation library enters `@qntx/ui`.

Evidence (spike S2, figures `0003/web-*.png`): Dialog, Popover, Menu, Toast stack, Tabs indicator, press and a ticker built on Base UI 1.9.0 with the QNTX direction B styles; every motion value is a `var(--motion-…)` (a grep of the specimen code finds no literal duration, easing or scale). All four interruption tests pass (dialog closed at 80 ms, tabs changed three times 60 ms apart, ticker retargeted mid-roll, press released at 40 ms): the largest frame-to-frame jump of an interrupted run stays within 1.29 times that of an uninterrupted one. No frame was dropped at normal CPU speed and at most one at 4× CPU throttling; the event duration of each interaction stayed at or below 32 ms (p95).

|                                     | CSS transitions + Base UI | Motion 15.0.1 (`motion/react`)                | `@react-spring/web` 10.1.2 | `@number-flow/react` 0.6.2 |
| ----------------------------------- | ------------------------- | --------------------------------------------- | -------------------------- | -------------------------- |
| gzip added                          | 0                         | 56.0 KB (`motion.div`), 17.1 KB (`react-m`)   | 17.2 KB                    | 6.2 KB                     |
| Springs                             | sampled `linear()`        | yes, velocity-preserving                      | yes                        | own `linear()` (900 ms)    |
| Exit while Base UI keeps mounted    | native support            | supported for animations that include opacity | manual                     | n/a                        |
| Shares tokens and names with native | yes                       | second parameter model                        | second parameter model     | web only                   |

Why: Base UI was designed for transitions (its handbook recommends them because they cancel midway) and already exposes every value a component needs; the spikes found no animation that needed a JavaScript engine. CSS transitions lose velocity when retargeted, which the interruption tests show is invisible at these durations. Gesture-driven motion on the web (toast swipe, sheet drag) sets a CSS variable from pointer events, which Base UI's Toast already does.

Rejected: Motion (17–56 KB for what transitions do, a second model of presence next to Base UI's); react-spring; `@number-flow/react` (web only, its own 900 ms timing, and the native ticker needs our implementation anyway; one shared diff module is less code than two models); View Transitions for components (cannot retarget, Safari only from 18; kept for page transitions in apps, outside this RFC); `calc-size()`/`interpolate-size` for height (Chromium only).

### M3. Native: Reanimated springs for our views, platform motion for platform controls

Decision: our native views animate with Reanimated 4 `withSpring` and the role's physics config, always with `reduceMotion: ReduceMotion.System`; timed colour transitions use Reanimated's CSS transitions with the `color` role; drags use Gesture Handler and hand their release velocity to the spring. Platform controls chosen by RFC 0002 D2 (Switch, date picker, menu, sheet) keep the platform's motion; tokens style their content, never their transitions. No new native dependency: Reanimated, worklets, Gesture Handler and true-sheet are Phase A peers.

Evidence (spike S3 on the iPhone 17 simulator, iOS 27.2, figures `0003/native-*.png`): press, an own switch thumb, a platform sheet and a balance ticker, every spring from the generated physics configs through one foundation helper.

- UI-thread frame deltas (`useFrameCallback`) were 16.7 ms at p50, p95 and maximum in every run, with no dropped frame; blocking the JS thread for 500 ms in the middle of a press and of a ticker roll left them unchanged.
- Releasing a press at 40 ms reverses the spring from its current scale with no jump; a new ticker value during a roll retargets the digits continuously.
- The platform sheet (true-sheet, `UISheetPresentationController`) presents with t50 63 ms, t90 182 ms and no overshoot; the best-fit spring is ζ 1.0, k ≈ 605. RFC 0002's `spatial` (t50 60 ms) is the closest role, so the web sheet uses it (§7); `spatial-slow` (t50 92 ms) lags the platform.
- Switch thumb travel (from the thumb's position per frame, ±1 frame): the platform SwiftUI Toggle reaches 90 % at about 150 ms and settles at about 200 ms; our thumb on `press` reaches 90 % at 67 ms and settles at 84 ms, on `spatial` at 100 ms and 117 ms. The web switch therefore uses `spatial`, the nearer of the two (§7, §14).
- `ReduceMotion.System` makes a spring finish in one frame. That satisfies "no travel" but not RFC 0002's dimming press or the cross-fades of §8, so the foundation plays the reduced variant itself (§8).
- Traps found: `ReducedMotionConfig` renders nothing and must be a sibling of the tree, not a wrapper (a wrapper blanks the screen); Reanimated's `useReducedMotion()` reads the system setting once and never reflects `ReducedMotionConfig` or a later change, so the provider owns that state (§8); Hermes has no `Intl.NumberFormat.prototype.formatToParts`, so the shared ticker module groups digits from the locale's separators itself.

Why: Reanimated's CSS API has no spring timing function, so springs go through `withSpring`, which runs on the UI thread and preserves velocity when retargeted. Replacing the platform's switch or sheet motion would undo D2.

Rejected: Reanimated's duration-based spring config (its actual duration is 1.5 times the given perceptual duration; the physics config means the same in every engine); React Native's `Animated` (drives from the JS thread unless every property is native-driver compatible); Moti and other wrappers (a second parameter vocabulary).

### M4. Interaction rules: origin, exit, frequency, interruption, gesture

Decision, applying to every component:

- Anchored popups set `transform-origin` from the positioner (`var(--transform-origin)` on the web; the anchor's edge on native) and enter from scale 0.96.
- Exits take the next faster role and travel less than the entrance (to scale 0.98, not 0.96).
- The provider sets `data-modality="keyboard" | "pointer"` on the root from the last input event. Tier-3 tokens marked `keyboard: instant` resolve to 0 ms under `[data-modality=keyboard]` in the generated CSS; the native provider exposes the same value. No component branches on it.
- Hover colour uses `color` (120 ms); press feedback starts on pointer down, never on release; highlight in menus, lists and command menus moves with no transition.
- Tooltips open after 600 ms; within 400 ms of a tooltip closing the next opens at once with no animation (Base UI's provider `timeout` and `data-instant`).
- Swipe and drag: a toast dismisses past 45 px or at 0.11 px/ms (Sonner), a web sheet past 25 % of its height or at 0.4 px/ms (Vaul); the release continues with the gesture's velocity.

Evidence: the craft rules in §3; spike S2's keyboard test: a pointer change of tab animates over 24 frames, the same change from the keyboard renders in one frame, with only the generated CSS involved.

Rejected: animating focus rings (the ring follows a key press, which principle 5 makes instant); per-component `disableAnimation` props (Reduce Motion and modality cover the need).

### M5. Architecture: motion in the foundation layer, consumed through tokens and attributes

Decision: §10. Components name roles and component tokens; the foundation turns them into CSS variables (web) and Reanimated configs (native); state reaches the styles through the `data-*` attributes of RFC 0002 §C.11.

## 6. Motion tokens

Typed in the token source next to the colour tiers (RFC 0002 D1). The spikes imported this module unchanged (appendix A); tier 3 is listed in full in §7.

```ts
// Tier 1: reference values (Material 3 MotionScheme; RFC 0002 §C.12 durations and easings)
export type Spring = {
  readonly dampingRatio: number;
  readonly stiffness: number;
  readonly fallback: {
    readonly bezier: readonly [number, number, number, number];
    readonly ms: number;
  };
};
export const SPRINGS = {
  "spatial-fast": {
    dampingRatio: 0.9,
    stiffness: 1400,
    fallback: { bezier: [0.27, 1.06, 0.18, 1], ms: 350 },
  },
  "spatial-default": {
    dampingRatio: 0.9,
    stiffness: 700,
    fallback: { bezier: [0.27, 1.06, 0.18, 1], ms: 500 },
  },
  "spatial-slow": {
    dampingRatio: 0.9,
    stiffness: 300,
    fallback: { bezier: [0.27, 1.06, 0.18, 1], ms: 750 },
  },
  "effects-fast": {
    dampingRatio: 1,
    stiffness: 3800,
    fallback: { bezier: [0.31, 0.94, 0.34, 1], ms: 150 },
  },
  "effects-default": {
    dampingRatio: 1,
    stiffness: 1600,
    fallback: { bezier: [0.34, 0.8, 0.34, 1], ms: 200 },
  },
  "effects-slow": {
    dampingRatio: 1,
    stiffness: 800,
    fallback: { bezier: [0.34, 0.88, 0.34, 1], ms: 300 },
  },
  "expressive-fast": {
    dampingRatio: 0.6,
    stiffness: 800,
    fallback: { bezier: [0.42, 1.67, 0.21, 0.9], ms: 350 },
  },
  "expressive-default": {
    dampingRatio: 0.8,
    stiffness: 380,
    fallback: { bezier: [0.38, 1.21, 0.22, 1], ms: 500 },
  },
  "expressive-slow": {
    dampingRatio: 0.8,
    stiffness: 200,
    fallback: { bezier: [0.39, 1.29, 0.35, 0.98], ms: 650 },
  },
} as const satisfies Record<string, Spring>;
export type SpringName = keyof typeof SPRINGS;
export const DURATIONS = { instant: 0, fast: 120, base: 200, slow: 300, deliberate: 450 } as const;
export const EASINGS = {
  standard: [0.2, 0, 0, 1],
  enter: [0, 0, 0, 1],
  exit: [0.3, 0, 1, 1],
} as const;

// Tier 2: roles; components name roles, a brand maps them to springs
export type MotionRole =
  | "press"
  | "spatial"
  | "spatial-slow"
  | "effects"
  | "effects-fast"
  | "celebrate";
export const ROLES = {
  qntx: {
    press: "spatial-fast",
    spatial: "spatial-default",
    "spatial-slow": "spatial-slow",
    effects: "effects-default",
    "effects-fast": "effects-fast",
    celebrate: "spatial-default",
  },
  meowl: {
    press: "spatial-fast",
    spatial: "spatial-default",
    "spatial-slow": "spatial-slow",
    effects: "effects-default",
    "effects-fast": "effects-fast",
    celebrate: "expressive-default",
  },
} as const satisfies Record<Brand, Record<MotionRole, SpringName>>;
export const COLOR = { duration: "fast", easing: "standard" } as const;

// Tier 3: choreography (excerpt; §7 has every component)
export type Pose = {
  readonly opacity?: number;
  readonly scale?: number;
  readonly x?: string;
  readonly y?: string;
};
export type Drive = { readonly transform: MotionRole; readonly opacity: MotionRole };
export type Presence = {
  readonly enter: { readonly from: Pose; readonly drive: Drive };
  readonly exit: { readonly to: Pose; readonly drive: Drive };
};
```

- Names. Role and component names are identical on both trees and in the docs: `--motion-spatial-easing` and `--motion-spatial-duration` on the web, `motion.spring("spatial")` on native, `spatial` on the docs page. The role union is a TypeScript type, so a misspelt role fails `tsc` (D1's rule for colour roles).
- Dimensions. Brand maps roles (Meowl's `celebrate` is M3 expressive; QNTX has no bounce). Theme and density do not change motion. Reduce Motion is the one motion dimension: it replaces tier-3 values (§8), emitted as `@media (prefers-reduced-motion: reduce)` and as `[data-motion=reduce]` for an in-app setting.
- Outputs. `tailwind.css` gains, per brand block, the role variables (`--motion-spatial-easing`, `--motion-spatial-duration`, `--motion-spatial-fallback-easing`, `--motion-spatial-fallback-duration`) and one generated utility per tier-3 entry (`motion-popover`, `motion-dialog`, `motion-toast`, `motion-press`, `motion-indicator`, `motion-color`) that writes the transition properties and the `[data-starting-style]` and `[data-ending-style]` poses from the tokens; Tailwind v4 has no duration namespace and RFC 0002's class check forbids arbitrary values, so a recipe adds `motion-popover` to the popup slot instead of composing `duration-…` and `scale-(--…)`. Component utilities reference role variables, so each `linear()` string is emitted once per brand. The typed module exports the physics configs and the tier-3 data for native; the DTCG export writes each role as a DTCG `transition` composite with the fallback curve, because DTCG has no spring type.
- RFC 0002's names map as follows: `press` is unchanged; `spatial`, `spatial-slow` and `effects` are unchanged; `effects-fast` and `celebrate` are added; the durations remain for `color`, cross-fades and loops.

## 7. Choreography per component

Poses are relative to the rest state. Where a cell names two roles, the first drives transform and size, the second opacity.

| Component                                   | Trigger                    | Enter: from, drive                                                                                   | Exit: to, drive                                 | Reduce Motion                      | Notes                                                                                                                                                                        |
| ------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Press (every pressable part)                | `data-pressed`             | scale 0.97 (controls), 0.99 (cards), `press`                                                         | back to 1, `press`                              | opacity 0.7, `color`               | Rows and list items do not scale; feedback on pointer down; held press survives 24 pt of drift (Phase A)                                                                     |
| Hover                                       | `data-hovered`             | background per §C.11, `color`                                                                        | `color`                                         | same                               | Pointer only; never on touch                                                                                                                                                 |
| Focus ring                                  | `data-focus-visible`       | instant                                                                                              | instant                                         | same                               | Shape rules in §12                                                                                                                                                           |
| Switch (web; native is the platform's)      | `data-checked`             | thumb travel `spatial`; track colour `color`                                                         | same                                            | thumb jumps; track `color`         | `spatial` is the role closest to the platform Toggle (S3); RFC 0002 said `press` (§14)                                                                                       |
| Checkbox, Radio                             | `data-checked`             | indicator from opacity 0, scale 0.6, `press` / `effects-fast`                                        | to opacity 0, `effects-fast`                    | indicator cross-fade, `color`      | Fill colour `color`                                                                                                                                                          |
| Tabs indicator, segmented thumb             | `--active-tab-left/width`  | position and width, `spatial`                                                                        | —                                               | instant                            | Keyboard changes instant (M4); width is a measured exception to §9                                                                                                           |
| Accordion, Collapsible                      | `--accordion-panel-height` | height from 0, `spatial`; content opacity `effects`                                                  | height to 0, `press`; opacity `effects-fast`    | height instant, content cross-fade | Chevron rotates 180°, `spatial`; height is a measured exception to §9                                                                                                        |
| Dialog, Alert dialog                        | `data-starting-style`      | opacity 0, scale 0.96, `spatial` / `effects`; backdrop opacity `effects`                             | opacity 0, scale 0.98, `press` / `effects-fast` | cross-fade, `color`                | Centred origin (no anchor)                                                                                                                                                   |
| Sheet (web)                                 | `data-starting-style`      | y 100 %, `spatial`; backdrop `effects`                                                               | y 100 %, `press`                                | cross-fade, `color`                | Fitted to the measured iOS sheet (S3: t50 63 ms against `spatial`'s 60 ms); drag thresholds M4; native is true-sheet                                                         |
| Popover, Menu, Select popup, Combobox popup | `data-starting-style`      | opacity 0, scale 0.96 from `--transform-origin`, `press` / `effects-fast`                            | opacity 0, scale 0.98, `press` / `effects-fast` | cross-fade, `color`                | Anchored popups open often, so they take the fastest roles (t90 91 ms, between Base UI's 68 and our dialog's 129); item highlight instant                                    |
| Select (native)                             | sheet                      | true-sheet                                                                                           | true-sheet                                      | platform                           | RFC 0002 D2: own list in true-sheet                                                                                                                                          |
| Tooltip                                     | `data-open`                | opacity 0, scale 0.98, `effects-fast`; delay 600 ms                                                  | opacity 0, `effects-fast`                       | cross-fade, `color`                | Group: within 400 ms of a close, the next opens at once without animation (`data-instant`)                                                                                   |
| Toast                                       | `--toast-index`            | y 100 % from its edge, opacity 0, `spatial` / `effects`                                              | opacity 0, scale 0.96, `press` / `effects-fast` | cross-fade, `color`                | Stack of 3 visible: each behind scales by 0.05 and lifts 12 px; expands on hover or focus with `spatial`; lifetime 4000 ms, paused on hover, focus and hidden page; swipe M4 |
| Skeleton                                    | mounted while loading      | opacity 1 to 0.5 and back, 2000 ms, cubic-bezier(0.4, 0, 0.6, 1)                                     | content replaces it with no transition          | static                             | The only loop besides spinners; spinners keep turning under Reduce Motion (RFC 0002)                                                                                         |
| Number and balance ticker                   | value change               | changed digits roll by the sign of the change, `spatial`; entering digits `effects`; width `spatial` | —                                               | digits cross-fade, `color`         | Never on mount; never counts through intermediate values; retargets on a new value; tabular numerals (§C.2)                                                                  |

Rules that apply across the table:

- Popups stay mounted until their exit settles (Base UI detects transitions); a new open during an exit reverses it from its current value.
- Overlay glass (§C.6) fades with the popup's opacity; `backdrop-filter` values never animate (Apple's Reduce Motion list, and the most expensive property on the web).
- Layout on data change does not animate (RFC 0002); the ticker's width change stays inside the amount, and the layout around it moves without transition.

## 8. Reduce Motion and Reduce Transparency

Reduce Motion (iOS and Android settings, `prefers-reduced-motion: reduce`, and `data-motion="reduce"` for an in-app setting):

- Every pose loses transform: scale becomes 1, x and y become 0; presences become a cross-fade with `color` (120 ms, standard easing).
- Indicators, thumbs and accordion heights move without transition; colour still changes with `color`.
- Press dims to opacity 0.7 instead of scaling (§C.11).
- The ticker replaces digits with a cross-fade; the skeleton is static; spinners turn.
- `celebrate` resolves to `effects`: no overshoot anywhere.
- Native: the provider holds the reduced-motion state (the system setting from `AccessibilityInfo.isReduceMotionEnabled()` and its `reduceMotionChanged` event, or the app's own setting) and the foundation reads it when an animation starts, then plays the reduced variant from the same tier-3 table with `withTiming` on the `color` role and `ReduceMotion.Never`; every normal spring also carries `ReduceMotion.System`, so a spring that escapes the foundation still cannot travel. Reanimated alone would end every spring in one frame (S3), which drops the dimming press and the cross-fades. Platform motion (sheets, the platform switch, Liquid Glass) follows the platform's own Reduce Motion rule.
- The web emits the reduced values twice (media query and attribute) from one table, so the two cannot drift.

Reduce Transparency (iOS setting, `prefers-reduced-transparency: reduce` where supported, `data-transparency="reduce"`): glass becomes opaque `bg.overlay` (RFC 0002 §C.6). Motion is unaffected except that an opaque overlay fades its opacity alone. Safari does not support the media query (MDN BCD, 2026-12-15), so the web relies on the attribute, set by the app from its own setting; Electron and Chromium honour both.

Specimens: every component with motion has a reduced-motion specimen per §11, on the web and native.

## 9. Performance budget

- Compositor-only properties: `transform` (with the individual `translate`, `scale`, `rotate`), `opacity`. Measured exceptions, each confined to one absolutely positioned or clipped element: the Tabs indicator's width, the ticker's width, and the Accordion and Toast stack heights. In S2 a tab change animating `width` caused 24 Layout and 60 Paint events against 2 and 2 for a fixed-width indicator moved by `translate`, and still dropped no frame at 4× CPU throttling; `scaleX` would distort the pill's corners and cannot be computed in CSS from Base UI's length variables. The exceptions stay because the alternative is a JavaScript-measured animation on every change.
- No layout read during an animation: positions come from Base UI's variables, measured once by Base UI; no `getBoundingClientRect` in a transition handler.
- No `will-change` in recipes; Chromium promotes transformed layers while they animate.
- Frame budget: no dropped frame at normal CPU speed and at most two per interaction at 4× CPU throttling (the web spikes dropped at most one). Native: animations run on the UI thread; a 500 ms block of the JS thread must not drop UI-thread frames (S3: none dropped).
- 120 Hz: sampled `linear()` easings and Reanimated springs are time-based, so they render at the display's rate. On iPhone, an app exceeds 60 Hz only when its `Info.plist` sets `CADisableMinimumFrameDurationOnPhone`; the spike app sets it, and `apps/gallery-native` and every product app must (a check in the native preview tooling). Headless Chromium and the simulator both render at 60 Hz, so 120 Hz is verified on a ProMotion device once per release.
- Interaction to Next Paint: press feedback is a CSS state change on pointer down, so the event cost is the event handler alone; the spikes measured event durations of 24–32 ms (p95). The gate fails a specimen whose interaction exceeds 100 ms at 4× throttling (Core Web Vitals counts 200 ms as good).

## 10. Architecture

```
@qntx/ui-tokens        motion tiers (typed) -> generator -> tailwind.css: role variables, motion-<component> utilities,
                                                            reduced blocks (media query and data-motion)
                                                         -> typed module: physics configs, choreography data
                                                         -> DTCG export: transition composites
@qntx/ui foundation    web:    provider sets data-modality, data-motion, data-transparency on the root
                       native: motion.spring(role), motion.timing(role), reduced-motion state, Pressable press,
                               Presence (enter and exit poses from tier 3), the same provider values
@qntx/ui components    web recipes: the motion-<component> utility on the animated slot
                       native parts: Presence and Pressable given a component token name
```

- Motion lives in the foundation layer. Components pass a component token name (`"popover"`, `"toast"`) or a role; they never hold a number.
- The web needs no motion JavaScript beyond the provider's modality listener: recipes reference generated variables, Base UI sets the attributes. The native foundation is the only code that calls `withSpring`, `withTiming` or Reanimated CSS transitions.
- State reaches styles through the attributes of RFC 0002 §C.11 on both trees; motion adds `data-starting-style` and `data-ending-style` (web, Base UI) and the native `Presence`'s equivalents for the same poses.
- Checks in `bun run check`: the class check rejects `duration-*`, `ease-*`, `delay-*`, `transition-*`, `animate-*` and `scale-*` utilities in recipes (motion enters only through `motion-*` utilities), and the stylesheet check rejects a `transition` or `animation` declaration outside the generated file; an oxlint rule rejects `withSpring`, `withTiming`, `Animated.timing` and Reanimated CSS transition props outside `packages/ui/src/foundation/motion`; the token test asserts every tier-3 entry has a reduced variant.
- Phase A's `spring-motion.ts`, the `motion` block of `core.ts` and the 16 reduced-motion modules are deleted when the foundation lands (AGENTS.md: no compatibility layer).

## 11. Testing

- Deterministic frame strips (web). The runner triggers the change, pauses every animation from `document.getAnimations()` and seeks each to the sample time in headed Chromium. Headless Chromium and the DevTools protocol's `Animation.seekAnimations` update computed styles but not the composited frame (S2: identical screenshots while the computed translate advanced from 4 px to 141 px), so the strip suite runs headed, under a virtual display in the pinned container. Each motion specimen is captured at 0, 17, 33, 50, 83, 133, 200, 300 and 400 ms after the trigger, in enter and exit, as one baseline image per strip; a change in timing or pose changes the strip.
- Reduced-motion strips: the same specimens under `prefers-reduced-motion: reduce`; the test asserts that no frame differs from its neighbours by transform (opacity only).
- Interruption tests: each presence is reversed at 80 ms, each indicator retargeted three times 60 ms apart, each press released at 40 ms; the test samples the element every frame and fails when the largest frame-to-frame jump exceeds twice that of the uninterrupted run (the S2 harness).
- Performance tests: a Chrome trace per specimen at 4× CPU throttling; the test fails on Layout or Paint events after the first frame for any specimen not on the exception list of §9, on a dropped-frame count above two, or on an interaction above 100 ms.
- Native: specimens in `apps/gallery-native` behind deep links (RFC 0002 D6); strips from the simulator's video at the same timestamps; frame deltas from `useFrameCallback` written to the specimen's log; reduced-motion strips under `ReducedMotionConfig`. The simulator's recording has a variable frame rate driven by display refresh (a frame every 16.7 ms while something moves), so samples are exact to one frame; it is recorded with `--codec h264` and decoded with AVFoundation, because the ffmpeg build that Playwright ships reads neither HEVC nor QuickTime files.
- Static baselines (RFC 0002 D6) keep waiting for settled state with animations off; strips are a separate suite, run for motion specimens only.

## 12. Visual craft

RFC 0002 sets typography, radius, elevation, hairlines, focus and icons (§C.2, §C.4, §C.5, §C.9, §C.13). Measuring its direction B against those rules and the references found six places where the rule is missing or not precise enough to check. Each item gives the measurement (spike S4, figures `0003/craft-*.png`) and the proposed rule; §14 lists the ones that amend appendix C.

### 12.1 Optical sizes on the web

Measured (`0003/craft-optical.png`): `@fontsource-variable/inter` 5.3.1's default import ships the weight axis only, so `font-optical-sizing: auto` does nothing; the package's `opsz.css` loads files with the optical size axis (14–32). The Latin file grows from 48,256 to 72,920 bytes (+24.7 KB, +51 %). "Balance 12,345.67" at 40 px measures 335.4 px with today's rule (weight axis only, −0.02 em), 309.4 px with the optical axis and the same tracking, and 323.0 px with the optical axis and no tracking; at 28 px (`title-1`, −0.015 em) 237.1, 223.0 and 230.2 px. The optical axis tightens display sizes by itself, as the system font does on Apple platforms, where optical sizes are applied automatically and continuously (Apple HIG Typography; the older SF Text and SF Display pair switched at 20 pt, WWDC20 session 10175).

Rule: the QNTX web brand loads Inter with the optical size axis (`@fontsource-variable/inter/opsz.css`) and `font-optical-sizing: auto`, and the tracking of `display`, `title-1` and `title-2` becomes 0, because the axis already applies display spacing and the old tracking on top tightens twice (7.7 % against 3.7 % at 40 px). Cost: 24.7 KB once per visitor, inside the font conditions of §C.2. [RFC 0006](0006-design-direction.md) §3 extends the zero-tracking desktop rule to every desktop role.

### 12.2 Layered shadows

Measured (`0003/craft-shadows.png`, light theme, luminance of the canvas next to a white card on the B canvas): B `shadow.sm` (`0 1px 2px` 5 %, `0 4px 12px` 5 %) leaves the side edge at 237 against a canvas of about 241, a step of 4 levels out of 255; B `shadow.md` 234; Geist's card shadow (`0 0 0 1px` 8 %, `0 1px 1px` 2 %, `0 4px 8px` 4 %) 221, a crisp line; B `shadow.md` with a `0 0 0 1px` 8 % ring 216. Below the card all variants fall back to the canvas by 16–24 px. In dark, the shadows move the canvas (luminance about 7) by 2–3 levels within 2 px and not at all beyond 4 px; the only visible edge is a light rim (39 at 1 px with a whiteA ring), which is why RFC 0002 already gives dark surfaces an edge and a top highlight.

Rule: in directions that separate surfaces by shadow (B), every shadow token begins with a ring layer, `0 0 0 1px` blackA 8 % in light (the measured variant) and whiteA 6 % in dark (the dark edge RFC 0002 already requires), followed by the key and ambient layers. The ring belongs to the shadow token, not to a border, so it adds no layout, follows the radius, and cannot be doubled by a card border; the class check rejects `border` on a part that carries a surface shadow.

### 12.3 Hairlines

Measured (`0003/craft-hairlines.png`): Chromium renders a 0.5 px border exactly like a 1 px border at device pixel ratios 1, 2 and 3 (1, 2 and 3 device pixels at full colour); React Native's `StyleSheet.hairlineWidth` on the iPhone 17 simulator is 0.333 pt, one device pixel. WebKit was not available on the machine and is not measured.

Rule: `border-width.hairline` is a token that emits `1px` on the web and `StyleSheet.hairlineWidth` on native; no token or recipe uses a fractional CSS width, because it does not render thinner in Chromium and makes web and native look equal in review while they differ on screen. The separator rule of §C.8 is measured at the web width; the native line is thinner by the screen scale, which matches the platform's own lists.

### 12.4 Concentric radii

Measured (`0003/craft-radii.png`): the direction B renders contain 147 shapes with a rounded parent within 24 px. Under §C.4 as written (`max(outer − inset, 2)`), 84 pass and 63 fail: 38 failures are capsules (pill buttons, badges, switches) inside rounded surfaces, which direction B uses on purpose and the rule does not anticipate; 25 are fields, selects, checkboxes, keyboard hints and small buttons at insets of 7.8–21 px, measured by their nearest edge, so the audit cannot tell whether they sit at a corner, where concentricity is visible, or along an edge, where it is not.

Rule: concentricity binds a nested shape only when one of its corners lies inside a corner region of the parent (both insets at that corner smaller than the parent's radius). Such a shape takes `concentric(outer, inset)` or is a capsule; any other radius fails. Shapes outside every corner region keep their role radius. The conformance suite runs this audit on every specimen, as S4 did on the renders.

### 12.5 Focus ring shape

Measured (`0003/craft-focus.png`): an `outline` follows the element's `border-radius` plus its offset on the pill button, the 12 px field and the 20 px card; a ring drawn with `box-shadow` looks the same in normal rendering and disappears completely under forced colours (Windows High Contrast), where the outline is redrawn in the system colour. In the Tabs spike the ring was a rectangle around a pill-shaped tab, because the focusable tab had no radius and the pill was a sibling indicator.

Rule: the focus ring of §C.9 is `outline: 2px solid` `focus.ring` with `outline-offset: 2px`, never `box-shadow`; the element that receives focus carries the radius of the shape the user sees (tabs and segmented items take the thumb's radius).

### 12.6 Icon weight against text weight

Measured (`0003/craft-icons.png`, stems from Inter's outlines with fontTools, 2048 units per em): the vertical stem is 180, 220 and 260 units at weights 400, 500 and 600, the same with and without the optical axis. Against §C.13's strokes:

| Text role (size / weight)                     | Stem (px) | Icon (§C.13) | Stroke (px) | Stroke / stem |
| --------------------------------------------- | --------- | ------------ | ----------- | ------------- |
| `footnote` 12 / 400                           | 1.06      | 16           | 1.25        | 1.18          |
| `body-sm` 13 / 400                            | 1.14      | 16           | 1.25        | 1.09          |
| `label` 13 / 500                              | 1.40      | 20           | 1.5         | 1.07          |
| `body` 14 / 400                               | 1.23      | 20           | 1.5         | 1.22          |
| `headline` 15 / 600                           | 1.90      | 24 (bars)    | 1.5         | 0.79          |
| iOS Headline 17 / 600 (Inter as proxy for SF) | 2.16      | 24 (bars)    | 1.5         | 0.70          |

The pairings inside controls and body text sit at 1.07–1.22; bar icons beside semibold titles are lighter than the text (0.70–0.79).

Rule: an icon's stroke is 1.0–1.25 times the stem of the text it stands beside. `@qntx/ui-icons` adds a 2 px stroke for 24 px icons in bars next to `headline` or titles (1.05 against `headline` on the web); the stroke is chosen by the part from the adjacent text role, never set by the consumer. Native menus and bars use SF Symbols and Material Symbols with the weight of their text (`semibold` beside 600).

## 13. Dependencies

No new runtime dependency. Versions checked on the npm registry on 2026-12-15; the rule is publication at least 7 days earlier (on or before 2026-12-08).

| Package                            | Pinned (Phase A) | Newest at least 7 days old | Licence | Use                                     | Maintenance                                    |
| ---------------------------------- | ---------------- | -------------------------- | ------- | --------------------------------------- | ---------------------------------------------- |
| `@base-ui/react`                   | 1.9.0            | —                          | MIT     | web state attributes and CSS variables  | Phase A                                        |
| `react-native-reanimated`          | 4.7.1            | 4.8.1 (2026-12-04)         | MIT     | springs and timed transitions on native | 284 releases in 12 months, commit 2026-12-14   |
| `react-native-worklets`            | 0.13.0           | 0.14.1 (2026-12-01)        | MIT     | Reanimated's UI-thread runtime          | commit 2026-12-14                              |
| `react-native-gesture-handler`     | 3.5.0            | 3.5.1 (2026-12-01)         | MIT     | drags with velocity hand-off            | commit 2026-12-03                              |
| `@lodev09/react-native-true-sheet` | 4.1.0            | 4.2.1 (2026-12-07)         | MIT     | native sheets (platform motion)         | commit 2026-12-14; 4.2.2 of 2026-12-14 too new |

Upgrades stay separate reviewed changes (RFC 0002 §14). Not proposed: `motion` 15.0.2 (published 2026-12-08), `@react-spring/web` 10.1.2, `@number-flow/react` 0.6.2 (spike reference only), `vaul` 1.1.2 (last release 2024-12-14), `sonner` 2.0.8 (reference only).

## 14. Proposed amendments to RFC 0002

Each changes a line of appendix C; none reopens a decision.

1. §C.12 "numbers counting up" never animate: keep, and add the ticker of §7 (changed digits roll to the new value, no intermediate values, never on mount). Evidence: number-flow animates value changes this way and Family names animated balance changes as part of its craft (§3); a count-up shows values that never existed, a digit roll does not.
2. §C.12 durations: "`slow` 300 ms (overlays in), `deliberate` 450 ms (sheets)" describe presences that M1 drives with springs. Amend to: durations serve colour, cross-fades and loops; presences use roles. Evidence: the measured t90 of the roles (91–197 ms) and the references (53–340 ms).
3. §C.12 "overlays scale from 0.96 and fade from their anchor": split into anchored popups (fastest roles) and dialogs (`spatial`), per §7. Evidence: §3 conclusion 2.
4. §C.12 "switches move their thumb with `press`": the web switch uses `spatial`, the role nearest the platform Toggle (S3: platform t90 about 150 ms, `press` 67 ms, `spatial` 100 ms).
5. §C.2 tracking and web font files: load Inter with the optical size axis and set the tracking of `display`, `title-1` and `title-2` to 0 (§12.1). [RFC 0006](0006-design-direction.md) §3 extends the zero desktop tracking to every role.
6. §C.5 shadows in direction B: a ring layer first in every shadow token (§12.2); §C.5 hairlines: one `border-width.hairline` token (§12.3).
7. §C.4 concentric rule: binds shapes in a parent's corner region, allows capsules (§12.4).
8. §C.9 focus: `outline`, never `box-shadow`; the focused element carries the visible shape's radius (§12.5).
9. §C.13 icon strokes: stroke follows the adjacent text's weight, with a 2 px stroke for bar icons beside semibold text (§12.6).

## 15. Risks

| Risk                                                                             | Effect                                                          | Mitigation                                                                                                                        |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| CSS transitions retarget without velocity                                        | A visible kink when a fast gesture reverses a long animation    | Interruption tests bound the jump; gesture-driven motion on the web hands off through CSS variables; native springs keep velocity |
| Platform motion (true-sheet, SwiftUI Toggle) changes across iOS releases         | Web and native drift apart                                      | Native strips are baselines; the web sheet's role is re-fitted to the measured platform curve when it changes                     |
| `linear()` strings of about 530 bytes per role and component                     | Larger CSS                                                      | Component variables reference role variables (`var(--motion-spatial-easing)`), so each curve is emitted once per brand            |
| Headless Chromium and the simulator render at 60 Hz; strips need headed Chromium | 120 Hz behaviour not observed in CI; a display in the container | Time-based curves; ProMotion checked on a device per release; a virtual display in the pinned runner                              |
| Keyboard modality heuristic                                                      | A pointer user with a keyboard shortcut sees an instant change  | Modality follows the last input event, the same heuristic as `:focus-visible`                                                     |

## 16. References (accessed 2026-12-15)

Motion systems

- Apple, SwiftUI `Animation` (`default`, `smooth`, `snappy`, `bouncy`, `spring`, `interactiveSpring`): <https://developer.apple.com/documentation/swiftui/animation>
- Apple, WWDC23 "Animate with springs": <https://developer.apple.com/videos/play/wwdc2023/10158/>
- Apple, WWDC25 "Meet Liquid Glass": <https://developer.apple.com/videos/play/wwdc2025/219/>
- Apple Human Interface Guidelines, Motion: <https://developer.apple.com/design/human-interface-guidelines/motion>
- Apple Human Interface Guidelines, Accessibility: <https://developer.apple.com/design/human-interface-guidelines/accessibility>
- Apple Human Interface Guidelines, Materials: <https://developer.apple.com/design/human-interface-guidelines/materials>
- Apple Human Interface Guidelines, Typography: <https://developer.apple.com/design/human-interface-guidelines/typography>
- Apple, WWDC20 "The details of UI typography": <https://developer.apple.com/videos/play/wwdc2020/10175/>
- Apple, `CADisableMinimumFrameDurationOnPhone`: <https://developer.apple.com/documentation/bundleresources/information-property-list/cadisableminimumframedurationonphone>
- Material 3, motion specs (springs and web fallbacks): <https://m3.material.io/styles/motion/overview/specs>
- androidx Compose Material 3 motion tokens: <https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens>
- Fluent 2 motion tokens (`@fluentui/tokens`): <https://www.npmjs.com/package/@fluentui/tokens>
- Radix Themes: <https://github.com/radix-ui/themes>
- Base UI, animation handbook: <https://base-ui.com/react/handbook/animation>
- HeroUI v3 styles (`@heroui/styles`): <https://www.npmjs.com/package/@heroui/styles>
- Geist: <https://vercel.com/geist/introduction>
- cmdk: <https://github.com/dip/cmdk>

Craft

- Emil Kowalski, "Great animations": <https://emilkowal.ski/ui/great-animations>
- Emil Kowalski, "7 practical animation tips": <https://emilkowal.ski/ui/7-practical-animation-tips>
- Sonner: <https://github.com/emilkowalski/sonner>
- Vaul: <https://github.com/emilkowalski/vaul>
- Rauno Freiberg, "Invisible details of interaction design": <https://rauno.me/craft/interaction-design>
- Benji Taylor, "Family values": <https://benji.org/family-values>
- Paco Coursey: <https://paco.me>
- number-flow: <https://github.com/barvian/number-flow>

Tooling and platform

- Reanimated 4, `withSpring`: <https://docs.swmansion.com/react-native-reanimated/docs/animations/withSpring/>
- Reanimated 4, CSS transitions: <https://docs.swmansion.com/react-native-reanimated/docs/css-transitions/transition-timing-function/>
- Motion: <https://motion.dev>
- MDN browser-compat-data: <https://github.com/mdn/browser-compat-data>
- MDN, `linear()` easing: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/easing-function/linear>
- MDN, `@starting-style`: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@starting-style>

qntx sources

- RFC 0002: [`docs/rfc/0002-design-system-v2.md`](0002-design-system-v2.md), appendix C [design language](0002/design-language.md)
- Appendix of this RFC: [A spikes](0003/spikes.md)
