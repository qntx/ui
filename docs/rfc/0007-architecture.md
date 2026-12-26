# RFC 0007: package, platform and product boundaries

Decision checkpoint for [#86](https://github.com/qntx/ui/issues/86), 2026-12-26.
The source observations below are from [f49d8788](https://github.com/qntx/ui/tree/f49d8788e54be3e81058e05707d690f466c52c59),
also the implementation base. Run the replays at the repository root on a clean checkout
with the frozen install. Counts describe that tree. Decisions govern the rebuild. No
component, design, performance result, consumer migration or release is approved here.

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
[removal test](#handoff_replay) passes. This cross-check is a snapshot, never a runtime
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

| Package | Runtime and declarations | Separate contracts |
| --- | --- | --- |
| [ui-tokens](../../packages/ui-tokens/package.json) | Root `index` and generation-only `./build` use `.mjs` and `.d.mts` | `./tailwind.css`, `./uniwind.css` |
| [ui-emoji](../../packages/ui-emoji/package.json) | Paired root `index` and `./catalog` | `./assets/160/*` maps to `assets/160/*` |
| [ui](../../packages/ui/package.json) | Paired root `index` and `./button` (`components/button`) | `./gallery` uses `.mjs` and `.d.mts`, `./testing/*` uses `.js` and `.d.ts`, styles are `./web.css` and `./native.css` |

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
nothing about absence of components or tests. [check-conformance](../../tools/check-conformance.ts)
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
`bun`, hiding only the pager context from the retained graph.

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

| Entry and source | Web value path | iOS and Android value paths | Owner and proof before retirement |
| --- | --- | --- | --- |
| `components/button.tsx` Button | `pressable.web` onClick on a button calls onPress | `pressable.native` passes onPress to RNPressable or AnimatedPressable | #48 verifies single dispatch and cancellation. Neither tree reaches shell. |
| Dialog | `dialog.web` calls useOverlayBackPress for history entries and resets TopBarScrollContext inside BaseDialog.Portal | `dialog.native` delegates to `sheet.native` → TrueSheet, resets that context and renders outgoing SheetTitle | #42 removes both resets and the title dependency, proves nested close and focus with no shell. `sheet.web` also resets inside BaseDialog.Portal. |
| ScrollView and List | `scroll-view.web` (div, document for vertical flow) and `list.web` (LegendList) call useRegisterScrollToTop | `scroll-view.native` (Animated.ScrollView or keyboard-aware host) and `list.native` (AnimatedLegendList) register too, read and mask TopBarScrollContext, consume ScrollChromeContext, scrollChromeStep and useFloatingTabBarInset | #65 replaces registration and chrome coupling. Verify live insets, single scroll-to-top and stable anchors through prepend and keyboard changes. |
| ImageViewer | `image-viewer.web` → LazyLightbox → `image-viewer-impl.web` ImageViewerImpl → Lightbox, scoped portal and TopBarScrollContext reset | `image-viewer.native` → `image-viewer-impl.native` ImageViewerImpl → Modal and same reset | #45 removes the resets. Verify viewer paging, nested menu location, back and focus outside a shell. |
| Slider | `slider.web` BaseSlider.Root maps onValueCommitted to onValueCommit | `slider.native` uses IosSlider → Host → UiSlider for ordinary iOS. CustomSlider handles both scrubbers and ordinary Android. Its usePanGesture block list reads ShellGestureContext and PagerGestureContext. | #40 removes both reads. Verify a scrub beats pager and parent pan, cancellation releases both and assistive adjustment still works. |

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
