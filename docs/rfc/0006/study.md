# Two ways to read a harbour survey

[Issue 76](https://github.com/qntx/ui/issues/76) · Web study, 25 December 2026. This compares screens for #58 and #30. It clears no component, native platform or gallery baseline. Remove the alternate runtime with the permanent gallery scenes and keep these observations and captures.

## Independent reproduction of the comparison table

Start with the [original pairs](../0006-design-direction.md#2-evidence) at [f7104af](https://github.com/qntx/ui/tree/f7104affb500ca0fba86b86031eae81803ea345d/docs/rfc/0006), captured for the 24 December RFC. Open both PNGs at 100%, sample from the top left at 1×, include the last painted pixel and allow one pixel at antialiased edges. Desktop is 1440 × 900 and phone web is 375 × 844. These dated images pin the sites whose release numbers are unknown. Read the middle column before looking at the interpretation. Pixel spans describe ink, never invisible targets.

| Source and region                                                                                                          | Direct observation in light and dark                                                        | Inference or RFC style reading → trial                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Linear](https://linear.app/docs) [light](linear-light.png) [dark](linear-dark.png), intake                                | Icon centres near (30,218) and (30,251), text at x50                                        | Tightest scan here. RFC reports a 32 row and Inter 14/21 at 510. A aligns separate time and subject columns but allows a preview line.            |
| [Geist](https://vercel.com/geist/button) [light](geist-light.png) [dark](geist-dark.png), middle Upload                    | Vertical run at x536 from y424 through 459, fill near #171717 / #ededed                     | 36 high. RFC reports 10 inset, radius 6 and 14/21 at 500. Keep the dark/light reversal and reserve a larger phone hit area.                       |
| [Dots](https://chatgpt.com/dots/) [light](dots-light.png) [dark](dots-dark.png), incoming reply                            | At x515 compare y415 with y505. RGB channels go 255 → 243 and 33 → 48                       | A step of just 12 or 15 separates a reply. Try grouping with whitespace alone in B. Desktop illustration only, no phone or interaction inference. |
| [T3](https://github.com/pingdotgg/t3code/pull/28842) [light](general-light.png) [dark](general-dark.png), notifications    | Section x516, labels x532, trailing toggle centred near (1124,255), painted height about 18 | Keep the label and explanation together. Give the entire line to the checkbox.                                                                    |
| [Item](https://ui.shadcn.com/docs/components/base/item) [light](phone-light.png) [dark](phone-dark.png), phone             | First specimen at x71 spans y346–432. A two-line description fits beside Action             | Let the subject determine height. Drop the nested specimen frame.                                                                                 |
| [Field](https://ui.shadcn.com/docs/components/base/field) [light](phone-form-light.png) [dark](phone-form-dark.png), phone | Checkbox at x56 spans roughly y578–593, label begins around x73                             | Small mark with a distinct label. Test the enclosing target independently.                                                                        |

**Control.** [Current rows](rows-light.png) and [actions](buttons-light.png) have RFC measurements of 52/66 for one/two lines and a 36 high medium action with radius 18 and weight 700. The [gallery](gallery-light.png) has no matched end-to-end task on this base. Completion, movement, recovery and action counts for that control are unknown. Do not substitute unrelated gallery states for paired observations.

## Interaction sources

Checked 25 December 2026. The [#66 study](https://github.com/qntx/ui/blob/f576738b5080cb2c927b3252f089f446fbc19292/docs/comparisons/button-baseline.md) supplies the pending-focus baseline and package pins. These are documented capabilities. None supplied this bilingual workflow as a runnable example.

- [Radix Themes Dialog](https://www.radix-ui.com/themes/docs/components/dialog) (3.3.0 research pin) groups a named modal, description and labelled fields. [Base UI Dialog](https://base-ui.com/react/components/dialog) (web docs 1.10.0) allows explicit final focus. Use the draft as the return point even after touch or Escape.
- [React Aria Button](https://react-aria.adobe.com/Button) (Components 1.23.0 research pin) sets the pending bar here. Preserve focus and name, announce progress, block another activation. The local live comparator is the browser's native dialog, textarea, button and checkbox shared by both layouts.
- [Apple HIG accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility) and [Material guidance in Compose](https://developer.android.com/develop/ui/compose/accessibility/api-defaults) (web editions) inform enlarged text and 44 pt / 48 dp targets. Use 48 CSS px on phone as a study choice. Units are platform-specific. The Material site itself was unavailable.
- Inspect the published originals in place. Treat Geist, product imagery and guidance as reference only. No artwork, fonts from other products, source snippets or brand chrome are licensed here by those observations. Adding comparator packages or remote assets would violate the offline fixture. No external render, animation timing, screen reader speech, real keyboard occlusion, native API or hardware latency claim.

## Locked comparison

Read the unread survey, find the revised pier, draft two lines, open Preferences, change timestamps and dismiss. Try Send twice during one pending period, observe failure and retry. The only inputs are fixed fictional text, native controls and local draft text. Reload resets the study. No account, storage, network or real delivery.

- A trades line length for context with a compact index, aligned metadata and inset editor. Seek at least one more complete message visible while editing.
- B trades index visibility for a narrower reading column and contextual tools. Seek at least one fewer wrapped line in the last response with the draft visible. Count only at equal text size. A longer line count is a loss on that measure even if the measure feels easier to read.
- Compare each matched pair separately. One fewer deliberate activation to complete or recover matters. Count select, open, change, dismiss, send and retry. Report typing, navigation and deliberate duplicate probes separately. Require all correct outcomes, one retry, zero duplicate effects, no lost text or focus, no additional recovery navigation and at most 1 CSS px displacement of Send during progress or failure. Any clipping, overlap, hidden action, missing name or serious/critical axe result blocks. Check normal text at 4.5:1 and identifying edges at 3:1.
- For blind review open the sheets before source or key. Record order, viewport, appearance, task, region and each [R2](../0005-rebuild.md#r2-the-look-is-decided-on-whole-screens-before-the-components) observation, then repeat in reverse. Check hierarchy, column alignment, separators, surfaces, icon weight, spacing and numbers. Repeat one pixel measurement and the narrow failure. A loss, tie, missing independent assessment or uncovered target cannot elect a winner. [RFC 0006 §5](../0006-design-direction.md#5-the-look-gate) still requires two independent families and maintainer inspection for scene acceptance.

## Inspect the trial

After the frozen install, open [the index](study/index.html#index) or [the reader](study/index.html#reader) locally. Start fresh for each trial. The editor accepts a newline. Preferences takes effect immediately and Done or Escape returns to the draft. The only simulated fault is the first send in a page lifetime. Both attempts take 1,200 ms of fixture time. A read-only draft locks the exact text through completion. Another activation during that interval has no effect. Opening the modal during a send leaves the status in the conversation and keeps focus in the modal.

Run `bun run test:visual --grep "direction"` with [the pinned runner](../../../tests/visual/run.ts). The [task and checks](../../../tests/visual/direction.spec.ts) serve only the study files and existing assets from disk, independently of product code. Chromium 159.0.8154.6 (Playwright 1.65.1, Linux amd64 noble, revision 1255), Inter Variable Latin 5.3.1 from the gallery and WenQuanYi Zen Hei from the image, UTC, en-US, DPR 1. No remote font, account data or clock-derived copy. Use the pinned renders for measurements. A local file viewer may substitute system fonts.

### Observations

Inspect [the full frames](study/frames) in both appearances. Read the paired contact sheets in the PR before opening the key.

<details>
<summary>Direction key and measurements</summary>

27 is A and 14 is B. Both show all three turns and both draft lines, complete the six activations (four through dismissal, then send and retry), keep Send stationary through progress and failure, and require no recovery navigation. Typing the two lines, four Tabs on the keyboard path and a duplicate Enter probe are separate. One activation changes the setting and Escape counts as dismissal. The very first activation selects the thread and focuses Reply.

| Frame, both themes | Transcript x / width | Text size / line | Lines by turn | Send top / height | Preferences        |
| ------------------ | -------------------- | ---------------- | ------------- | ----------------- | ------------------ |
| A, desktop         | 488 / 800            | 15 / 24          | 1, 1, 2       | 546 / 32          | centred 480 × 298  |
| B, desktop         | 416 / 608            | 15 / 24          | 2, 1, 2       | 583 / 32          | trailing 480 × 900 |
| A, phone           | 16 / 343             | 16 / 24          | 2, 1, 3       | 534 / 48          | centred 343 × 314  |
| B, phone           | 24 / 327             | 16 / 24          | 2, 1, 3       | 583 / 48          | bottom 375 × 360   |

Reproduce Send by scanning the right inset at x338 (red channel below 50) on the light phone frames. A spans y534–581 and B y583–630. Compare the two lines of the first phone message at a 24 px baseline interval. Labels use 14/20 at 500, times 12/16 at 500 with tabular numerals. The 24 px [Solar gear](../../../packages/ui/icons/settings-line.svg) retains its 1.5/24 stroke to stay near the RFC's 1.6 px label stroke. The adjacent text names the target. A uses 6 px rows, an 8 px field and buttons, a 12 px inset editor and a 16 px modal. B drops the inset, moves the tool next to Reply, and attaches settings to the viewport edge. Both trade Geist's 36 px height for RFC desktop medium and a larger phone target. The 18 px checkbox has a clickable label at least 52 px tall.

Using WCAG relative luminance, ink on paper is 17.93:1 light and 16.44:1 dark. Muted on selected is 6.37:1 and 7.43:1. Field edges against paper are 4.74:1 and 6.29:1. The 200% RTL probe uses an Arabic/Chinese draft and allows vertical scrolling. No animated travel is used in either motion mode.

**No preference established.** A keeps earlier notes beside the conversation and saves a desktop line, without gaining a whole turn. B keeps the last response above the phone sheet while A obscures it. B's narrower measure costs a line on the first desktop message and saves none on the last. Both hide the index on phone after selection and B also loses it on desktop. This single-thread trial has no return navigation. Neither clears the locked margins. Carry the shared draft, focus path and failed-send fixture into #58. Keep the full gallery and native decisions open.

The initial reader sheet stretched vertically. Sizing it to its content recovered the last response. The index inset overflowed the reader by 8 px until the list reserved that space. Keeping each short Chinese annotation together removed a one-character desktop wrap. As negative controls, a 400 px Send target at 375 reports `send overflows`, and removing the read-only activation guard makes the duplicate probe observe Sent instead of failure. The latter mutation is reverted. Axe checks serious and critical results on selection, editing and the open modal. Status checks verify live-region content. Spoken output remains unverified.

</details>

## Second comparison · 26 December 2026

### Locked before styling

[Issue 78](https://github.com/qntx/ui/issues/78) starts at [the merged controls](https://github.com/qntx/ui/tree/7dbf35861c6df6133abcd2570672410a38f25625/docs/rfc/0006/study). Keep the frames and measurements above. Reuse the same browser, font files, time, locale, motion settings, two viewports, themes and six activations. Keep the original task. For the second pass prepend earlier survey notes with mixed-script bylines and an unread boundary. Align the composer bottom with the viewport end when history exceeds the screen. Measure before opening Preferences with Reply focused. Count an entire byline and body within the viewport as one turn. Count wraps at 24 CSS px per line. Record the last answer again after changing the setting, before dismissal.

| Subject                              | Strongest observed control                                                                                                   | Proposed change and required outcome                                                                                                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conversation list and reading column | 27 retains a selected row at 1440 and needs just four lines for the short thread. Both show three turns and two draft lines. | Keep the row in sight while reading long history. Tighten grouping to gain at least one complete dense turn over the better count at **each** width, preserving body size, leading and legibility. |
| Preferences                          | 14 keeps the last answer above the phone sheet. Both return to Reply.                                                        | Place the layer clear of the answer and restore the same draft, selection direction and focus after Done or Escape.                                                                                |
| Reply and recovery                   | Both need six activations, zero recovery navigation, one retry and no Send movement.                                         | Keep these floors. Name the retry beside the live error. Removing one necessary activation without losing intent or safety would also qualify.                                                     |

Apply the [locked disqualifiers](#locked-comparison) to every pair. Include ordinary vertical scrolling, RTL at 200%, reduced motion, touch emulation, pointer and keyboard. Reject lost selection, obscured answers, ambiguous focus or a regression against either best result. Use the [dated region sources](#independent-reproduction-of-the-comparison-table) and [pinned interaction references](#interaction-sources) for the same dimensions only. No external implementation in that set runs the identical offline task. Comparative performance against these products remains unverified. Require separate independent and maintainer judgments in both presentation orders before selection. This trial cannot approve a component.

Before tuning, the dense control frames in [the capture directory](study/frames) show seven complete turns at 375 and eight at 1440 in **both** controls and appearances. The last three take 2/1/3 lines on phone, 1/1/2 on desktop in 27 and 2/1/2 on desktop in 14. The target is therefore eight and nine complete turns respectively. The short control probe reports an intersecting dialog rectangle for 27 on phone and a hidden selected button for 14 on desktop.
