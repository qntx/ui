# RFC 0005: the rebuild of qntx/ui

- Status: accepted
- Author: QuantX
- Date: 2026-12-23
- Baseline: qntx/ui `origin/main` `ef6a263`, qntx/social `origin/main` `f40404ce1`
- Replaces: RFC 0002 appendix F (the wave order, removed). Amends RFC 0002 D1, D7, §6, §9, §10 and §12. Where this page and an older RFC differ, this page wins.

## 1. Summary

qntx/ui becomes a design system that Meowl, the ovo desktop application and later the community can use. RFC 0002 and RFC 0003 hold the research and the component rules, and they stay. This page changes four things: the look of Meowl improves instead of being reproduced, product code leaves the library, the first catalogue holds only what a product uses, and work moves in component families that each reach the product before the next one starts.

## 2. What is wrong today

Measured on the baseline.

1. **Nothing of version 2 is built.** `packages/ui` is still the library that was extracted from Meowl: 184 value exports, of which Meowl does not import 23. One tier of colour roles, no compound parts, no recipe files, no interaction state and no open overlay in the visual tests, and no native screenshot.
2. **The old plan did not improve the product.** It asked for a Meowl brand that is pixel-identical to today and reached Meowl with better components only in the fourth release.
3. **The Meowl brand in RFC 0002 is not Meowl.** Direction C paints primary actions, segmented thumbs and selected navigation green. The product rule is black, white and gray, with the accent only on a selected or confirmed state such as a switch that is on.
4. **Product code sits in the library.** Wallet views, the Lightning opener, the tab bar, the collapsing top bar, the tab pager, the leave guard and the scroll chrome serve one application.
5. **The catalogue was too wide.** Data tables, own calendars, a menubar, a navigation menu, a density dimension and three more packages have no product that asks for them.
6. **The craft is uneven.** In the Meowl screens the floor is a heavy gray, the action rows spread small counts over the full width, secondary text and icons compete with the content, and headings, chips and lists do not share one alignment. In the reference renders of direction B the separators and the outlines of buttons are so dark that the page reads as a wireframe.

## 3. Decisions

### R1. One design language, two brands

QNTX and Meowl share one language: ink actions on achromatic neutrals, soft depth, pill controls, concentric corners, spring motion, glass only on controls that float over content. A brand is token data. Recipes and markup never branch on a brand.

|                               | QNTX                               | Meowl                                                                                         |
| ----------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------- |
| Primary action                | ink                                | ink                                                                                           |
| Accent                        | ink                                | green by default, blue or graphite by user choice; only for selected, on and confirmed states |
| Surface                       | white cards on a light gray canvas | cards floating on a floor on a phone, one surface colour on a wide screen                     |
| Radii: surface, block, nested | 20, 12, 8                          | 36, 24, 12, concentric with the 48 avatar                                                     |
| Web text                      | Inter                              | the system font, so that the first screen loads no font                                       |

Meowl keeps the identity its product rules define: the floor and the cards, the concentric radii, the line icons, and no colour as decoration. The green primary action of direction C is dropped.

### R2. The look is decided on whole screens, before the components

A component that is correct alone can still make a poor screen. The gallery gets a permanent set of **scenes**: feed, thread, profile, chat, settings, wallet and form on a phone, and a split view with navigation, list and detail on a wide screen. They use library components and static content, hold no product logic, and render in both brands and both themes. The values of the look are tuned on the scenes and then become the visual baselines. A later component that makes a scene worse is wrong, even when its own specimen passes.

Rules the look follows:

1. **Hierarchy in three steps.** Content, then author or label, then metadata. Each step differs in at least two of size, weight and colour. Metadata never has the weight of content.
2. **One left edge.** Text, chips, headings and list content in one column share the edge that the gutter defines. Optical corrections are tokens.
3. **Quiet structure.** A separator is weaker than the weakest text and is inset to the text edge. A button with a visible label needs no 3:1 outline: WCAG 1.4.11 asks for a visible boundary only where the boundary identifies the control. Empty fields, checkboxes, radios and switches keep 3:1.
4. **Light floor.** Cards separate from the floor by lightness. A shadow is for a layer that floats.
5. **Icons weigh what their text weighs.** The stroke follows the text beside it (RFC 0003 §12.6). The icons of an inactive action are lighter than the content.
6. **Rhythm on 4.** Every gap comes from the spacing scale. The space inside a group is smaller than the space between groups.
7. **Numbers do not jump.** Counts, times and amounts use tabular figures.
8. **Every state is designed.** Rest, hover, pressed, focus, selected, disabled, loading, invalid, empty and error, each with its motion from RFC 0003 and its form with Reduce Motion.

### R3. Three packages

| Package           | Holds                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------- |
| `@qntx/ui-tokens` | the token source, the brands, the generators (RFC 0002 appendix E)                        |
| `@qntx/ui`        | foundations, general components, icons, media; one entry point for each component         |
| `@qntx/ui-emoji`  | emoji data and images ([RFC 0004](0004-emoji.md)); apart because the images weigh 4.9 MiB |

`@qntx/ui-icons`, `@qntx/ui-crypto` and `@qntx/ui-patterns` are not created. Icons are one module for each glyph inside `@qntx/ui`, so an application bundles what it imports.

### R4. Code with one user lives with that user

The code moves to qntx/social in two steps, with its tests and specimens.

1. **Wallet views, now:** `AddressText`, `Amount`, `AssetMark`, `NetworkMark`, `QrCode`, `NumericKeypad`, `openLightning` and the coin logos. Nothing in the library depends on them.
2. **Application shell, after the scroll containers and overlays are rebuilt:** `TopBarScreen`, `TabPager`, the tab bar accessory and suppression, the shell gestures, the scroll chrome, the leave guard, `StreamTap` and `GlassPillButton`. Today `List`, `ScrollView`, `Sheet`, `Dialog` and `ImageViewer` read private contexts of the shell. Moving it earlier needs temporary bindings that the rebuild deletes. The rebuilt components take these relations from outside: `ScrollInset` for the clearance of a vertical scroller and `GestureBoundary` for the priority of gestures.

A module joins a shared package when a second product needs it, and not before.

The generic part stays in the library as a general component: `SettingsRow`, `InfoRow` and `NoticeRow` become `List` and `ListItem`; `Counter` and `UnreadDot` become `Badge`; `Chip` becomes `Badge` or `ToggleGroup`; `ConfirmDialog` becomes `AlertDialog`; `GrowingTextInput` becomes `TextArea`.

The library contains no product name, no protocol word, no asset address and no user-facing string. A check in `bun run check` proves it.

### R5. Two dimensions: theme and brand

The density dimension is dropped. A dense view uses `size="sm"`. Native then registers four themes instead of twelve. RFC 0002 §C.14 and `densityNames` in appendix E do not apply.

### R6. The first catalogue is what the products use

| Family                  | Components                                                                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundations             | View, Text, Pressable, ScrollView, SafeArea, Icon, Image, materials, motion, provider                                                                             |
| Surfaces and actions    | Button, IconButton, Toggle, ToggleGroup, Link, Card, List, ListItem, Avatar, AvatarGroup, Badge, Separator, Spinner, Skeleton, Progress, ProgressRing, EmptyState |
| Forms                   | Field, TextField, TextArea, SearchField, Checkbox, RadioGroup, Switch, SegmentedControl, Select, Slider, DatePicker (platform control)                            |
| Overlays and navigation | Dialog, AlertDialog, Sheet, ActionSheet, Menu, ContextMenu, Popover, Tooltip, PreviewCard, Toast, Tabs, Combobox                                                  |
| Content                 | Emoji, EmojiPicker, Video, Audio, ImageViewer, RelativeTime, LineChart, ReorderList                                                                               |

A component outside this table enters with the product screen that needs it. The rest of the RFC 0002 catalogue is work for after `1.0.0`: DataTable, own Calendar and DateRangePicker, NavigationMenu, Menubar, Breadcrumbs, Pagination, Toolbar, NumberField, OTPField, CommandMenu.

### R7. Families, not waves

A family goes through three steps, and the next family starts its product step only after the previous one finished.

1. **Pilot.** One component of the family meets every rule on web, iOS and Android.
2. **Family.** The other components follow the pilot, in slices of two to five components that share a mechanism.
3. **Product.** A prerelease on the `next` tag, one pull request in qntx/social that replaces every use and deletes the old imports, and the removal of the old components from the library.

A family is finished when the product runs it and the old code is gone. There is no compatibility layer and no period with two components for one job, except between steps 2 and 3 inside `next`.

### R8. Order

| Stage                      | Result                                                                                                                                                          | Product effect                                                                    |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| U1 Look and tokens         | three-tier tokens with the output unchanged as the proof of the refactor, then the scenes and the new values                                                    | Meowl takes the new look through tokens: colour, type, spacing, radii, separators |
| U2 Boundary and mechanism  | wallet views moved, the boundary check, one entry point for each component, recipes, conformance suite, states and overlays in the visual tests, native gallery | Meowl owns its wallet views                                                       |
| U3 Surfaces and actions    | the family, and the icons                                                                                                                                       | feed, thread, profile, settings                                                   |
| U4 Forms                   | the family                                                                                                                                                      | settings, sign-in, wallet send                                                    |
| U5 Overlays and navigation | the family                                                                                                                                                      | menus, sheets, dialogs, chat; Meowl owns its shell                                |
| U6 Content and `1.0.0`     | emoji, media, documentation pages from types                                                                                                                    | reactions, picker, viewer                                                         |

The emoji data package and the move of the wallet views do not depend on U1 and run beside it. ovo adopts the QNTX brand when its desktop interface is built; it needs U3 to U5.

`1.0.0` is cut when Meowl has shipped every family for one release and ovo runs on the QNTX brand. The documentation site (RFC 0002 D5) follows `1.0.0`; until then the gallery and the pages in `docs/` are the documentation.

## 4. Definition of done

### 4.1 A component

RFC 0002 §8, without the density items. In short: compound parts with Base UI names, one recipe file, `className`, `data-slot` and state attributes on every part on both trees, `onPress`, an accessible name that the types enforce, logical directions, and no string in the library.

### 4.2 Gates, all in `bun run check`

| Gate                 | Limit                                                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types and API report | strict, no `any`, no unexplained cast, every new export named in the pull request with its consumer                                                                     |
| Conformance suite    | every registered component passes every checkable rule; an unregistered component fails                                                                                 |
| Visual, web          | zero changed pixels without a reviewed baseline; every state and every open overlay; both brands, both themes, right-to-left, largest text                              |
| Visual, native       | iOS and Android screenshot of each changed component                                                                                                                    |
| Accessibility        | axe: zero serious or critical findings; keyboard model of the WAI-ARIA pattern tested; touch targets of 44 points on iOS and 48 on Android                              |
| Contrast             | text 4.5:1 and the APCA pairs of §C.8; 3:1 where a boundary identifies the control                                                                                      |
| Boundary             | no product word, address, string or dependency on a product; colour, radius, space and duration only from tokens                                                        |
| Size                 | an application that imports one component bundles no other; gzip of each entry point is recorded and may grow by at most 5 percent without a reason in the pull request |
| Motion               | transform and opacity only; interruptible; a Reduce Motion form                                                                                                         |
| Consumers            | the packed packages install and build in Vite, Next.js, Astro and Expo                                                                                                  |

### 4.3 The look

A machine cannot decide that a screen is good. A pull request that changes a scene or a component shows before and after for both brands and themes, and it merges after a maintainer who did not write it has compared the images with §3 R2. The comparison names each rule and its result.

### 4.4 The product step

The web suites of qntx/social pass, the changed screens were looked at on iOS, Android and in the desktop application, the first-screen size budget holds, and no import of a removed component is left.

## 5. Beside the product work

- At most two library slices are built at the same time, so that Meowl and ovo keep most of the capacity.
- The product step of a family is one short pull request. It starts when no open slice edits the same directories, and new slices there wait until it has merged.
- A product slice that needs a missing component asks for it here. It does not build a private copy.
- A new product screen uses the newest finished family.

## 6. Risks

| Risk                                                 | Answer                                                                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The new look changes every baseline of Meowl at once | U1 changes token data only; the baselines change in one pull request with the scenes as the reference    |
| Two repositories move together                       | the `next` tag and exact versions; the library removes nothing before the product step is ready to merge |
| Builders follow rules but miss taste                 | the scenes and values are fixed first; §4.3 has a separate judge                                         |
| Native screenshots are slow                          | changed components on a pull request, the full set at the end of a family                                |
| Removing exports breaks an unknown user of `0.1.0`   | `0.x` allows it; the changelog names each removal                                                        |
