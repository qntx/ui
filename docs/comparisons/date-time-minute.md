# Can you read the minute beside the calendar?

## Read the minute before revealing the fixture

At 1×, read each unlabelled frame in full, then inspect the time and calendar at original size. Write `?` for any digit you cannot read, even if its shape suggests a likely value. Reverse the order and repeat before looking at the story. Require a complete match with the fixture. An accessible name alone cannot establish that a digit was visible.

I read A then B, then B then A. Both show one field with the date first and a calendar on the right. In both orders I read `11/15/2023` in each. Only A let me read the minute. These are the [two original frames from #74](https://github.com/qntx/ui/pull/74#issuecomment-8075607021) at 375 × 844, light, LTR, largest text and 1×. The PNGs are the 328 × 80 preview inside that viewport.

| Frame after reveal     | Time read | First loss                                     |
| ---------------------- | --------- | ---------------------------------------------- |
| [A · 704522d][frame-A] | `11:13`   | Minute readable up to the edge. No PM visible. |
| [B · 96312f7][frame-B] | `11:1?`   | The final `3` is missing before the icon.      |

The [fixed clock](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/tests/visual/gallery.spec.ts#L12-L15) is 2023-11-14 23:13:20 UTC. In both revisions and the current gallery, [Default](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/packages/ui/src/primitives/date-time-field.specimen.tsx#L12-L22) adds one day. The [local input](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/packages/ui/src/primitives/date-time-field.web.tsx#L7-L25) therefore holds `2023-11-15T23:13`, or `11:13 PM` in en-US with the runner set to UTC. A passes the minute check but loses the period. B fails the minute check even though the underlying value is complete.

[frame-A]: https://github.com/qntx/ui/blob/704522da451879c677a915534dd5913787a18a91/tests/visual/__screenshots__/gallery.spec.ts/gallery-forms-DateTimeField-Default-375-light-ltr-largest-static-0.png
[frame-B]: https://github.com/qntx/ui/blob/96312f7e56d5db12b054d789aa3aba8c9f6a89c1/tests/visual/__screenshots__/gallery.spec.ts/gallery-forms-DateTimeField-Default-375-light-ltr-largest-static-0.png

## Tab to the calendar at 375

Start each appearance and size in a fresh page on the same build. Read the full screen, then the time and calendar at 1×. Press Tab through the gallery to the field, then through its segments to the calendar button. Read it again before checking the input value. Count failure to reach the calendar, loss of the visible focus indicator or any missing digit as a loss. Keep a timeout or a missing frame unverified.

Use the [gallery runner](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/tests/visual/run.ts) and its [Playwright settings](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/tests/visual/playwright.config.ts). Run `bun install --frozen-lockfile` and `bun run test:visual --grep DateTimeField --workers=1`. The baseline suite checks the saved previews. The separate probe in the PR evidence captures the missing pairs.

Open `/forms/DateTimeField/Default?theme=light` or `?theme=dark` at 375 × 844 CSS px, 1×, LTR, en-US, UTC, reduced motion and the fixed time above. Append `&scale=largest` for [200% text](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/apps/gallery/src/text-scale-vars.ts#L3-L11). Wait for the preview, network idle and fonts. Compare rest with Tab on the same page. Hold the state and size fixed to compare appearances, or the state and appearance fixed to compare sizes.

I used Playwright 1.65.1 with Chromium headless shell 159.0.8154.6 in `mcr.microsoft.com/playwright:v1.65.1-noble` (Linux amd64). Chromium reported Inter Regular for the minute, from the [gallery’s Inter variable face](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/apps/gallery/src/index.css#L6-L13) (`@fontsource-variable/inter` 5.3.1). Computed size/line height was 16/24 px at default and 32/48 px at largest. Check the computed size as the gallery’s size switch still reads Default with the query override.

The page leads with DateTimeField, then Default and two switches above the field. Tab scrolls the top navigation horizontally but leaves the field in place. At Tab 14 the month is highlighted and the field outlined. This first stop preserves every rest reading and gap below. Press Tab six more times to reach the calendar. Its 2 px outline is intact in all four focused frames.

| Appearance | Text | State    | Time read  | Clip x | Icon gap | All digits |
| ---------- | ---- | -------- | ---------- | ------ | -------- | ---------- |
| Light      | 100% | Rest     | `11:13 PM` | 295    | 86       | Yes        |
| Light      | 100% | Calendar | `11:13 PM` | 295    | 83       | Yes        |
| Dark       | 100% | Rest     | `11:13 PM` | 295    | 86       | Yes        |
| Dark       | 100% | Calendar | `11:13 PM` | 295    | 83       | Yes        |
| Light      | 200% | Rest     | `11:1?`    | 279    | 5        | No, minute |
| Light      | 200% | Calendar | `11:13 PM` | 279    | 3        | No, date   |
| Dark       | 200% | Rest     | `11:1?`    | 279    | 5        | No, minute |
| Dark       | 200% | Calendar | `11:13 PM` | 279    | 3        | No, date   |

Clip x is the exclusive right edge of the editor from the viewport left in CSS px. The calendar button starts there. Icon gap counts blank CSS pixels from visible text to the first painted calendar pixel, including its outline when focused. In the 1× preview scan rows 21–58 for any channel differing by at least 24 from the background at (20, 40). At default the last text column is 195 and the icon starts at 282 (279 focused). At largest the pairs are 262 and 268, then 259 and 263.

### Where the minute goes

At default the full date `11/15/2023` and time fit. At largest the date still fits at rest, but the first missing digit is the final `3` of the minute. By calendar focus the time is complete at the expense of the date. The first `1` of the month is gone and only a slash fragment and `2023` remain. Changing appearance neither hides nor restores a digit.

The [web field](https://github.com/qntx/ui/blob/884720b4e1682b400e271afaa320bb07fd7e2368/packages/ui/src/primitives/date-time-field.web.tsx#L20-L34) delegates layout to a single `datetime-local` input, 296 × 48 px with 270 px inside the border and padding. Inspect Chromium’s user-agent shadow tree with the probe. The minute reports `aria-valuenow="13"` even in the failed frames. Its fields wrapper allows overflow. The first clipping ancestor is `::-webkit-datetime-edit` with `overflow-x: hidden`, starting at x = 45. At default 168 px of content fit in 250 px. At largest 314 px compete for 234 px beside the 36 px picker. The minute spans x = 268–303 at rest, crossing the cut at 279. By calendar focus the editor has scrolled 80 px and the minute spans 188–223. The stored value never changes.

### Next test for [U4 forms](https://github.com/qntx/ui/issues/69)

Reserving an icon column alone keeps the target clear but still leaves the 80 px deficit. First test reflow at the failing width with the time below the date and the picker alongside. This costs height and requires checking keyboard order and the accessible name `End time` if the native input is split. Repeat the eight readings with the same fixture. Require eight exact date and time transcriptions and zero lost focus indicators. This baseline leaves [implementation](https://github.com/qntx/ui/issues/41) open and makes no component or native selection.
