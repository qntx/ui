# Button baseline study — slow-validation dialog

Date: 2026-12-25

Subject: `Button` at `f7104affb500ca0fba86b86031eae81803ea345d` (`origin/main` when the study was pinned)

Evidence record: [`evidence/comparisons/button-baseline.json`](../../evidence/comparisons/button-baseline.json)

This is a baseline and decision study only. It does **not** approve, clear or accept `Button`; every component acceptance remains deferred to #48 and the family studies. Native iOS and Android renders are explicitly `uncovered` until #34 and #48. Restricted and commercial references are documentation-only.

## Locked task and outcome

The task is the pilot protocol in [#66 comment 8058919297](https://github.com/qntx/ui/issues/66#issuecomment-8058919297): save a long localized settings label in a compact dialog while validation is slow and the first attempt fails.

Locked measurement values for the future candidate proof:

| Field                 | Locked value                                                                                                                                                                                                                                  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scenario              | `slow-validation-dialog`                                                                                                                                                                                                                      |
| Locale                | `de-DE`                                                                                                                                                                                                                                       |
| Viewport              | `375x812`                                                                                                                                                                                                                                     |
| Motion                | `default`                                                                                                                                                                                                                                     |
| Save label            | `Einstellungen für Benachrichtigungen auf diesem Gerät speichern`                                                                                                                                                                             |
| Cancel label          | `Abbrechen`                                                                                                                                                                                                                                   |
| Fake service          | 1200 ms; first save rejects; retry accepts                                                                                                                                                                                                    |
| Implementation choice | each library's documented recommended pending/loading implementation                                                                                                                                                                          |
| Primary outcome       | time from first visible rejection to the first correct intentional Save reactivation                                                                                                                                                          |
| Repeat count          | 5 pairs and 5 fresh independent pairs, both presentation orders in each set                                                                                                                                                                   |
| Meaningful margin     | at least 500 ms faster to retry in every paired run, with zero wrong or repeated actions, zero lost input, useful status announcement, visible text, and no added navigation, adjacent-action movement, layout, latency or accessibility cost |

### Why recovery actions cannot decide the winner

[React Aria 1.23.0](https://github.com/adobe/react-spectrum/blob/dc1ebd8570b660daea0af0212b12fe1e3b348fa0/packages/react-aria-components/src/Button.tsx#L186-L215) documents that `isPending` retains focus. Nothing else in this dialog moves focus on rejection. A focus-preserving candidate therefore expects to tie at zero Tabs. Both implementations must retain focus and need zero recovery actions. These are requirements derived from documented behavior. The only measured recovery count here is the current Button’s three Tabs.

The [revised protocol](https://github.com/qntx/ui/issues/66#issuecomment-8083668381) tests whether clearer feedback inside Button as it returns to ready helps people retry sooner. Keep the dialog, keyboard input, content and surrounding error cue identical. Both sides show “Validierung fehlgeschlagen. Bitte erneut versuchen.” above the actions after the same 1,200 ms service. The 400 ms case belongs only to the separate functional control in #67.

Measure `timeToRetryMs` from the first visible rejection to the first correct intentional Save reactivation. The reactivation is the retry and does not count as a recovery action. Exclude both service waits. Subtract candidate time from the strongest applicable reference time in each pair. Half a second is the chosen minimum benefit, over 40% of one service interval. Every pair in both sets must reach 500 ms. A single 499 ms improvement fails regardless of the other pairs.

The locked web control is React Aria 1.23.0 with `isPending`. Its retry time and that of other references remain unknown. #67 must establish feasibility with real interactions and confirm the strongest applicable reference before #48 can claim a win. Synthetic times only exercise the schema. Scripted delays, inconclusive trials and unrendered references cannot qualify a component.

The 2026-12-26 recapture replaces an invalid four-Tab result that included browser chrome. The fixture opens a modal, wraps Tab inside it and returns a Tab from the document body to the first field after focus drops. Both themes produced the same metrics. Before capture, the test verifies the UI and token sources, styling and lockfile against the pinned main commit. Any divergence or missed control update fails before replacement.

The current baseline does not claim a win under this protocol. The task harness at `tests/visual/comparison/main.jsx` renders the locked dialog with the current `Button`, and `tests/visual/comparison.spec.ts` drives it in the pinned Playwright container at the locked settings (`375x812`, `de-DE`, default motion), recording raw focus, keyboard, target, cancellation, announcement, long-text and press-feedback measurements into [`evidence/comparisons/button-observations.json`](../../evidence/comparisons/button-observations.json). Every observation below is measured by that harness, which asserts the recorded facts on every run; a behavior change fails the suite until the evidence is regenerated. Rendered comparator implementations, independent repeat and blind visual review are future candidate evidence, not evidence in this study.

## Comparator positions measured from primary sources

| Comparator or rule                                            | Evidence   | Strongest relevant result                                                                                                                                        | Use in this study                               |
| ------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| React Aria Components Button 1.23.0                           | documented | pending buttons remain focusable, block repeat activation, announce pending state, and press handling dispatches only for release inside with cancellation edges | strongest web behavior reference                |
| Base UI Button 1.9.0                                          | documented | `focusableWhenDisabled` plus explicit `aria-labelledby`; descendant text changes alone are unreliable                                                            | pending-focus and name-continuity reference     |
| Ariakit Button 0.4.45                                         | documented | `accessibleWhenDisabled` preserves focus order with `aria-disabled`                                                                                              | alternative pending-focus design                |
| Primer React 38.50.0                                          | documented | loading sets `aria-disabled`, preserves focus, keeps the action label and adds a hidden Loading description                                                      | strong pending-focus and announcement reference |
| Carbon 1.123.0                                                | documented | an overlong label wraps to a second line rather than truncating                                                                                                  | long localized text reference                   |
| Radix Themes 3.3.0, MUI 9.6.0, Ant Design 6.7.5, HeroUI 3.2.9 | documented | styled hierarchy, density, icons, loading and state feedback                                                                                                     | visual-density and state-feedback references    |
| Tamagui 3.3.3 and React Native Paper 5.15.5                   | documented | cross-platform sizing and Material native treatments                                                                                                             | cross-platform API and geometry references      |
| Apple HIG and Material 3                                      | documented | 44 pt and 48 dp platform target guidance                                                                                                                         | native guidance, not runnable candidates        |
| React Native accessibility APIs 0.88                          | documented | `accessibilityState.busy` is the documented native busy-state channel                                                                                            | native pending-state API reference              |
| APG, WCAG 2.5.8 and WCAG 2.4.11                               | documented | keyboard, target-size and focus-visibility floors                                                                                                                | mandatory floors, not competitive wins          |

The dated machine-readable ledger, including license restrictions and uncovered cells for Polaris, PrimeVue v5, Tailwind Plus and Geist, is [`tools/comparator-ledger.ts`](../../tools/comparator-ledger.ts).

## Observed current behavior and losses

| Cell                            | Current observation                                                                                                                                                                                                                                                                | Result                                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Pending focus                   | Measured in the harness: `loading` disables the native web button, focus drops off the control when it disables, and a keyboard user needs 3 Tab presses (input, Cancel, Save) to return to the save action after the rejection. Re-pressing Enter while pending does not re-fire. | **loss:** the pending action is not focusable, so keyboard users need recovery navigation after failure. |
| Keyboard                        | Measured in the harness: Enter activates and Space retries the native `type="button"` element, no wrong control fired during the keyboard-only flow, and the typed input survived the rejected save intact.                                                                        | baseline fact; no extra qntx behavior claimed                                                            |
| Target size                     | Measured in the harness: the web save target is 286×72 px because the long German label wraps and grows the pill. The loss is native-only: `sm`/`md`/`lg` minimum heights are 32/36/44 units and `Button` passes no `hitSlop`.                                                     | **loss:** compact native controls do not independently meet 44 pt / 48 dp geometry.                      |
| Cancellation and press feedback | Measured in the harness: a press dragged outside does not activate, but the held-down pressed style is identical to the hover style in every computed visual property — nothing on web ever sets `data-pressed` for a control feedback press.                                      | **loss:** no engaged or cancelled press feedback before dispatch.                                        |
| Announcements                   | Measured in the harness: the observer detects an inserted status before measurement and then sees zero live-region text updates through pending, rejection and retry. The accessible name stays constant. Speech is uncovered.                                                     | **loss:** the button lacks `aria-busy` and validation produces no live text update.                      |
| Long text                       | Measured in the harness: the resting German label wraps without clipping, loading hides the text, and the cancel control does not move when the pending spinner appears.                                                                                                           | baseline fact; not a comparative win                                                                     |
| Bundle size                     | `bun run test:consumer vite` measures isolated `dist/button` at 100170 gzip bytes, matching the registry baseline.                                                                                                                                                                 | reproducible baseline fact                                                                               |

The exact adverse findings are preserved in the evidence JSON. A loss in this study never clears the component.

## Rechecked gaps from the pinned revision

| Gap                                                                                     | Status    | Evidence                                                                                                                                                           |
| --------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Web loading uses native `disabled` and cannot retain focus                              | confirmed | [`button.tsx`](../../packages/ui/src/components/button.tsx), [`pressable.web.tsx`](../../packages/ui/src/primitives/pressable.web.tsx), Chromium loading assertion |
| Web pending state is not exposed as `aria-busy` or a coordinated action-preserving name | confirmed | [`button.tsx`](../../packages/ui/src/components/button.tsx), [`spinner.web.tsx`](../../packages/ui/src/primitives/spinner.web.tsx)                                 |
| Native focus transition during loading                                                  | uncovered | implementation passes `disabled`, but no device render exists before #34/#48                                                                                       |
| Native `accessibilityState.busy` is absent                                              | confirmed | [`pressable.native.tsx`](../../packages/ui/src/primitives/pressable.native.tsx)                                                                                    |
| Web focus-ring offset hardcodes `ring-offset-card`                                      | confirmed | [`pressable.web.tsx`](../../packages/ui/src/primitives/pressable.web.tsx)                                                                                          |
| Compact native sizes lack hit slop for 44 pt / 48 dp targets                            | confirmed | [`button.tsx`](../../packages/ui/src/components/button.tsx), [`pressable.native.tsx`](../../packages/ui/src/primitives/pressable.native.tsx)                       |
| Web press feedback/cancellation is missing                                              | confirmed | identical hover/press captures listed below                                                                                                                        |
| Reported gzip size needed reproduction                                                  | resolved  | consumer build measures exactly 100170 gzip bytes                                                                                                                  |

## Alternatives and selected change

Rejected alternatives:

1. Keep native `disabled` during loading. It blocks repeat activation but causes the observed focus-recovery loss.
2. Replace the action label with only a spinner. It risks name discontinuity, ambiguous announcement and layout movement.
3. Add only native `hitSlop`. It fixes geometry but leaves focus, cancellation and announcement losses intact.

Selected direction for #48: implement a focusable pending state that blocks repeat activation in the component, exposes busy state and an action-preserving accessible name, reserves label layout, normalizes web press feedback/cancellation, and supplies platform-correct target geometry without enlarging visual bounds.

Tradeoffs:

- Aria-disabled style focusable pending controls require explicit activation guards on every input path.
- Reserving the label preserves layout but requires a clear pending indicator and state treatment.
- Hit-target expansion must not change visual density or overlap neighboring actions.

Failure cases the #48 tests must cover:

- rapid keyboard repeat during the 1200 ms pending interval;
- pointer down, drag outside and release before the service resolves;
- first validation rejection followed by a successful retry;
- long German label at 375 px width in light and dark themes;
- screen-reader announcement when pending starts, fails and resolves.

Required future tests are: web pending focus/repeat/name behavior; web drag-out cancellation and visible press feedback; native busy state and hit geometry; long-label/adjacent-action stability; and visual pending/rejection/retry states in both themes and RTL.

## Evidence and reproduction

Commands run from the repository root:

| Command                                                                    | Result                                                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `COMPARISON_WRITE_OBSERVATIONS=1 bun run test:visual --grep "Button slow"` | exit 0; task harness observations measured and asserted in the pinned container |
| `bun run test:visual --grep Button`                                        | exit 0; Chromium Button tests passed in the pinned Playwright container         |
| `bun run test:consumer vite`                                               | exit 0; `Button dist/button: 100170 gzip bytes (baseline 100170)`               |

Important raw captures:

- [Loading, light](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Loading-375-light.png) and [dark](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Loading-375-dark.png)
- [Sizes, light](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Sizes-375-light.png) and [dark](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Sizes-375-dark.png)
- [Wrapping, light](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Wrapping-375-light.png) and [dark](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Wrapping-375-dark.png)
- [Hover, light](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-light-meowl-ltr-default-hover-0.png), [press, light](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-light-meowl-ltr-default-press-1.png), [hover, dark](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-dark-meowl-ltr-default-hover-0.png), [press, dark](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-dark-meowl-ltr-default-press-1.png)
- [Focus, light](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-light-meowl-ltr-default-focus-2.png) and [dark](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-dark-meowl-ltr-default-focus-2.png)
- [RTL static](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-light-meowl-rtl-default-static-0.png), [largest text static](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-light-meowl-ltr-largest-static-0.png), [qntx light](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-qntx-light.png), [qntx dark](../../tests/visual/__screenshots__/gallery.spec.ts/gallery-actions-Button-Variants-375-qntx-dark.png)

The complete artifact list is in the JSON evidence record. Spinner pixels are intentionally masked in these captures because SMIL animation is nondeterministic; they therefore prove layout and disabled state, not spinner color or animation.

The press-feedback comparison can be reproduced by decoding the hover and press PNGs with `pngjs` and comparing them with `pixelmatch` at threshold 0. Both light and dark pairs have the same dimensions (328 × 116, 38048 pixels) and zero differing pixels.

## Comparison gate schema and candidate mode

[`evidence/comparisons/candidate-gate-fixtures.json`](../../evidence/comparisons/candidate-gate-fixtures.json) is an idealized schema fixture, not component evidence and not a Button acceptance. It exists so the offline gate can prove one positive schema and every required fail-closed negative class without committing a real candidate SHA or claiming a real win. The positive fixture's raw paired observations are synthetic; the gate derives the result from those observations and never trusts a declared verdict.

A real candidate proof is supplied later as a separate untracked artifact, with the trusted pull-request head supplied by the caller:

```sh
bun tools/check-comparison.ts --candidate <untracked-artifact> --trusted-head <full-sha>
```

Candidate mode rejects a missing or malformed artifact, a tracked artifact, a merge ref, a stale head, unreadable git history, a missing comparator, a lock/execution mismatch, a regression, a tie, incomplete or uncovered proof, unblinded or unswapped visual review, a missing independent repeat and an unreviewed state. A later unrelated merge of `main` does not invalidate this historical baseline because the baseline names its own pinned subject commit rather than the moving PR head.

The CLI accepts one untracked UTF-8 JSON file up to 8 MiB, including three inline PNGs. The inventory and ledger must match the trusted checkout. The component name resolves to a tracked study at that revision. Labels, implementation choice, service, platform, locale, motion and viewport must match its task exactly. External paths are never resolved from the proof.

Each paired capture records its producer, ID, timestamp, component, scenario and head. The second producer repeats all five pairs with fresh captures. Counts are nonnegative integers. Both sides must avoid accidental actions and lost input. Both sides must retain focus throughout pending and rejection and need zero recovery actions. Each pair measures latency in milliseconds from activation to visible validation feedback with the same 1,200 ms service. A value below the service duration or above the paired reference latency fails. One tie or regression fails the proof.

The reviewer scores the anonymous left frame against the right in both orders. Each record gives the two PNG SHA-256 digests, an observation and a signed score (+1 for left, −1 for right). Both must favor the candidate. The reveal identifies the old main revision, candidate head and pinned reference version. The gate checks the PNG envelope, dimensions, distinct hashes and order. The synthetic solid frames in the fixture only exercise the schema. A maintainer still needs to inspect actual pixels, verify authorship and reproduce behavior before accepting a component.

## Explicitly uncovered

- iOS rendered geometry, focus, VoiceOver and cancellation.
- Android rendered geometry, focus, TalkBack and cancellation.
- Live screen-reader speech on web.
- Spinner color and animation pixels, because visual screenshots mask the animated spinner.
- Rendered comparator implementations inside the harness; the current-implementation harness itself is measured above.
- Independent repeat, blind visual comparison and every component acceptance decision.
