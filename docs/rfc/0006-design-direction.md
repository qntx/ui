# RFC 0006: design direction

> **Partly replaced on 2026-12-28.** [RFC 0008](0008-product-led-look.md) replaces D2 to D4, the values of §3 and §§4 to 6. The public theme API in §3 stays.

- Status: accepted in [#55](https://github.com/qntx/ui/issues/55)
- Author: QuantX
- Date: 2026-12-24
- Baseline: qntx/ui `b83d16e`
- Amends [RFC 0005](0005-rebuild.md) R1, R5, R8 and §4.3. Replaces the brand and density matrix of [RFC 0002](0002-design-system-v2.md), its Web ≥ 640 px type column, separator floor, invalid edge and list-item selection indicator. [RFC 0003](0003-motion-interaction.md) still governs movement and optical corrections.

## 1. Decisions

1. **D1.** Ship one neutral default and a public theme API. A product owns its brand. Meowl moves to qntx/social. Any ovo theme lives in qntx/bot. Delete the product data and all references to it in the library. No aliases.
2. **D2.** Use ink on achromatic surfaces. Keep the edges below the text. Reserve colour for meaning. Fit controls into a desktop window.
3. **D3.** Design seven workbench screens in light and dark before the component families.
4. **D4.** Compare each scene with the pinned screens at the same size and appearance, on the seven static rules and only in the regions §4 assigns. At least two independent reviewers must each put it at least level with the references there under §5. States and motion pass or fail against RFC 0002 §C.11 and RFC 0003.

## 2. Evidence

![T3 Code shell in light mode](0006/t3-light.png)

![T3 Code shell in dark mode](0006/t3-dark.png)

### How to read the captures

The pairs below are the review inputs. Keep them fixed across rounds. Each desktop frame is 1440 × 900 at 1×. Phone frames are 375 × 844. No recolouring. Web captures use the Orca browser at 100%, with the page's own light and dark modes and the scrollbar hidden where needed. Read computed styles after fonts load. Measure boxes in CSS px. A type pair is size/line height. Icon strokes are in view-box units unless marked px. Durations are in ms.

Claude Desktop 5.11492.2 is the centre 1440 × 900 pt of the same 2560 × 1410 window, sampled at 1× from Retina. The crop excludes the account and work history. The installed Orca window also held private work. Use its public settings captures and source instead. T3 Code, Codex and Pi Roam were absent. Use the upstream screens below. T3 supplied 2× PNGs of a 1440 × 900 browser. Orca and Pi are fitted in the browser's image viewer. Codex is OpenAI's own desktop illustration in the browser guide, isolated at 1328 px wide. The public examples measure the surface shown. They cannot establish private app defaults.

### What we ship

| Gallery route                    | Light and dark                                                  | Measurement                                                                                                                                     |
| -------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                              | [light](0006/gallery-light.png) · [dark](0006/gallery-dark.png) | 0 whole scenes. The eight in #30 are still a plan. No workbench.                                                                                |
| `/settings/SettingsRow/Variants` | [light](0006/rows-light.png) · [dark](0006/rows-dark.png)       | One line 52, two lines 66. Title 17/24 at 400. Description 13/16 at 400. Inset 16, Solar icon 22 with 1.6 px stroke, gap 12. Text starts at 50. |
| Same, `?brand=qntx`              | [light](0006/alt-light.png) · [dark](0006/alt-dark.png)         | Group height 296 vs 276 at the same width. The border is #c5c5c5 on white and #4f4f4f on #151515.                                               |
| `/actions/Button`                | [light](0006/buttons-light.png) · [dark](0006/buttons-dark.png) | Small and medium are 32 and 36 high. Both use 15/20 at 700, 16 side padding and a full radius. The medium end cap is 18.                        |
| Same settings rows on a phone    | [light](0006/small-light.png) · [dark](0006/small-dark.png)     | Canvas #e7e7e7 / #000. The wide default switches to #fff / #161616.                                                                             |

The wide default uses #d9d9d9 / #323233 for both the group border and its 1 px divider. On their surfaces these are equivalent to 14.9% black and about 12% white. The alternate theme reaches 22.7% and 24.8%. Use channel distance divided by the distance to black or white. This estimates the visible step. It cannot recover the source alpha. The [default data](https://github.com/qntx/ui/blob/b83d16e/packages/ui-tokens/src/brands/meowl.ts) also gives a popover two blue-gray layers at 20% and 15% in light and a white glow in dark. The group shown here uses `xl` (16, CSS 20.38 after the continuous-corner factor). The separate card token is 36.

### Applications

| Reference                                                                                                              | Measured sample                                                                                                                                                                                                                                                                                                                                                                                                            | Gap to close                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T3 Code [light](0006/t3-light.png) · [dark](0006/t3-dark.png)                                                          | Desktop 22/600 title, 14/500 label, 14/400 body and prompt, 12/500 meta, 11/500 caption, 10/500 micro (size/weight). Canvas, muted, ink #f5f5f5, #636363, #252525 / #151515, #8a8a8a, #d4d4d4. Edge black 8% / white 20⁄255. Sidebar seam 10% / 20⁄255.                                                                                                                                                                    | A folded thread is 36 high, a three-line one 78 with the title first. Ours spends 52 on one line. Row radius 6, control 8, card 12. Our card is 24 larger. |
| Orca [settings](https://github.com/stablyai/orca/pull/79359) [light](0006/orca-light.png) · [dark](0006/orca-dark.png) | [Shell CSS](https://github.com/stablyai/orca/blob/a1c770f0b2722597d48eb75a6e6df01bb0edaf44/src/renderer/src/assets/main.css). Code 12/16, settings detail 12.5, heading 15. Sidebar, muted, ink #fafafa, #696969, #0a0a0a / #171717, #acacac, #f0f0f0. Seam #e5e5e5 / white 7%. Pill 26, pane header 24, radius 8, gap 6. Background transitions 100–150.                                                                  | Our 53 header costs 29 more than a pane header. A 16 gutter repeated between panes costs 10 more per join.                                                 |
| [Codex](https://learn.chatgpt.com/codex/browser) [light](0006/codex-light.png) · [dark](0006/codex-dark.png)           | Source figure before scaling. Browser tab 38–39 high, gap 9, radius 13. Title 14.9 at 400, code 12.3 at 400. Ink #202020 / #ececec. Dark fills #171717, #252525, #2c2c2c, white edges 8–12%. App SVG masks.                                                                                                                                                                                                                | Two type levels 2.6 apart inside one thread. Our scale jumps from 13 straight to 15 and has no 14 step. Our 53 tab takes 14–15 more.                       |
| [Claude Desktop](https://claude.com/download) [light](0006/claude-light.png) · [dark](0006/claude-dark.png)            | General settings. Selected navigation fill #e5e5e5 / #4a4a4a. Dark sidebar #191919, panel #1f1f1f. Adjacent single-line rows repeat every 53. Divider at x=600 reads #f5f5f5 / #292929, about 4% each.                                                                                                                                                                                                                     | A settings row needs no height cut here. The divider moves 10 channel levels. Ours moves 38 in light and 28 in dark.                                       |
| [Pi Roam](https://pi.dev/roam) alpha [light](0006/pi-light.png) · [dark](0006/pi-dark.png)                             | [Rail](https://github.com/badlogic/pi-mono/blob/a6f957f279b5ae6285b0e72070719d962ba17c20/apps/roam/plugins/coding/rail.module.css) and [Pi tokens 0.2.3](https://unpkg.com/@earendil-works/design-tokens@0.2.3/dist/pi/tokens.css). Niphra Sans 12/14/16, selected 500, emphasis 600. Canvas OKLCH L 99.14% / 22.27%, chroma 0. Edge alpha 10/12%. Radius 3/6/12, gaps 4/8/16. Elanor icons 20. Disclosure 300, reduced 0. | The medium rail target is 32, a phone settings target 48. Our 52 minimum spends 20 more on a desktop list.                                                 |
| [Linear Docs](https://linear.app/docs) [light](0006/linear-light.png) · [dark](0006/linear-dark.png)                   | Triage row 32, left 8, radius 8. Inter 14/21 at 510. Ink on the row #6f6e77 / #8a8f98. Page #fff / #08090a. Card edge 5% either way. Card transition 150, link 0.                                                                                                                                                                                                                                                          | A 640 column holds 20 rows against our 12. The link saves 8 at the leading edge.                                                                           |

[PR #24865](https://github.com/pingdotgg/t3code/pull/24865) shipped a switch. Four models compared fresh screens against Codex and Claude. Read titles fell to 75%. The editor rested at two lines. Lucide moved to 1.75 on a 24 grid. Radii became 4/6/8/12/16. One judge moved the same references from about 8.5 to 9.6 and reported a win despite a loss on spacing. Keep the comparison and the individual scores.

[PR #28839](https://github.com/pingdotgg/t3code/pull/28839) was open at capture. It put the seven roles in [Text](https://github.com/pingdotgg/t3code/blob/757a48166ec65846efebb694d6a47effd2677d2c/apps/web/src/components/ui/text.tsx), backed by [tokens](https://github.com/pingdotgg/t3code/blob/757a48166ec65846efebb694d6a47effd2677d2c/apps/web/src/index.css). The [row](https://github.com/pingdotgg/t3code/blob/757a48166ec65846efebb694d6a47effd2677d2c/apps/web/src/components/sidebar/SidebarThreadRow.tsx) adds height per line. Sidebar inset and gap are 8, row inset 10. Desktop buttons are 28/32 with press scale 0.97. A step enters over 180. See also the [approval](https://github.com/pingdotgg/t3code/pull/28840) ([light](0006/approval-light.png) · [dark](0006/approval-dark.png)) and [settings](https://github.com/pingdotgg/t3code/pull/28842) ([light](0006/general-light.png) · [dark](0006/general-dark.png)) layers on the same Replay fixtures.

### Diff

[GitHub PR #49](https://github.com/qntx/ui/pull/49/files) [light](0006/github-diff-light.png) · [dark](0006/github-diff-dark.png) is the merged unified diff of `docs/rfc/0005-rebuild.md` in the MIT-licensed public qntx/ui repository. It was captured signed out on 2026-12-24 at 1440 × 900, with the colour scheme set by the browser. The frame holds a hunk header, additions and removals, and no account, avatar menu or private content.

A one-line diff row is 20 high; the hunk header is 28. Code, line numbers and row signs use the `ui-monospace` stack at 12/20, 400. In light, context text is #1f2328, line numbers and hunk text #59636e, the hunk fill #ddf4ff with a #b6e3ff number gutter, the addition fill #dafbe1 with #aceebb, and the removal fill #ffebe9 with #ffcecb. Row signs inherit #1f2328. In dark, context text and row signs are #f0f6fc, line numbers and hunk text #9198a1, the hunk fill is 56/139/253 at 10% with a #0c2d6b gutter, the addition fill is 46/160/67 at 15% with 63/185/80 at 30% in the gutter, and the removal fill is 248/81/73 at 10% with the same colour at 30% in the gutter.

### Bots

The [ovo brief](https://github.com/qntx/bot/issues/266) changes what a person sees. One list entry stands for one bot. Its last message and status must fit beside its name. Select it to continue the conversation.

| Reference                                                                                                                                                                             | Measured sample                                                                                                                                                                                                                                                                                                                          | Gap to close                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Muse](https://muse.ai/blog/how-we-designed-muse) [light](0006/muse-light.png) · [dark](0006/muse-dark.png)                                                                           | The public status inset. The avatar is 84 across, the name sits directly below it and the live status line follows with a small leading glyph. The inset stays light in both page appearances.                                                                                                                                           | Avatar, name and live status read as one group. The inset gives no composer or palette evidence.                                                        |
| [Grok Bot](https://docs.grok.com/grok-bot/chat-and-collaboration) [light](0006/grok-light.png) · [dark](0006/grok-dark.png)                                                           | The live composer at the foot of the guide is 672 × 45, radius 22, two 28 buttons. Field 15/20 at 400. Fill #fff / #1f1f1f. Focused edge alpha 24% / 22%. Transitions 150 and 300.                                                                                                                                                       | Two 28 buttons take 16 less width than two medium 36 icon buttons. Reserve one action at each end.                                                      |
| [Dots](https://chatgpt.com/dots/) conversation [light](0006/dots-light.png) · [dark](0006/dots-dark.png) and list [light](0006/dots-list-light.png) · [dark](0006/dots-list-dark.png) | The desktop illustrations are 1204 × 678. Incoming bubbles move from #fff to #f3f3f3 in light and #212121 to #303030 in dark. The first three list rows show two lines each, an icon and no intervening rules.                                                                                                                           | The fill changes by 12 or 15 channel levels. Our wide divider alone moves 38 or 28. Use space and a surface step between messages.                      |
| [Orca Bots](https://github.com/stablyai/orca/pull/79561) [light](0006/orca-bots-light.png) · [dark](0006/orca-bots-dark.png)                                                          | Read the New column. Each row carries an avatar, name, preview or status and trailing time without separators. The [public bot view](https://orca.dev/bots) ([dark detail](0006/bot-view-dark.png)) has a 260 × 48 row, radius 10, a 32 avatar, gap 8, name 13/20 at 400 and preview 12/16. That detail is dark-only and scores nothing. | Our two-line row is 66 with a 22 icon and gap 12. The bot row fits an avatar 10 px wider in 18 less height. Keep the preview. Drop the child chat list. |

The installed Muse and Orca windows contained private conversations. The Muse pair shows Meta's public status example in both page appearances, and its inset stays light. Orca supplied both sidebar appearances in one comparison. Each capture shows the corresponding half at source resolution. Grok Bot was absent and the product page required verification, so use the guide's working composer. Dots is part of ChatGPT, so use OpenAI's public desktop assets. Judge only the regions §4 names. Muse shows no composer, and neither Muse nor Grok establishes a chat palette. The Dots pair judges message surfaces. `bot-view-dark` is a detail and scores nothing.

### Components and native

| Reference                                                                                                                                         | Measured sample                                                                                                                                                                                                                                                                 | Gap to close                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Vercel Geist](https://vercel.com/geist/button) [light](0006/geist-light.png) · [dark](0006/geist-dark.png)                                       | Upload heights 32/36/40, radii 6/6/8. Medium Geist 14/21 at 500, inset 10, ink fill #171717 / #ededed, hover 150.                                                                                                                                                               | Same 36 height. Our ends take 12 more radius and 6 more padding per side.                                                                                             |
| [shadcn/ui](https://ui.shadcn.com/examples/dashboard) [light](0006/shadcn-light.png) · [dark](0006/shadcn-dark.png)                               | Dashboard 32 high, Geist 14/20 at 400, gap and radius 8. Tabler 16 with 2/24 stroke. Quick Create 28 high at 500. White card, #e7e7e7 edge, dark edge white 10%. Transition 150. Search in [light](0006/palette-light.png) and [dark](0006/palette-dark.png) also uses 32 rows. | Our smallest button is 4 taller. Our 22 row glyph is 6 larger.                                                                                                        |
| [Base UI Menu](https://base-ui.com/react/components/menu) [light](0006/base-light.png) · [dark](0006/base-dark.png)                               | Song popup 220 high. Six rows at 32. Die Grotesk 14/16 at 400. Left 16. Filled 16 arrow. Square corners, opaque 1 px edges and dividers. Light shadow black 12%, offset 4/4, blur 0. Popup 100, item 0 in light.                                                                | Six of our settings rows alone take 312. Use the fast highlight. Reject the full-strength separators. Base UI supplies behaviour. These values belong to the example. |
| [Radix Themes](https://www.radix-ui.com/themes/playground) [light](0006/radix-light.png) · [dark](0006/radix-dark.png)                            | Open 32 high. System 14/20 at 500. Inset 12, gap 8, radius 4. Canvas #fff / #111113, dark panel #18191b. Button 0, popup 160 in and 100 out (RFC 0003 §3).                                                                                                                      | Our small label is 200 heavier and its end radius is 12 larger.                                                                                                       |
| [HeroUI](https://www.heroui.com/docs/react/components/button) [light](0006/hero-light.png) · [dark](0006/hero-dark.png)                           | Click me 36 high. Inter 14/20 at 500. Gap 8, padding 16, radius 24 capped at 18. Page #f5f5f5 / #060607. Docs Lucide 16 at 2/24. Transform 250, colour 100.                                                                                                                     | Same geometry as our medium pill. Label 1 smaller and 200 lighter. Our press shrinks 4% against 3% (RFC 0003 §3).                                                     |
| [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/typography) [light](0006/apple-light.png) · [dark](0006/apple-dark.png) | Default/minimum in pt. macOS 13/10, iOS 17/11. SF Symbols follow text weight. SwiftUI Toggle reached 90% in about 150 in RFC 0003 S3.                                                                                                                                           | Our shared body 15 sits 2 above macOS and 2 below iOS. Keep the native text styles and scaling of §C.2.                                                               |

Do not infer a font weight, a source alpha or a duration from a still. In particular the Claude values are pixel samples. The HIG page is a type reference. It sets no common web radius or stroke. No app art or external code enters a package.

## 3. The default

The default has one palette per appearance at all widths. The canvas holds panes. A pane has no shadow. A selected navigation row changes fill and weight, not layout. A primary action uses ink. Numbers use tabular figures. A sign, label or icon always accompanies status colour.

| Role                                         | Light                       | Dark                        |
| -------------------------------------------- | --------------------------- | --------------------------- |
| Canvas / sidebar                             | #f7f7f7                     | #111111                     |
| Surface / raised                             | #ffffff / #ffffff           | #171717 / #222222           |
| Subtle / muted fill                          | #f2f2f2 / #ededed           | #262626 / #2c2c2c           |
| Default / secondary / muted text             | #171717 / #404040 / #555555 | #f5f5f5 / #d6d6d6 / #bdbdbd |
| Decorative separator / labelled control edge | black 6% / 10%              | white 8% / 12%              |
| Identifying edge / focus ring                | #737373 / #404040           | #999999 / #d6d6d6           |
| Hover / active or selected                   | black 4% / 8%               | white 6% / 10%              |
| Primary / hover / on primary                 | #171717 / #303030 / #ffffff | #f5f5f5 / #dedede / #111111 |
| Danger text / success text / warning text    | #931c24 / #125729 / #684200 | #ffbabc / #9ee6ae / #ffda91 |
| Danger edge                                  | #b4232b                     | #ec5d5e                     |
| Danger solid / on danger                     | #b4232b / #ffffff           | #de2f39 / #ffffff           |
| Scrim                                        | black 32%                   | black 56%                   |

A navigation row at rest uses secondary text at 400. Selected, it uses the selected fill and default text at 500. The weight is the sign that does not depend on colour. Labels stay on one line, so the change never moves the layout. A row that chooses a value, such as a menu option, also shows a 16 check in its trailing slot. Unread uses a dot, never weight. This replaces the indicator of RFC 0002 §C.11 for list items.

Use `danger.edge` for the edge and icon of every invalid control on every backing; `danger.solid` is a fill only. A backing is canvas, surface, raised, subtle or muted, including the same backing under the hover or selected fill. The worst case is muted under the dark white 10% selected fill, #414141: 3.06:1 and |Lc| 31.7. White on the dark solid reaches 4.59:1 and |Lc| 75.7. Use muted for inactive icons. Accent equals primary. Diff additions and removals use success and danger text, with 8% of that colour under the line. Preserve the signs. Use the existing role derivations for other tints. No glass by default. A popup alone gets a 1 px labelled edge, then black at 6% on 0 2 4 and 10% on 0 8 24. Dark uses 24% and 32%. No spread.

The 6/8 separator sits between Claude and the T3 seam. On the surface it rounds to #f0f0f0 / #2a2a2a. This replaces the decorative APCA floor and parity rule of RFC 0002 §C.8. Test the composited line on each surface. Its contrast must be above 1 and below the edge and every text role. Web uses 1 CSS px. Native uses the platform hairline. Keep §C.8 for text and identifying controls, including the APCA pairs, 4.5:1 text and 3:1 essential edges. Focus uses a 2 px outline, offset 2. Test hover, pressed, selected and invalid backgrounds too.

| Role             | Desktop size / line | Weight | Tracking |
| ---------------- | ------------------- | ------ | -------- |
| `display`        | 40/48               | 600    | 0        |
| `title-1`        | 28/36               | 600    | 0        |
| `title-2`        | 22/28               | 600    | 0        |
| `title-3`        | 16/24               | 600    | 0        |
| `headline`       | 16/24               | 600    | 0        |
| `reading` (new)  | 15/24               | 400    | 0        |
| `body`           | 14/20               | 400    | 0        |
| `label`          | 14/20               | 500    | 0        |
| `body-sm`        | 13/18               | 400    | 0        |
| `label-sm` (new) | 13/18               | 500    | 0        |
| `code` (new)     | 13/20               | 400    | 0        |
| `footnote`       | 12/16               | 500    | 0        |
| `caption`        | 12/16               | 500    | 0        |
| `amount-hero`    | 48/56               | 700    | 0        |
| `amount-lg`      | 28/36               | 600    | 0        |
| `amount`         | 14/20               | 500    | 0        |

This table replaces the "Web ≥ 640 px" column of RFC 0002 §C.2. Phone web and native columns stay. On phone web and native, `reading` uses the `body` values, `label-sm` uses the `label` values and `code` uses the `body-sm` sizes in mono. Tracking is 0 for every desktop role because the optical axis already tightens large sizes (RFC 0003 §12.1). `body-sm` serves table cells and descriptions, `label-sm` is the compact control, and `code` is mono.

Use Inter with optical sizing and Geist Mono for code. T3 supplies the 14/12 split. Keep 15 for long reading and give it 4 more leading than today's body. Keep hints at 12 for legibility. Native follows the phone and platform columns of §C.2. Phone inputs start at 16. Let text enlarge and rows grow.

- Use 4/8/12/16/20/24/32 for gaps. Pane gap 8. Rail inset 8. Reading gutter 20. Put 8 between icon and label. Group related items at 4 and separate groups by 16.
- Use radii 4 for keycaps, 6 for rows, 8 for fields and buttons, 12 for cards and composer, 16 for floating dialogs. These follow T3 and Geist. Apply the corner rule of RFC 0003 §12.4. Only circular controls and avatars use full radius by default.
- Desktop buttons sm/md/lg are 28/32/40 high with 8/12/16 horizontal padding. Navigation and menu rows start at 32. Sessions with metadata start at 48. Settings start at 52. A pane header is 36. Preserve targets of 44 pt on iOS and 48 dp on Android.
- Keep the Solar grid. Use 16 px icons at 1.4 px stroke beside 14/400, 1.6 beside 14/500. Use 20 at 2 beside 16/600. These meet the stem ratios of RFC 0003 §12.6. A 2/24 icon rendered at 16 has a 1.33 px stroke.
- Keep RFC 0003 §§6–8. Hover 120. Keyboard focus and list highlights 0. Press from pointer down with `spatial-fast`. Anchor popups at 0.96 in, 0.98 out. No bounce. Reduce Motion removes travel, dims press to 0.7 and fades presence over 120.

### Public theme API

Choose one complete theme at build time. Export `core` with a single `theme` and the typed `ThemeTokens` from `@qntx/ui-tokens/build`. Pass `extendTokens(core, { theme, ...extra })` to the existing web, native and module emitters. Omitting `theme` selects the default. A supplied theme replaces the complete role table, fonts, accents, wide overrides, radii and shadows. Validate both appearances and all required keys. Keep additive product keys and collision checks separate. A consumer can spread the default and replace the tables it needs.

In `ThemeTokens` each font family is `{ stack, fallback }`. Both keys are required. `fallback` holds the metric overrides of the fallback face, or `null` when the stack names system fonts only. Validation rejects a missing key. It does not try to detect web fonts.

Load the generated output once at the app root. The same data must reach first paint, portals and native controls. Keep `system`, `light` and `dark` as preferences. Resolve system before rendering. Native registers only light and dark. Drop brand props, name maps, query switches and brand selectors; only brand selectors go. `data-accent` and the native accent variable stay. ThemeSync drives them from the saved preference, choosing among the `accents` of the one built theme. An unknown accent uses the theme's primary. No product import in a recipe, emitter or test fixture. A third-party theme must work from the packed packages.

## 4. Scenes

Use static local data, one fixture per task. Open `/scenes/<slug>?theme=light` or `dark` without gallery chrome. Use the same project, branch, file and line counts across screens. Start with a 256 rail, a flexible centre with a 760 reading limit and an optional 360 inspector. Use logical edges. No product shell, editor engine, repository access or model call. New families replace the corresponding composition in place.

| Slug          | What must be visible                                                                                               | Reference stems                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `bots`        | Bot list with avatar, name, status and last message. Selected bot, conversation, quiet composer and settings entry | muse, grok, dots, dots-list, orca-bots |
| `sessions`    | Two projects, collapsed and expanded, selected, unread, running and failed sessions, long title and times          | t3, linear                             |
| `thread`      | Prompt, reply, expanded command with result, collapsed tool call, code and a signed two-line diff                  | approval, codex                        |
| `composer`    | Two lines, attached file, model and permission controls, send, stop and a queued turn                              | approval, pi, geist                    |
| `diff`        | File tree, selected file, hunk header, aligned old and new numbers, additions, removals and checks                 | codex, github-diff                     |
| `preferences` | Search, groups, labelled controls, description, switch, invalid field and keyboard focus                           | general, claude, orca                  |
| `palette`     | Open over the thread, query, grouped commands, selected result, key hints and no results                           | palette, base                          |

In `bots` show only bots. Keep sessions, tools, providers, sandboxes and extensions out of the visible and accessible trees. The settings entry belongs to the selected bot. No project rail or inspector. The other six scenes test library capabilities. The product design follows in qntx/bot#266.

A reference scores only the regions in its row. Both appearances of its pair show every region listed. A region the scene needs and no reference shows is pass or fail against §3, not a relative score. Evidence is missing, and blocks, only when a listed region has no capture.

| Scene         | Stem          | Regions the reference scores                                                                                                             |
| ------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `bots`        | `muse`        | grouping of the selected bot's avatar, name and live status line; never palette or composer                                              |
| `bots`        | `grok`        | composer height, field type and end actions; never the chat palette                                                                      |
| `bots`        | `dots`        | message surfaces and spacing                                                                                                             |
| `bots`        | `dots-list`   | list rows without rules                                                                                                                  |
| `bots`        | `orca-bots`   | row height, avatar, name, preview, status and time                                                                                       |
| `sessions`    | `t3`          | session row hierarchy and spacing; repository, title, branch, status or time placement; selected card                                    |
| `sessions`    | `linear`      | group labels, row height and inset, leading icon and label alignment                                                                     |
| `thread`      | `approval`    | command header, mono command line, waiting status, approval card and actions                                                             |
| `thread`      | `codex`       | reading width beside a split pane, prompt and reply hierarchy, inline code and file links, collapsed-history row                         |
| `composer`    | `approval`    | composer field type, trailing attachment, voice and stop actions, lower branch, mode and permission controls                             |
| `composer`    | `pi`          | two-row composer proportions, prompt above, leading add action and trailing send action below                                            |
| `composer`    | `geist`       | action button heights, padding, radius and label weight                                                                                  |
| `diff`        | `codex`       | reading width beside a split pane; changed-file summary with signed counts                                                               |
| `diff`        | `github-diff` | line numbers, signs, hunk header and diff colours                                                                                        |
| `preferences` | `general`     | settings search and key hint, selected navigation row, section grouping, label and description rows, select and switch trailing controls |
| `preferences` | `claude`      | settings search, section grouping, label and description rows, textarea, trailing select and segmented controls                          |
| `preferences` | `orca`        | label and description rows, switch, segmented control and preview surface                                                                |
| `palette`     | `palette`     | query field, group label, selected result, result row height and spacing, footer action                                                  |
| `palette`     | `base`        | compact menu row height and inset, separators and floating popup edge                                                                    |

No `bots` pair shows a selected bot, so selection in that scene is pass or fail against §3. `t3` shows no thread or diff hunk, and `shadcn` shows no diff hunk, so those stems score nothing in those scenes. Radix and HeroUI are control studies. Apple sets the native type scale. They inform §3 and are not rows of this matrix.

Use the names in §2 as file stems in [0006/](0006/). Append `-light.png` or `-dark.png`. The palette pair is [light](0006/palette-light.png) · [dark](0006/palette-dark.png). Each stem in the matrix names one light and one dark file at the same size. A missing or wrong-size capture for a listed region blocks review.

Keep the split scene at 1440 × 900 against t3 and shadcn. On phones compare feed, thread, profile, chat and wallet with [Item](https://ui.shadcn.com/docs/components/base/item) ([light](0006/phone-light.png) · [dark](0006/phone-dark.png)) for row hierarchy and actions. Compare settings and form with [Field](https://ui.shadcn.com/docs/components/base/field) ([light](0006/phone-form-light.png) · [dark](0006/phone-form-dark.png)) for labels and states. Do not score a region these references cannot show; add a matched capture first if it should score. Do not compare a phone with a scaled desktop.

## 5. The look gate

1. For every changed scene and every scene using a changed component, attach before, after and each reference side by side. Match size and appearance exactly. A new scene starts with the same composition on the previous tokens. Keep the fixture fixed. Also attach our own state, motion and reduced-motion strips of RFC 0003 §11. A still cannot prove motion. No reference strip is needed.
2. At least two reviewers separate from the author work independently in fresh sessions and terminals. Each judges the same revision blind in both appearances and both presentation orders, first as a whole screen and then by region. Each records the head, scene, appearance, order, reference file after reveal, region, R2 rule, observation and relative score before seeing another verdict. Apply the [additional comparison requirements](0007-architecture.md#packed-and-visual-floors). For states and motion they record the strip, the rule of RFC 0002 §C.11 or RFC 0003, and pass or fail.
3. References score the seven static rules of RFC 0005 R2: hierarchy, alignment, structure, floor, icon weight, rhythm and numbers. Use −1 for worse, 0 for equal and +1 for better. Name the measurement behind the score. For example, record the two text starts in px. Use N/A only when the feature is absent on both sides and say why. The scores apply to the static rules only. Missing capture for a listed region blocks review.
4. States are pass or fail against RFC 0002 §C.11 and RFC 0003, using our own state, motion and reduced-motion strips. One failed state blocks. Every applicable static score from every reviewer against every reference must be at least 0. No averaging. Fix a loss or failed state and rescore the affected comparisons on the new head. An independent maintainer checks the sheets and the §4.2 gates before accepting new baselines. Store the results with the pull request. A reference refresh is a separate reviewed change.

## 6. First batch

1. [qntx/ui#57](https://github.com/qntx/ui/issues/57). Replace the built-in brands with the neutral theme and public build API. Prove it with a packed consumer.
2. [qntx/social#658](https://github.com/qntx/social/issues/658). Move the product theme to qntx/social. Compare the same screens on the old and new packages before tuning the product.
3. [qntx/ui#58](https://github.com/qntx/ui/issues/58). Add the seven workbench scenes and enforce the comparison in §5.

The product and gallery can follow the same package in parallel. Finish both before the family pilots. The old two-brand instructions in #30, #33 and #48 cease to apply when the new API lands. Keep their state coverage. #30 then covers the seven phone scenes and split only. qntx/social#636 tunes the product later.

Finish the boundary and conformance work alongside U1. Then deliver surfaces and actions, forms, overlays and navigation, in that order. Build ovo desktop once on those finished families. Content follows. See [RFC 0005 R8](0005-rebuild.md#r8-order).
