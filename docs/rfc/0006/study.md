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

### Repeat the assessment

Open the anonymous PR sheets first. For each size and appearance read one complete screen at a time. Write down the first message you can read in full, the next action and the part of the last reply that survives Preferences. Inspect the same regions at 1×. Reverse the pair before looking at the key. Note any change of judgment. Record separate observations for the controls and the trial, including a loss in either order. The author knows the key and cannot supply either independent judgment.

After revealing the key, open [short](study/index.html#survey) or [dense](study/index.html?dense#survey). For the controls replace the fragment with `#index` or `#reader` and reload. Use the [same runner](#inspect-the-trial). Run `bun run test:visual --grep "direction"` and `bun run check`. The [spec](../../../tests/visual/direction.spec.ts) compares the original frames and the additional states in [frames](study/frames). Read filenames as number, viewport width, appearance, density and state. The original short pairs omit density. The three sequences named by number and send state alone show the short keyboard task in desktop light. All dense pairs include sending, failure and success at each size and appearance.

<details>
<summary>Second key, region sheets and decision</summary>

**63 is the trial.** The frozen controls are 27 and 14. The whole-screen reading task is to find the first crossing, keep the answer in sight while hiding times and resume the draft. The unread rule anchors the eye between history and the exchange. On desktop the selected pier remains in the left column while the setting opens on the right. On phone the setting opens below a short exchange and above the dense one, using the larger space clear of the answer. The change of edge between tasks is a cost to predictability.

| Reading result in both themes                        | 27       | 14       | 63        |
| ---------------------------------------------------- | -------- | -------- | --------- |
| Short turns, phone / desktop                         | 3 / 3    | 3 / 3    | 3 / 3     |
| Dense turns, phone / desktop                         | 7 / 8    | 7 / 8    | 8 / 10    |
| First complete dense byline on phone                 | 08:50    | 08:50    | 08:42     |
| First complete dense byline on desktop               | 08:42    | 08:42    | 08:24     |
| Lines in final three turns on phone                  | 2/1/3    | 2/1/3    | 2/1/3     |
| Lines in final three turns on desktop                | 1/1/2    | 2/1/2    | 1/1/2     |
| Last answer visible in phone settings, short / dense | no / no  | yes / no | yes / yes |
| Selected row visible on desktop, short / dense       | yes / no | no / no  | yes / yes |

**Region sheet · conversation.** Start at the top left of the unscaled PNG. Compare [14](study/frames/14-375-dark-dense-conversation.png), [63](study/frames/63-375-dark-dense-conversation.png), [27](study/frames/27-375-dark-dense-conversation.png), then [27](study/frames/27-375-light-dense-conversation.png), [63](study/frames/63-375-light-dense-conversation.png), [14](study/frames/14-375-light-dense-conversation.png) in light. Repeat both orders within each theme in the PR. In 63, bylines and messages start at x16. The 14/20 semibold author and 12/16 medium time share a baseline. The time column ends at x359. The 4 px intra-turn gap and 16 px between groups replace repeated rules. At 1440, inspect the [dense column](study/frames/63-1440-dark-dense-conversation.png) from x304 to x1072. The response still takes two lines at 15/24. The last English word shares the shorter second line with the Chinese annotation. The times stay tabular. The selected fill and Reading label carry selection after removing the misleading hover outline.

**Region sheet · preferences.** At 375, inspect y265–579 in [27](study/frames/27-375-light-dense-preferences.png) and y484–844 in [14](study/frames/14-375-light-dense-preferences.png). The first cuts through the final turn and the second covers it. In [63](study/frames/63-375-light-dense-preferences.png) the layer ends at y282. It leaves the unread exchange and both draft lines visible. Compare the [short bottom edge](study/frames/63-375-dark-short-preferences.png). Labels and explanations form one target, and the only ring in the layer identifies the active checkbox. At 1440 the [304 px panel](study/frames/63-1440-light-dense-preferences.png) starts at x1104, leaving 32 px beside the transcript. The dimmed index remains legible. The short desktop trial leaves that right column unused while the panel is closed.

**Region sheet · recovery.** Follow the phone action through [pending](study/frames/63-375-light-dense-sending.png), [failure](study/frames/63-375-light-dense-failure.png) and [success](study/frames/63-375-light-dense-sent.png). The muted gear and label sit opposite the ink action. The local error sits under Retry on the same trailing edge. Send keeps its bounds and the answer stays put through failure. The first draft remains exact. One Enter retries without a Tab and appends one copy. All three paths still require six activations. The trial returns focus to Reply and brings the confirmation into view after success. The first trial let it fall below the screen in dense history.

The backward selection spans offsets 4–13 in the textarea. Both Done and Escape return focus to Reply with the exact draft and backward selection at both widths. Collapsing the selection on Escape alone fails both Escape cases and leaves both Done cases green. The page owns the 1,200 ms timer and read-only draft, and completion only moves focus if the action still holds it. Reload discards every effect. A new edit clears the old failure. There is no real send. The enlarged RTL case allows the sheet and document to scroll vertically. Live-region text, focus, visible names, geometry and axe findings are browser observations. Actual speech, device keyboards, native targets and human response time remain unverified.

**Break the comparison.** Run the two `exposes` tests to see 27 intersect the answer and 14 hide the index. Use either control at its losing width as the positive case in `keeps the reply context during preference changes` to see the respective failure. Removing the read-only return in a disposable copy makes the duplicate Enter probe report “Sent” instead of “Send failed. Try again.” Restoring it preserves the first rejection. A 400 px Send width still triggers the overflow detector. The initial dense layout missed both locked counts, and retaining the field border inside focus produced two concentric edges.

**No direction selected.** The trial gains one phone turn and two desktop turns at the locked sizes. The author still reads the wide, bright outline before the last response in the dense dark desktop frame. The phone settings assessment in order 14, 63, 27 and again in order 27, 63, 14 agreed on the visible answer. The focus question remains open. Independent and maintainer assessments belong on the PR. Missing evidence or disagreement keeps [#58](https://github.com/qntx/ui/issues/58) blocked, with #30 downstream. The next experiment should compare a shorter inset editing measure against this full-width outline at the same contrast, keeping both draft lines and the retry target visible. Require the same counts and repeat the whole task before adoption.

</details>

## Third comparison · keep the answer in view

[Issue 81](https://github.com/qntx/ui/issues/81), 26 December 2026. Freeze [the merged fixture and measurements](https://github.com/qntx/ui/tree/fe60e5158d75dd82dbecb9eb2708595710e5bdfc/docs/rfc/0006) for 14, 27 and 63. Use the [same Chromium, fonts and input](#inspect-the-trial), [region sources](#independent-reproduction-of-the-comparison-table) and [interaction pins](#interaction-sources). Only these three web controls run this task. The product captures inform spacing and weight. Radix Themes 3.3.0 and Base UI 1.10.0 inform modal semantics and focus return, React Aria Components 1.23.0 pending focus. No external performance or component comparison follows from those sources.

| Task                         | Best matched result before tuning                                                                                                                                                                                             | Required result                                                                                                                                                                                 |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find 09:32 and draft a reply | 63 keeps the selected desktop row, 8/10 complete dense turns versus 7/8 in both earlier controls, three short turns, final wraps 2/1/3 and 1/1/2, two draft lines. Its 768 px field and offset outline dominate dark desktop. | Keep each floor at 16/24 and 15/24. Try a narrower desktop composer alone first. Both independent readings must find the answer first and keyboard focus immediately in both orders and themes. |
| Hide timestamps, then resume | 63 keeps the answer visible but changes edge. 27 covers the answer.                                                                                                                                                           | Zero edge changes across four histories, worst centre distance at least 48 CSS px shorter than 63, unchanged targets and actions, exact return including backward selection.                    |
| Recover the draft            | Six activations in all three, no recovery navigation or button displacement, one copy.                                                                                                                                        | Preserve these bounds and the 1,200 ms simulated wait. Name Retry in the local announcement.                                                                                                    |

### Read before revealing the key

Use the paired sheets on the pull request. Keep each width, theme, history and state fixed. On each whole screen record the first reading target, where keyboard focus is and the next action. Read the crossing, hide times, dismiss, send and recover. Record what stays visible as the sheet opens, on rejection and after retry. Reverse each pair, repeat, then compare the [regions](study/regions) at 100%. Record each [R2 rule](../0005-rebuild.md#r2-the-look-is-decided-on-whole-screens-before-the-components) separately, including disagreements. The author knows the mapping.

Run from the repository root with Bun 1.4.5 and the [pinned browser](../../../tests/visual/run.ts).

```sh
bun install --frozen-lockfile
bun run test:visual --grep "direction"
bun run check
```

For the [spec](../../../tests/visual/direction.spec.ts) use a fresh page for each case. Keep the final three messages fixed. Start with the full history and remove the first six earlier turns for the last fitting document or the first five for the next larger document. These are test inputs. The page uses measured space. Match the earlier sampling position by aligning the composer end to the viewport end for the paired reading and reach measurements. Also run the keyboard task from first paint without aligning or scrolling by hand. The [full PNGs](study/frames) use the second comparison's naming scheme. The caret is hidden for deterministic stills. Check it live when assessing focus.

<details>
<summary>Third key, measurements and limits</summary>

**42** is the [short](study/index.html#reach) and [dense](study/index.html?dense#reach) trial. Compare **63** first in one pass and **42** first in the other. Use 27 and 14 as the earlier reading controls. The 375 × 844 and 1440 × 900 captures are at 1× in en-US, UTC, both appearances. No animation runs in either motion mode.

**Reading.** All three short turns and both draft lines fit. At 375 the first complete dense turn is 08:42, with eight complete turns and final wraps 2/1/3. At 1440 it is 08:24, with ten turns and 1/1/2. That ties 63 and keeps the gains of one and two over both earlier controls. The unread break still separates the last three turns. A line fragment above the first complete byline earns nothing.

On the [short light desktop](study/frames/42-1440-light-short-conversation.png) I see the East pier heading first. I can follow the column from the last answer into the two-line draft. On [dense dark desktop](study/frames/42-1440-dark-dense-conversation.png) I still notice the solid Send action low in the column. The last author and 06:40 are easier to pick out above the shorter frame, but I cannot establish that the answer wins first attention in both orders.

The [width-only pass](study/frames/width-42-1440-dark-dense-conversation.png) ended the composer at x848 while the times ended at x1072. I rejected the detached edge and still-prominent ring. Compare [63](study/regions/63-1440-dark-dense-conversation.png) and [42](study/regions/42-1440-dark-dense-conversation.png). The 656 px column runs from x304 to x960, shared by author, content, field and actions. The 15/24 body keeps its second line with the Chinese note. The 14/20 semibold name and tabular 12/16 time share a baseline. Keep 4 px inside turns, 16 between and 20 before Reply. The pale floor, muted gear, inset rule, sticky Reading row and author weight stay as in 63. The extra 112 px of unused space on the right is a cost. The desktop 2 px ring now touches the field without an inner border. Its contrast against paper drops from 10.37 to 4.48 in light and 12.34 to 4.86 in dark. Against the field it is 4.18 and 5.12. Both clear 3:1. Immediate focus recognition is a separate human judgment.

**Preferences.** At 375, measure from the centre of the Preferences button before opening to the centre of the focused checkbox after opening. Use the Euclidean distance in CSS px. The entire label remains clickable. The first row is 65 px high, and Done and Preferences retain their 48 px targets. Results agree in both appearances.

| Earlier turns   | Document height | 63 edge and distance | 42 edge and distance |
| --------------- | --------------: | -------------------- | -------------------- |
| None            |             573 | bottom 317.80        | bottom 317.80        |
| Three, last fit |             797 | top 682.42           | bottom 281.15        |
| Four, one over  |             861 | top 740.55           | bottom 301.58        |
| Nine, dense     |            1229 | top 740.55           | bottom 301.58        |

One change of edge becomes zero. The worst reach falls **422.75 CSS px**, beyond the 48 px threshold. The short case ties. This measures geometry only. Compare the [last fit](study/frames/42-375-light-fit-preferences.png) and [one over](study/frames/42-375-light-over-preferences.png). The sheet begins at y562. The page moves just enough to leave 16 px after the answer when space runs out. The full byline and bilingual answer survive before and after changing times. With [63](study/frames/63-375-dark-dense-preferences.png) both draft lines remained visible in dense history. With [42](study/frames/42-375-dark-dense-preferences.png) the sheet takes their place. That loss of simultaneous draft context matters if the user wants to consult the draft while adjusting a setting. At 1440 the panel still starts at x1104 with the list and answer clear.

The dialog owns focus while open. Done in light and Escape in dark restore the same answer rectangle, Reply, exact draft and backward selection at offsets 4–13. At **375 × 844**, 200% RTL and reduced motion, the first bottom sheet pushed the byline to y−94. Reserving the measured answer height and a 16 px gap now keeps the whole article above the scrolling sheet. At **375 × 480**, 200% RTL with a mixed-script draft and reduced motion, only the end of the answer fits. Both checkboxes and Done remain reachable by scrolling and Tab. Dismissal restores the anchor. No full-visibility claim at this size.

**Recovery.** Compare the [old](study/regions/63-375-dark-dense-failure.png) and [new](study/regions/42-375-dark-dense-failure.png) action. The ordinary six activations remain select, open, toggle, dismiss, send and retry. Typing, Tabs and duplicate Enter probes are separate. In the just-over keyboard case [63 clips one pixel](study/frames/63-375-light-over-failure.png) of the 16 px status line at y845. Continue past that loss. The [fit](study/frames/42-375-dark-fit-conversation.png) and [one-over](study/frames/42-375-dark-over-conversation.png) conversation frames and [one-over success](study/frames/42-375-dark-over-sent.png) match byte for byte in both themes. Both layouts check the same six PNGs under 42. Record each as a tie. [42 reserves the line](study/frames/42-375-light-over-failure.png) when the thread opens. The read-only draft, answer and action stay put through pending and failure. The status names Retry. A second Enter within either pending period cannot dispatch another send. One deliberate retry needs no recovery Tab. [Sent](study/frames/42-375-light-over-sent.png) is in view, the exact draft including its newline appears once, and focus returns to the empty field. The simulated timer belongs to this page only. Keyboard, pointer and emulated touch use the same native controls.

**Near the scroll boundary.** Scroll up 32 px from the [phone](study/frames/42-375-light-near-end-failure.png) document end or 48 px on [desktop](study/frames/42-1440-light-near-end-failure.png), change timestamps, press Escape, Tab twice and send. On phone the old status occupied y844–860. When the line would be below the viewport, pending and error text now share the space between the controls. This costs a second line on phone. Neither the button nor the answer moves.

**Focus during retry.** In dense history press Shift+Tab while Retry is pending. Previously the confirmation fell below the viewport at both widths. Test all three orders at each width with the same clock. Leave focus on Preferences, open and dismiss before completion, or dismiss after completion. In the first case Preferences keeps focus. In the other two the dialog owns focus until dismissal and the editor regains it. Completion under the dialog defers the scroll until after the anchor is restored. All six cases end with visible focus, visible Sent, an empty editor and one exact copy.

**Counterexamples.** The tests expose the covered phone answer in 27, missing desktop list in 14, edge change and clipped rejection in 63. Leaving 42 at the bottom without moving the reading position made the dense answer intersection check fail. Removing the outline returned `none` instead of `solid`. Hiding overflow in the small dialog failed the scroll check. Putting the fragment on the hidden main skipped the unread thread on the first Tab. Retaining the old error omitted Retry. Removing the read-only guard produced Sent on the first attempt. Restore each change separately before repeating. The checks use browser geometry, exact text, focus, live-region semantics and axe. They do not measure speech, a device keyboard, human speed, native rendering or product API fit.

**No selection.** The reach gain is reproducible. Draft context during dense settings and the lower-contrast focus treatment need explicit assessment. A loss, tie, missing independent repeat or disagreement leaves [#58](https://github.com/qntx/ui/issues/58) blocked and #30 downstream. The next comparison should test a shorter sheet with the two-line draft still visible above it, keeping complete labels, keyboard focus, the answer and the same touch targets. No component or platform is approved.

</details>

<details>
<summary>Reproduce the 1× regions from the full captures</summary>

From the repository root, copy the same source pixels without scaling. The phone sheet crop follows the opening edge.

```sh
cd docs/rfc/0006/study && mkdir -p regions && bun -e 'import { PNG } from "pngjs";
import { readFileSync, writeFileSync } from "node:fs";
for (const id of [63, 42]) {
  for (const theme of ["light", "dark"]) {
    for (const size of ["short", "dense"]) {
      const short = size === "short";
      function region(width, state, x, y, w, h) {
        const name = [id, width, theme, size, state].join("-");
        const source = PNG.sync.read(readFileSync("frames/" + name + ".png"));
        const crop = new PNG({ width: w, height: h });
        PNG.bitblt(source, crop, x, y, w, h, 0, 0);
        writeFileSync("regions/" + name + ".png", PNG.sync.write(crop));
      }
      region(1440, "conversation", 288, short ? 240 : 620, 800, 280);
      region(375, "preferences", 0, short || id === 42 ? 450 : 0, 375, 394);
      region(375, "failure", 0, short ? 360 : 620, 375, 224);
      region(1440, "failure", 288, short ? 320 : 700, 800, 200);
    }
  }
}'
```

</details>
