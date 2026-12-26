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
