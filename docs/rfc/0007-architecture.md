# RFC 0007: package, platform and product boundaries

> **Partly replaced on 2026-12-28.** [RFC 0008](0008-product-led-look.md) replaces the adoption and dependency order, the comparison requirements and the visual rules cited under “Which rule governs”. The package, host and product boundaries and the checks before removing an export stay.

Decision checkpoint for [#86](https://github.com/qntx/ui/issues/86), 2026-12-26.
The source observations below are from [f49d8788](https://github.com/qntx/ui/tree/f49d8788e54be3e81058e05707d690f466c52c59),
also the implementation base. Run the replays at the repository root on a clean checkout
with `bun install --frozen-lockfile`. Counts describe that tree. Decisions govern the rebuild. No
component, design, performance result, consumer migration or release is approved here.

Read [entry ownership](#find-a-public-entry) for ARCH-SURFACE,
[host dependencies](#dependency-direction) for ARCH-LAYERS,
[interaction contracts](#cross-platform-decisions) for ARCH-CONTRACT and
[handoff prerequisites](#adoption-and-removal) for ARCH-ORDER.

## Find a public entry

Start with the package manifest. Its export keys and ordered conditions determine which
files a consumer can request. Follow the selected source and compare the package's
`api/*.api.md` reports via `tools/check-api.ts` for names and signatures. Then look up a
UI value in [the inventory](../../tools/component-inventory.ts) for disposition, targets,
implementation and study owners. For a helper outside it, use the responsibility groups
below. Keep the declaration with its value or defining module.

### surface_reconciliation

A component count cannot answer “who owns playback?” The gallery filters names and
the conformance registry tracks components. Even their union misses helpers. Compare
**all** named re-exports to a disjoint proposal instead. The keys under `keep` assign
responsibility to the corresponding UI subsystem. Each retains its entries until the
[removal test](#adoption-and-removal) passes. This cross-check is a snapshot, never a runtime
registry.

```sh
bun -e '
import {parseBarrel} from "./tools/check-gallery"
import {componentInventory as rows} from "./tools/component-inventory"
import {legacy, components} from "./tools/component-registry"
for (const dir of ["ui-tokens","ui-emoji","ui"]) {
  const m = await Bun.file("packages/"+dir+"/package.json").json()
  console.log(m.name,m.version,JSON.stringify(m.exports))
}
const values = [], types = []
for (const d of parseBarrel("packages/ui/src/index.ts").body) {
  if (d.type !== "ExportNamedDeclaration" || !d.source) throw Error(d.type)
  for (const s of d.specifiers) {
    const list = [d.exportKind,s.exportKind].includes("type") ? types : values
    list.push(s.exported.name ?? s.exported.value)
  }
}
const keep = {
  theme: "cn createCn useCn useTokenColor withAlpha useSystemDark resolveTheme",
  language: "useUiLocale useUiStrings defaultStrings formatCount formatDecimalSeparator formatFullTime formatList formatRelativeTime",
  navigation: "appHref backOrParent NavigationContext useNavigation useOverlayBackPress useBackPress openAppSettings openExternalUrl",
  interaction: "SurfacePressContext bindHapticsEnabled haptics useScreenReaderEnabled useReducedMotion SPRING_MOTION REVEAL_EXIT_MS",
  layout: "useGrowInPlace useBreakpoint useTopInset useViewport ColumnBoundaryContext",
  artwork: "sfSymbolOf iconNames avatarSizeClasses useBlurTarget ImageBlurContext",
  overlay: "OverlayPortalContext useOverlayOpen useOverlayPresence placeMenu toast",
  visibility: "ScreenFocusContext useScreenFocused ScreenSettledContext useScreenSettled ItemVisibilityContext useItemVisible",
  media: "playback useExclusivePlayback MEDIA_MAX_HEIGHT knownAspect rememberAspect formatMediaTime",
  time: "NowContext useNow useDebouncedValue"
}
const helpers = Object.values(keep).flatMap(group => group.split(" "))
const active = rows.filter(r => !["planned","deferred"].includes(r.disposition))
const expected = active.map(r => r.name).concat(helpers)
const diff = (a,b) => a.filter(n => !b.includes(n)).sort()
const duplicates = a => a.filter((n,i) => a.indexOf(n) !== i).sort()
const errors = {
  missing: diff(values,expected), extra: diff(expected,values),
  duplicateOwners: duplicates(expected), duplicateValues: duplicates(values),
  duplicateRows: duplicates(rows.map(r => r.name)),
  inactiveExports: rows.filter(r => !active.includes(r) && values.includes(r.name)).map(r => r.name).sort(),
  registryDelta: diff([...legacy,...Object.keys(components)],values)
}
console.log(values.length,types.length,rows.length,active.length,helpers.length,legacy.length,Object.keys(components).length)
console.log(diff(values,rows.map(r => r.name)).join(" "))
for (const group of [Object.groupBy(rows,r => r.disposition),Object.groupBy(rows.filter(r => r.disposition === "outgoing"),r => r.ownerIssue)])
  for (const [key,list] of Object.entries(group)) console.log(key,list.length)
console.log(JSON.stringify(errors))
if (Object.values(errors).some(list => list.length)) process.exit(1)
'
```

**Expected and observed.** All three manifests read `0.1.0`. Each exposes
`./package.json`. Paths below are relative to `dist/`. For paired entries, browser and
default use `web/<stem>.mjs` with `.d.mts`, react-native uses
`native/<stem>.js` with `.d.ts`. The nested types condition precedes execution.
Check the requested conditions in order, including a resolver asserting both.

| Package                                            | Runtime and declarations                                           | Separate contracts                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| [ui-tokens](../../packages/ui-tokens/package.json) | Root `index` and generation-only `./build` use `.mjs` and `.d.mts` | `./tailwind.css`, `./uniwind.css`                                                                                     |
| [ui-emoji](../../packages/ui-emoji/package.json)   | Paired root `index` and `./catalog`                                | `./assets/160/*` maps to `assets/160/*`                                                                               |
| [ui](../../packages/ui/package.json)               | Paired root `index` and `./button` (`components/button`)           | `./gallery` uses `.mjs` and `.d.mts`, `./testing/*` uses `.js` and `.d.ts`, styles are `./web.css` and `./native.css` |

The [UI barrel](../../packages/ui/src/index.ts) has 184 values, 166 explicit type
specifiers. Read the exported alias and both declaration and specifier type markers.
This is syntactic evidence for today's named re-exports. It cannot infer erased types
through unmarked aliases, resolve hosts or expand stars. Stop on a changed barrel
form and reconcile against built declarations and packed values before counting.

Of 156 rows, 34 rebuild + 25 replace + 44 outgoing + 21 foundation cover 124 values.
21 planned and 11 deferred have no runtime entry. The sorted remainder matches the 60
helpers exactly. All error lists were empty (exit 0). Delete just `playback ` from the
media group and rerun. Expected and observed exit 1, `missing: ["playback"]`. A second
owner must also fail even if the set is unchanged.

[check-inventory](../../tools/check-inventory.ts) expands the first sentences of
[R4](0005-rebuild.md#r4-code-with-one-user-lives-with-that-user) by module, including
coin logos for #31 (8) and support exports for #72 (36). Only
`ChromeBlurTargetProvider` and `useChromeBlurTarget` leave their mixed blur modules.
R6 supplies catalogue intent. The [registry](../../tools/component-registry.ts) has
96 legacy entries under a merge-base ceiling and zero migrated entries. That says
nothing about the number of components or tests. [check-conformance](../../tools/check-conformance.ts)
checks registration and required files. Specimens supply runnable states,
[check-gallery](../../tools/check-gallery.ts) checks coverage, and dated comparisons
judge outcomes. Neither a study nor a gallery exemption registers a component.
Keep interactive controls classified as controls through migration. No second list
of component rows belongs here.

## Dependency direction

### dependency_replay

From the retained value modules in `packages/ui/src/index.ts`, resolve local literal
edges in each UI tsconfig's suffix order. Print the reverse closure up to the first
shell crossing (one edge per line). Separately inspect the symbols, including
same-file reads. To test a premature deletion, run again with `DROP=pager` before
`bun` in the first command alone, hiding only the pager context from the retained graph.

```sh
bun -e '
import {existsSync} from "node:fs"
import {dirname,join} from "node:path"
import {parseBarrel} from "./tools/check-gallery"
import {moduleSpecifiersInProgram as imports} from "./tools/module-specifiers"
import {readInventorySources} from "./tools/check-inventory"
const {outgoing} = readInventorySources(".")
const root = "packages/ui/src/"
const load = file => imports(parseBarrel(root+file)).filter(r => !r.typeOnly && r.spec.startsWith("."))
const entries = load("index.ts")
const shell = name => outgoing.get(name) === "shell"
const leaving = new Set(entries.filter(r => r.names.length && r.names.every(shell)).map(r => join(r.spec)))
for (const host of ["web","ios","android"]) {
  const suffix = host === "web" ? [".web",""] : ["."+host,".native",""]
  const graph = new Set(), affected = new Set(), edges = []
  function visit(from, spec) {
    const base = join(dirname(from),spec)
    const file = suffix.flatMap(s => [base+s+".ts",base+s+".tsx"]).find(p => existsSync(root+p))
    if (!file || (process.env.DROP === "pager" && base === "gestures/pager-gesture-context"))
      throw Error(from+" -> "+base)
    if (from !== "index.ts") edges.push([from,file])
    if (leaving.has(base)) affected.add(file)
    else if (!graph.has(file)) {
      graph.add(file)
      for (const ref of load(file)) visit(file,ref.spec)
    }
  }
  for (const r of entries) if (r.names.some(n => !shell(n))) visit("index.ts",r.spec)
  let size
  do {
    size = affected.size
    for (const [a,b] of edges) if (affected.has(b)) affected.add(a)
  } while (affected.size !== size)
  console.log(host,graph.size)
  console.log(edges.filter(([,b]) => affected.has(b)).map(e => e.join(" -> ")).sort().join("\n"))
}
'
git grep -nE 'ShellGesture|PagerGesture|TopBarScroll|ChromeBlurTarget|useRegisterScrollToTop|useFloatingTabBarInset|ScrollChromeContext|TabBarAccessoryContext|SheetTitle' -- packages/ui/src ':!*.test.*' ':!*.specimen.*' ':!*.gen.*'
```

**Expected and observed.** 148 web, 147 iOS and 146 Android non-shell modules
visited, with 15, 23 and 26 edges respectively on the paths below. No unresolved
local import. The deletion run fails at
`primitives/slider.native.tsx -> gestures/pager-gesture-context`.
The ordinary boundary gate passes on the intact tree. It checks platform pairs,
package isolation and merge rules, without proving that shell removal is safe.

```mermaid
flowchart TD
    Product["Product shell and gallery"] --> Public["Public entries"]
    Public --> Features["Feature compositions"]
    Public --> Controls["Generic controls"]
    Features --> Controls
    Controls --> Services["Providers and host services"]
    Services --> Values["Tokens, types and pure transforms"]
    Controls --> Values
    Product --> Inputs["Insets and gesture priority"]
    Inputs --> Controls
```

Arrows show permitted use or supplied inputs. A product imports public paths only.
Within UI use relative owner modules, never the public barrel. No provider imports a
feature. Keep factories, hooks and effects with their owner. Tools can inspect source.
Production modules cannot depend on tools, specimens or fixtures. Gallery and testing
entries stay outside the production graph. A folder name cannot determine direction.
`primitives/audio-row.tsx` and both viewer implementations compose
`components/icon-button.{web,native}.tsx` legitimately. A folder-wide ban would break both.

### Read the host paths

Paths below are under `packages/ui/src`. Unless qualified, renderer filenames
are in `primitives/` with a `.tsx` extension. Native applies to both iOS and Android
unless split. The final column gives required exit evidence, still outstanding.

| Entry and source               | Web value path                                                                                                                      | iOS and Android value paths                                                                                                                                                                                                        | Owner and proof before retirement                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `components/button.tsx` Button | `pressable.web` onClick on a button calls onPress                                                                                   | `pressable.native` passes onPress to RNPressable or AnimatedPressable                                                                                                                                                              | #48 verifies single dispatch and cancellation. Neither tree reaches shell.                                                                       |
| Dialog                         | `dialog.web` calls useOverlayBackPress for history entries and resets TopBarScrollContext inside BaseDialog.Portal                  | `dialog.native` delegates to `sheet.native` → TrueSheet, resets that context and renders outgoing SheetTitle                                                                                                                       | #42 removes both resets and the title dependency, proves nested close and focus with no shell. `sheet.web` also resets inside BaseDialog.Portal. |
| ScrollView and List            | `scroll-view.web` (div, document for vertical flow) and `list.web` (LegendList) call useRegisterScrollToTop                         | `scroll-view.native` (Animated.ScrollView or keyboard-aware host) and `list.native` (AnimatedLegendList) register too, read and mask TopBarScrollContext, consume ScrollChromeContext, scrollChromeStep and useFloatingTabBarInset | #65 replaces registration and chrome coupling. Verify live insets, single scroll-to-top and stable anchors through prepend and keyboard changes. |
| ImageViewer                    | `image-viewer.web` → LazyLightbox → `image-viewer-impl.web` ImageViewerImpl → Lightbox, scoped portal and TopBarScrollContext reset | `image-viewer.native` → `image-viewer-impl.native` ImageViewerImpl → Modal and same reset                                                                                                                                          | #45 removes the resets. Verify viewer paging, nested menu location, back and focus outside a shell.                                              |
| Slider                         | `slider.web` BaseSlider.Root maps onValueCommitted to onValueCommit                                                                 | `slider.native` uses IosSlider → Host → UiSlider for ordinary iOS. CustomSlider handles both scrubbers and ordinary Android. Its usePanGesture block list reads ShellGestureContext and PagerGestureContext.                       | #40 removes both reads. Verify a scrub beats pager and parent pan, cancellation releases both and assistive adjustment still works.              |

Follow the less obvious edges before changing any export.

- `components/confirm-dialog-slot.*` → ConfirmDialog → Dialog. ActionSheetSlot →
  ActionSheet → Sheet. The slots load lazily on web. ContextMenu and MenuButton reach
  ActionSheet via the slot on web and directly on Android. ImageViewerImpl also reaches
  MenuButton there. #43 and #45 must retest these callers after #42.
- `platform/floating-tab-bar-inset.native.ts` reads safe area, ScrollChromeContext
  and TabBarAccessoryContext. `components/chip-row.tsx` imports ScrollView even for
  horizontal content (zero native bottom inset still calls the hook). It also imports
  ShellGestureBlocker, a web pass-through. Native `gestures/shell-gesture-blocker.native.tsx`
  calls useShellGestureBlocker → ShellGestureContext. #68 records the ChipRow
  disposition, U3 must remove its blocker dependency or retire the row with the product.
  Exercise horizontal pan inside a vertical scroller before and after #65.
- `audio.native` → AudioRow → Slider with `variant="scrubber"` reaches CustomSlider
  even on iOS. Deleting only the pager module leaves a dangling import on both hosts.
  Removing just that read would also drop pager priority while retaining shell pan.
  #45 replays seeking after #40.
- A module search alone misses retained ScreenBlurTarget in `blur-target.native`.
  It registers a focused target with ChromeBlurTargetContext from
  `blur-target-context.ts`. #73 verifies Android scope and #72 must separate that
  registration before deleting the chrome provider and hook. Prove focus switches
  and unmount cannot leave a stale target. Keep ordinary BlurTargetContext,
  useBlurTarget and the generic glass consumers.

This is a source reachability check. It includes literal lazy imports, stops at
shell-only barrel modules and conservatively follows mixed modules. It does not
evaluate branches, infer a symbol's live bindings, check computed imports, prove
tree shaking or find external clients. Audit private helpers, declarations and
downstream imports again at deletion. [#87](https://github.com/qntx/ui/issues/87)
should extend `tools/check-boundaries.ts` with the existing specifier scanner and
inventory classification. Compare direct importer and resolved shell path per host
against the merge base. Reject a new facade, a same-count swap or a reintroduced
edge. Keep shell-internal imports legal. #72 requires zero remaining crossings,
including mixed symbols, even when the incremental check passes.

## Cross-platform decisions

### decision_replay

Trace a long localized Save action inside a dialog. Start focused on Save with an
edited draft. Activate, attempt again while pending, reject, open and dismiss a
nested help layer, retry successfully and close. Repeat with the original invoker
removed. Compare the proposed transitions below with these source observations.

```sh
git grep -nE 'inactive|type="button"|disabled=|aria-label=|onPress|onDidDismiss|useOverlayBackPress|onOpenChange|onClosed' -- packages/ui/src/components/button.tsx packages/ui/src/primitives/{pressable.web,pressable.native,dialog.web,dialog.native,sheet.native}.tsx
git grep -nE 'aria-busy|\bbusy:' -- packages/ui/src/components/button.tsx packages/ui/src/primitives/pressable.{web,native}.tsx
```

**Expected and observed at the base.** Button collapses loading and disabled into
`inactive`. Web Pressable sets native button disabled and routes owned clicks to
onPress. Native passes disabled and a press callback to its host. The second search
returns 1, no busy mapping on either path. Web Dialog conditionally registers
history back via `platform/navigation.ts` and observes close. Native Dialog passes
open, onOpenChange and onClosed to Sheet. TrueSheet's onDidDismiss distinguishes
a requested close from a gesture and handles reopening during teardown.
These facts cannot prove focus, announcement, keyboard, dismissal or retry results.
[#66](https://github.com/qntx/ui/issues/66#button-outcome-ruling-for-ui-gate-and-ui-decision)
records a three-Tab loss and a documented reference expectation. Neither is a new
measurement here.

### Ownership and tradeoffs

Apply [RFC 0002 §8](0002-design-system-v2.md#8-component-conventions-definition-of-done)
with the amendments below. The last column identifies the first proof and the
failure that reopens a decision. Reject the affected change until it passes.

| Decision                                                                                                                                                                                                                           | Rejected alternative and concrete cost                                                                                                                                                                                                                             | First consumer, proof owner and reason to revisit                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep three packages. Tokens own primitives → semantic roles → component decisions, validation and deterministic generation. UI owns generic composition and rendering. Emoji owns catalogue, licensed art and platform resolution. | A fourth package, product adapter registry or plugin API adds resolution and release edges. Eager art imports charge a text-only screen for the picker.                                                                                                            | #25 and #26, `tests/consumer/run.ts` and `tools/check-notices.ts`. Fail on art in an unrelated entry or absent provenance. Reconsider a split only with a second consumer and measured isolation benefit in packed bytes.   |
| The product supplies its complete theme when overriding neutral, language, product glyphs and business rules. Follow [0006's build API](0006-design-direction.md#public-theme-api).                                                | Parallel loaders can paint different backgrounds on launch and hydration. UI copy can give a spinner the wrong language.                                                                                                                                           | Theme consumer and #48, `tests/consumer/run.ts`, `primitives/theme-sync.{web,native}.test.tsx`, #31 `tools/check-boundaries.ts`. Reject missing roles, any mismatched frame, runtime build import or embedded product copy. |
| Keep two host trees. Share intent, part names, types, token recipes and deterministic transforms. Share a transition only for identical inputs, lifetime and failure.                                                              | A universal renderer would reimplement browser form, focus and portal semantics over gesture and keyboard APIs. Independent libraries duplicate vocabulary and let the same cancellation commit on only one host. A second styling compiler doubles recipe checks. | #48 Button, `tools/check-conformance.ts` and `packages/ui/conformance`. Reject a missing part, divergent state attribute or extra activation. Extract common logic only on identical traces.                                |
| A single interactive host owns the ref, accessible role, name and feedback. Keep form actions and task state outside the control.                                                                                                  | A focusable wrapper plus inner button creates two stops. Key listeners plus native click submit twice.                                                                                                                                                             | #48, `components/button.{web,native}.test.tsx` and `tests/visual/gallery.spec.ts`. Reject an unnamed host, a second stop, a moved neighbor or any late press.                                                               |
| Preserve the editor's native text session. The task keeps the draft and validation outcome.                                                                                                                                        | Re-keying on rejection discards the selection. Submitting Enter during composition sends partial text.                                                                                                                                                             | #39 and #64, TextField and TextArea host interaction suites beside their implementations. Reject one lost composition, changed selection or unrequested submit.                                                             |
| Each open overlay owns one focus lifecycle and one effective back handler. The host stack routes only to its top.                                                                                                                  | A global close broadcast loses the parent draft. A stale completion steals focus from a reopened sheet.                                                                                                                                                            | #42, `primitives/dialog.web.test.tsx` and `primitives/sheet.native.test.tsx`. Reject two dismissals, an escaped tab or a focus jump to a dead invoker.                                                                      |
| Keep grouped rows separate from virtualization. One scrolling viewport owns vertical clearance. The product supplies measured occlusion and gesture priority.                                                                      | A fixed bar height double counts a safe area. A private pager bridge breaks a standalone slider.                                                                                                                                                                   | #63 packed row isolation in `tests/consumer/run.ts`, #65 List and ScrollView host suites, #40 Slider and #68 ChipRow disposition. Reject a bundled virtualizer in grouped rows, a moved anchor or one competing pan commit. |
| Keep Glass, GlassSurface and BlurTarget responsible for material. Use native glass only on supported controls.                                                                                                                     | A shader dependency or duplicate control tree risks blurred ink, duplicate hit targets and changed bounds.                                                                                                                                                         | #71 comparison and #73 foundations, `tests/visual/gallery.spec.ts` and #34 native gallery. Revisit on one contrast, focus, geometry or target loss. An optical experiment alone cannot ship.                                |
| Keep the public entry and its subpath on one implementation and provider graph per host.                                                                                                                                           | A barrel-wide client directive pulls pure formatting into the client. Independent bundles can give a portal a second context.                                                                                                                                      | #48 packed Button and #35 glyphs, `tools/check-api.ts`, `tools/check-dist-deps.ts` and `tests/consumer/run.ts`. Reject one mismatched declaration, lost style, duplicate identity or unrelated module.                      |

### State and event order

For fields, selection and overlays, a controlled value, checked state or open state
comes only from the caller. Request a change once and wait for its prop. A refused
change leaves the old state visible. Uncontrolled state takes its default at mount,
updates once per accepted transition and reports that next value once. Never mirror
props into local state, switch modes mid-session or fire callbacks on prop updates.
Test a changed default, refused change and remount in the owning host suite.

Button has no independent task state. The caller controls disabled and loading.
The host owns transient press, hover and focus. Disabled wins over loading, then
pressed, then hover. Focus visibility is independent. Merge caller classes last.
Give Button.Root one visible Label, keep that text in the accessible name during
loading and hide decorative slots from assistive technology. Require a name by
type for an action without visible text. Reject blank labels. Independent controls
are siblings. Forward the ref to the actual button or native focusable host.

| Proposed step           | Web                                                                                                                                                                  | iOS                                                                                                                                   | Android                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Open and activate       | Move focus inside the named dialog. Tab stays inside. Enter, Space, click or assistive activation uses one button activation. Base UI render forwards props and ref. | Focus inside the presented layer. A completed touch or VoiceOver activation gives one onPress.                                        | Focus inside the presented layer. A completed touch or TalkBack activation gives one onPress.                   |
| Block repeats           | Keep pending focus with focusableWhenDisabled and aria-busy. Suppress activation including form submission. Give keyboard focus a visible 2 px offset outline.       | Expose busy and disabled on the same named control. Cancel on drag-out, interruption or disable.                                      | Same state on the accessible node. A stolen pan or cancelled touch cannot activate.                             |
| Reject, then retry      | Clear busy, keep Save focused, announce the error. Preserve draft, DOM selection and IME composition. No recovery Tab.                                               | Keep draft, selection and marked text in the same editor session. Announce failure without resetting VoiceOver focus.                 | Preserve selection and composing span through keyboard changes. Announce failure without losing TalkBack focus. |
| Close help, then finish | Escape or history back dismisses help only. Restore its trigger inside the dialog. After successful retry close the dialog and focus its invoker.                    | Dismiss the top presentation via allowed gesture or accessibility escape. Restore help trigger, then original invoker on final close. | Route back once to the top eligible layer. Restore help trigger, then original invoker on final close.          |

Press start gives feedback. Release inside or host assistive activation checks current
eligibility, clears press and dispatches once. Explicit disable, loading, cancellation,
release outside or unmount dispatches zero. Use a non-submitting button by default.
When submitting a form, use one submit path owned by the form. Do not duplicate it
in onPress. The editor owns composition and selection, including Enter to commit IME.
The task owns the request, blocks a second dispatch immediately and permits a new
attempt only on intentional retry after rejection. Apply results only to the still
current task and draft revision. Closing or switching tasks cannot redirect a late
reply. A new mount starts at rest.

A non-dismissible top layer consumes the dismissal attempt without closing its parent.
On actual close release registration, finish teardown once and restore focus only if
that layer still owns the return. If the trigger disappeared, the task names the next
logical target (for example the next surviving row). No hidden duplicate controls.
Remove listeners, refs, handles and animations on unmount. Cancel stale callbacks
on close or reopen. Verify with a nested layer, simultaneous back and close, and
close followed by reopen before the native dismissal callback.

### Value and effect lifetimes

- **Build and launch.** In `packages/ui-tokens/src/build.ts`, use one result of
  extendTokens with core for emitTailwindCss, emitUniwindCss and emitModule. Reject
  incomplete light or dark tables before generation. Generate twice and compare
  bytes. Runtime imports values from the root. At the app root feed the same
  generated data and persisted preference to first paint and ThemeSync. Resolve
  system before display and on changes. Explicit choices remain pinned. Check web
  dataset, canvas, hydration and ScopedThemePortal together, and native Appearance,
  Uniwind, status bar, keyboard, SwiftUI scheme and Compose colours on relaunch.
  A portal inherits the caller's scope. One document or native appearance owner
  must coordinate roots sharing global settings.
- **Scrolling.** #65 ScrollInset conveys current vertical clearance in host logical
  units (CSS px, iOS pt, Android dp). The product reports shell obstruction. The
  viewport combines it with keyboard and safe area once, counting overlapping
  space once. Preserve visible item key and offset through prepends, resize and
  keyboard changes. Horizontal rows add no vertical inset. GestureBoundary gives
  a child priority against the supplied competing gestures only for the claimed
  interaction. Test a horizontal scrub inside a pager and vertical list, reversed
  RTL direction, cancellation, parent takeover and reduced motion. Keep the
  contract to those demonstrated needs.
- **Appearance.** `glass-surface.native` checks isLiquidGlassAvailable. Android blur
  requires a valid target and API 31 or later. Keep sharp foreground ink and one
  stable frame across web, supported native material, opaque high-contrast and
  reduced-transparency states. Reduce Motion removes spatial travel. Compare the
  same hit area, focus indication and text against each background.

Test the following shared effects with two roots and alternating mount order.
These are source lifetimes and failure probes, not observed isolation failures.
Keep existing ownership until a failing case demonstrates the need to change it.

| Source under UI src                                              | Authority and lifetime today                                                                                                             | First proof and counterexample                                                                                                                                              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `media/playback.ts`, `hooks/use-exclusive-playback.ts`           | Module playback arbitrates target identity, manual claim before ranked offers. Release on stop or unmount and withdraw invisible offers. | #45 `media/playback.test.ts`. A stale release from root A must not pause the newer claimant in B. Check whether cross-root preemption is intended.                          |
| `media/aspect-cache.ts`                                          | Session map by URL, up to 1,000 finite positive ratios, shared across roots. Eviction or module disposal ends reuse.                     | #45 `media/aspect-cache.test.ts`. Check remount, eviction and two sources reusing one URL. A wrong-sized first frame reopens the key or scope decision.                     |
| `platform/haptics.native.ts`                                     | One replaceable enabled reader at fire time, shared 80 ms gap. No per-root unbind. Web has no native effect.                             | #73 `platform/haptics.native.test.tsx`. Check a settings change, competing bindings and teardown. Reject feedback after disable or a reader retained from a disposed owner. |
| `primitives/overlay-portal.ts`, `primitives/overlay-presence.ts` | Viewer mount node belongs to its subtree. Presence count and subscriptions are module-wide. Unmount releases presence and subscription.  | #42 and #45 `primitives/overlay-presence.web.test.tsx` and viewer tests. Close A with B open. Reject a stale host, lost presence or focus restored across roots.            |

### Packed and visual floors

Use the packed tarballs in `tests/consumer/run.ts`. Extend the existing fixtures,
keeping the Vite Button equality assertion in `vite/src/main.tsx`. Exercise mixed
imports in one provider and read its distinctive value through the other path.
Check isolated Vite without native peers, Next server formatting beside interactive
Button, Astro CSS and asset resolution, and Expo iOS and Android exports and native
declarations. Compare each resolved file against the manifest, check ESM names
against declarations and render the imported CSS in production builds despite
tree shaking. Keep `packages/ui/scripts/client-directive.ts` selective. A native
dependency in browser output, DOM code in native, server formatting crossing the
client boundary or two instances of one context fails. Builds alone cannot prove
runtime identity on devices.

Button imports Icon → `primitives/icon.{web,native}.tsx` → resolveIcon in
`icon-spec.ts` → ICON_DATA in `generated/icons.gen.ts`. Legacy packedEntries
records **100,170 gzip bytes** including that generated module. This is a budget,
not a fresh measurement. Before and after #35 run `bun run test:consumer vite`
on matching packed production builds. Record the isolated `vite/src/button.tsx`
chunk graph and summed gzip bytes per build. Repeat glyph isolation in Expo.
Require home alone with no explore path or aggregate table, no unrelated component,
no increase beyond the existing 1.05 multiplier, and retain every other size
and first-screen limit. Explain growth in the PR. The [removal decision](#release-boundary)
for public iconNames and its declaration dependencies also requires consumer evidence.

Keep [0005 §4.2](0005-rebuild.md#42-gates-all-in-bun-run-check) and
[0006 §5](0006-design-direction.md#5-the-look-gate) in full. Check 24 CSS px web,
44 pt iOS and 48 dp Android actual non-overlapping targets, 2 px visible web focus,
text 4.5:1 and APCA pairs, identifying edges 3:1, zero serious or critical axe
findings with layers open, keyboard and actual assistive announcements. A tree
snapshot cannot establish speech. Cover light and dark, dynamic and long text,
both scripts, RTL, reduced effects, motion interruption and failure recovery.
No changed web pixels without review. Capture changed native components on both
platforms and the full family at completion.

Judge the complete task first, then full-resolution regions. Keep production,
fixed benchmark scenes and study fixtures separate. [#58](https://github.com/qntx/ui/issues/58)
owns the seven workbench scenes including the additional matched full-window Muse
pair. Keep R2's seven static rules, every assigned reference region, state and
motion strips and independent maintainer review. Record first reading target,
next action, preserved context under keyboard or layer, and recovery. Compare
short and dense content in both orders blind before revealing identities. Keep
dissent and adverse observations. A closed study cannot select a direction.

For every component apply [#66](https://github.com/qntx/ui/issues/66) and its
family study. Lock the task, versions, licences, content, state, viewport, locale,
appearance, platform, input, noise bound and meaningful margin before measurement.
Compare to the strongest applicable reference on each dimension. Require every
floor, no material loss, a reproducible meaningful win on at least one outcome,
favourable independent judgments and an independent repeat. No averaging. A tie
on the intended win, dissent, uncovered target or stale head blocks selection.
Bind raw evidence, counterexamples and independent verification to the actual PR
head. Recheck on every revision.

For Button, [#66](https://github.com/qntx/ui/issues/66#button-outcome-ruling-for-ui-gate-and-ui-decision)
owns the comparison checker, baseline and outcome ruling.
[#67](https://github.com/qntx/ui/issues/67) validates the protocol.
Only [#48](https://github.com/qntx/ui/issues/48) can prove the candidate.
Apply the linked criteria in full. These source replays establish no visual,
device or timing outcome.

### Reference assessment

Consulted 2026-12-26. Versions identify the repository integration where the page
is rolling. These are design inputs, separate from measured evidence.

- [React Native platform code](https://reactnative.dev/docs/platform-specific-code)
  (0.88.1 here) supports host files and local platform branches. [Metro exports](https://metrobundler.dev/docs/package-exports/)
  (0.88.1 here, default since 0.82) resolves a matched target without suffix probing.
  Publish explicit host targets and test them separately from source resolution.
- [React 19.3 client boundaries](https://react.dev/reference/rsc/use-client)
  include transitive dependencies. Mark the interactive leaf. [Base UI composition](https://base-ui.com/react/handbook/composition)
  (1.9.0 here) depends on forwarding props and refs. Check the composed DOM node.
- [WAI APG modal dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
  (living pattern) informs keyboard containment and logical focus return. Native
  announcements still require host evidence.
- [DTCG Format 2025.10](https://www.designtokens.org/tr/2025.10/format/) distinguishes
  typed values, groups and references. Preserve those distinctions in the typed
  source. No additional interchange parser is needed for the existing emitters.

## Adoption and removal

### handoff_replay

Read the current [GitHub dependencies](https://github.com/qntx/ui/issues/86),
then compare the package versions, inventory owners and required targets. The
first query reports direct blockers, including closed ones. Use the repository
name as well as the issue number. Stop on unavailable data.

```sh
blockers() {
  repo=$1
  shift
  for n in "$@"; do
    printf '%s#%s ' "$repo" "$n"
    gh api "repos/qntx/$repo/issues/$n/dependencies/blocked_by" --jq 'map((.repository_url|split("/")|last)+"#"+(.number|tostring)+" "+.state) |join(", ")' || exit 1
  done
}
blockers ui 86 87 85 79 34 66 58 67 68 69 70 71 73 48 51 35 31 36 37 38 63 39 40 41 64 42 43 44 65 45 72 25 26 46 30
blockers social 635 636 637 638 639 640 641 658 708
bun -e '
import {componentInventory as rows} from "./tools/component-inventory"
for (const dir of ["ui-tokens","ui-emoji","ui"]) {
  const m = await Bun.file("packages/"+dir+"/package.json").json()
  console.log(m.name,m.version,m.dependencies?.["@qntx/ui-tokens"])
}
for (const [owner,list] of Object.entries(Object.groupBy(rows,r => r.ownerIssue)))
  console.log(owner,list.map(r => r.name).sort().join(" "))
const button = rows.find(r => r.name === "Button")
const coverage = ["web","ios"]
console.log("uncovered",button.platforms.filter(p => !coverage.includes(p)))
import {readInventorySources,validateInventory} from "./tools/check-inventory"
const source = readInventorySources(".")
const catalogue = {...source,r6:new Set([...source.r6,"ListGroup"])}
const planned = [...rows,{...rows.find(r => r.name === "ListItem"),name:"ListGroup"}]
for (const [input,items] of [[source,planned],[catalogue,rows],[catalogue,planned]])
  console.log(validateInventory(input,items))
'
git grep -n 'PagerGestureContext' -- packages/ui/src/primitives/slider.native.tsx
test "$(git rev-parse HEAD)" = "$(git rev-parse HEAD^)"
```

**Expected and observed, 2026-12-26.** All manifests agree on 0.1.0 and UI pins
tokens exactly. The graph includes #42 before #41, #45 before #72 and #35
before social#637. The owner listing includes ListItem under #63 and List under
#65, with no ListGroup yet. Using ListItem’s ownership and targets for a planned
ListGroup, the row alone produces orphan and missing R6 source errors. R6 alone
reports an omitted inventory entry. Both together yield no errors.

Three independent negative controls reject handoff.

1. Try to retire the pager while Slider remains. The grep finds its import and
   use. The [deletion replay](#dependency-direction) fails. #72 stays blocked.
2. Offer only web and iOS evidence for Button. The missing target is Android.
   #66 must reject that record even when existing results are favourable.
3. Substitute approval on the parent revision for the current head. The final
   comparison exits 1. Compare the trusted PR head to the actual reviewed and
   measured revisions at acceptance. A matching patch or a merge ref cannot
   stand in for that head.

These are read-only counterexamples. No live consumer removal or candidate
validator was run. On rejection preserve the installed versions, lockfile,
imports and earlier evidence. Recheck the failed requirement on the new head.

### Which rule governs

| Earlier rule or ambiguity                                                            | Current authority                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [0002](0002-design-system-v2.md) D1, D7, §6 and §8 permutations, older visual values | [0005](0005-rebuild.md) R1, R3 and R5 plus [0006](0006-design-direction.md) D1–D4 and §§3–5 govern neutral theme, package count, wide typography, separators, invalid edges, selection and review. Keep §8 conventions except brand and density permutations.                                                                   |
| 0002 D4 and §§9–12 tiers, adoption and stable cut                                    | R4, R6–R8 and §4 govern actual scope, lifecycle and release. Deferred controls wait for demand after 1.0. Keep type-derived pages, lifecycle badges and breaking-change notes. Tier completion alone never triggers release.                                                                                                    |
| [0003](0003-motion-interaction.md) §§5–12                                            | Keep interaction, motion budgets, reduced effects and optical corrections. Bind roles to the selected theme. #71 studies Entrance and Reveal, #73 verifies foundations.                                                                                                                                                         |
| [0004](0004-emoji.md) §§3–9 package list and waves                                   | R3 and R7 replace extra packages and waves. Keep data separate from UI rendering, product protocol, recents and reactions. The feature-only optional peer and dedicated entries are a design for #25 and #26, absent from today's UI manifest. Prove isolation before exposing them and reconcile the root-based checker there. |
| R4 row replacement and R6's ambiguous List                                           | #63 owns semantic ListGroup and ListItem. #65 alone owns virtualized List and ScrollView in U5. [#68](https://github.com/qntx/ui/issues/68) studies ListGroup. [#63](https://github.com/qntx/ui/issues/63) owns its coordinated R6 and inventory addition before export.                                                        |
| Earlier visual judge wording and historical captures                                 | #58 governs scene review under 0006 §5. Keep source captures and scores as dated evidence. #66 and #67 retain all component-specific requirements. #85 is research until a separate decision selects a direction.                                                                                                               |

### Dependency order and shared files

This is a reading of prerequisites, not a second schedule. Check live blockers
and the issue contract before starting work. A planning stub cannot start a build.
A prerequisite implementation can precede its family's **product** step.

| Handoff                  | Owner and dependency order at the audit                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundations and evidence | #79 landed before this decision. #86 → #87. #34 native gallery, #66 comparison and #85 study can proceed independently. #66 → #68 surfaces, #69 forms, #70 overlays and scrollers, #71 content and foundations. #71 and #87 → #73 infrastructure evidence.                                                                                                                               |
| Whole screens and pilot  | #57 theme and the earlier studies precede #58. Require #86 and selection after #85. #58 and #34 → #30 phone and split scenes. #34, #58 and #66 → #67. With #32, #33 and #55 landed, #48 also requires #87 and [social#658](https://github.com/qntx/social/issues/658).                                                                                                                   |
| Wallet and U3            | [social#635](https://github.com/qntx/social/issues/635), [social#640](https://github.com/qntx/social/issues/640) and #86 → #31 wallet removal. #30, #32, #48 and #31 → #35 glyph split → #51 optical work. #48 and #68 feed #37 surfaces, #38 identity and status, #63 rows and #36 actions. #36 also needs #51 and #67. Resolve Chip and ChipRow disposition in #68 before U3 adoption. |
| U4                       | #48 and #69 → #39 fields → #40 choices and #64 editors. #41 selection and date also need #42 dialogs. Build that overlay prerequisite early.                                                                                                                                                                                                                                             |
| U5 and shell             | #48 and #70 → #42 → #43 menus → #44 toast, tabs and combobox. #48 and #70 → #65 scrollers. #42 and #71 → #45 media before shell retirement. #40, #42, #45, #65 and [social#641](https://github.com/qntx/social/issues/641) must all precede #72.                                                                                                                                         |
| U6 and stable cut        | #35 and #71 → #25 emoji → #26 picker with #39 and #40. #46 pages and release requires #26, #45, #67, #71, #72, #73, [social#639](https://github.com/qntx/social/issues/639) and [social#708](https://github.com/qntx/social/issues/708). Require one shipped Meowl release of every family and ovo running the finished library.                                                         |

Product adoption follows [social#636](https://github.com/qntx/social/issues/636)
(tokens after #30 and social#658) → [social#637](https://github.com/qntx/social/issues/637)
(U3 after #35, #36, #37, #38 and #63) → [social#638](https://github.com/qntx/social/issues/638)
(U4 after #39, #40, #41 and #64) → [social#639](https://github.com/qntx/social/issues/639)
(U5 after #42, #43 and #44). Then social#641 takes the shell after #44 and #65.
U6 adoption in social#708 requires social#639, social#641, #26 and #45.
The wallet handoff runs separately, social#635 before social#640.

#68 may update U3 study metadata but cannot edit R6. If its comparison checker
requires the planned ListGroup row to run the study, stop before #68 and obtain
a scope decision for the paired prerequisite. Waiting for #63 would create a
cycle because #63 depends on #68. Otherwise #63 adds both inputs together, then
changes the planned row to rebuild when exporting. Keep virtualized List intact.

Serialize edits by fact. #58 owns the reference map and scene fixtures after
this RFC. #30 extends the gallery after that. #66 owns the comparison schema
and lint entry, #67 the Button protocol, family studies their own inventory
metadata and evidence. #87 owns shell-edge checks and #31 the product rules
in the same boundary checker. #73 owns infrastructure classification, #48
the first registered control. For each implementation the inventory owner
updates barrel, manifest, registry, specimens, consumer fixture, docs and
changelog together. Merge main, keep
both sets of entries, regenerate API reports, gallery and other generated
outputs from source and repeat the checks. Freeze competing directory edits
during each product handoff.

### Release boundary

**Blocked removal in [#35](https://github.com/qntx/ui/issues/35).** It removes
string lookup and iconNames, excludes product edits and blocks social#637.
That downstream merge cannot be a prerequisite for #35. First recount consumers.
For a surviving caller, a separately authorized product change can rehearse
direct glyph imports against the candidate tarballs, regenerate tab images and
prove zero stale uses on its tested revision. That proves packed migration only.
The installed consumer still depends on the old API until its adoption merges.
Keep #35 blocked in that case until the owners settle an earlier consumer
handoff and removal order on GitHub. Do not reverse the dependency, infer
adoption from a fixture or retain compatibility exports.

1. Follow R7 in product order U3 → U4 → U5 → U6. Prove a pilot on all three
   hosts before expanding its family. Stop for any missing comparison, failed
   gate, packed mismatch or unresolved consumer. Recount actual imports,
   including aliases, subpaths, re-exports, declarations and lazy consumers
   at each known product revision. Historical usage counts do not authorize
   deletion.
2. Validate packed files before any publication. Preserve each consumer's
   previous exact package versions, manifests, lockfile and matching source
   revision. [Publishing](../publish.md) owns release validation and approval.
   Lockstep versions alone do not prove publication. Tokens precede UI. Emoji
   joins release only with explicit publication approval and packed evidence.
3. For an authorized prerelease install the exact approved `X.Y.Z-next.N`
   versions, including the matching token dependency. Never rely on the moving
   tag for reproducibility. Migrate every use in one consumer PR, including
   tests and specimens. Replace old calls directly, without aliases, dual
   implementations or an intermediate private bridge. Verify the frozen
   install, web suites, desktop, iOS and Android tasks, accessibility,
   first-screen budget and failure recovery.
4. Remove only after verified adoption and zero remaining imports. Require
   a negative removed-import fixture and positive packed builds in
   `tests/consumer/run.ts`, current API reports and a migration note.
   For failure after install restore the previous consumer revision, exact
   manifests and lockfile together, install frozen and repeat its checks.
   Do not republish or mutate an existing version. Any corrective release
   requires separate approval.

### Repository verification

Run after the four replays. On a clean install first run
`bunx vp run @qntx/ui-tokens#build` for the conformance tests' exported Tailwind CSS.
The full gate builds its own prerequisites. The first three checks validate inventory, static
boundaries and registration. Their tests exercise rejected inputs. None can
certify a visual win or safe downstream removal.

```sh
bun tools/check-inventory.ts
bun tools/check-boundaries.ts
bun tools/check-conformance.ts
bunx vp test tools/check-inventory.test.ts tools/check-boundaries.test.ts tools/check-conformance.test.ts
git diff --check
bun run check
```
