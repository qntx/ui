# Contributing

## Setup

```sh
bun install
```

`bun install` runs `vp config`, which installs the commit hooks in `.vite-hooks/`. Commit messages
follow Conventional Commits in English, with a subject of at most 50 characters
(`tools/check-commits.ts`); the pre-commit hook scans staged changes for secrets. Bun blocks
`@parcel/watcher`'s build script; Jest uses that package only
for watch mode, which this repository does not use, so it stays untrusted.

## Layout

- `packages/ui-tokens/`: design-token source, generated stylesheets and the token-generator package.
- `packages/ui-emoji/`: Unicode emoji catalog, search, art-resolution data and still assets.
- `packages/ui/`: cross-platform React components, icons, logos, tests and the published package.
- `apps/gallery/`: the local component gallery.
- `tests/`: consumer, visual and native-runtime integration harnesses.
- `tools/`: repository gates, generators and their tests.
- `docs/`: consumer documentation and design RFCs.

## Gates

`bun run check` is the gate before every pull request. It runs, from an empty cache, each step
below and writes its output to `.logs/<step>.log`:

| Step        | Command                      |
| ----------- | ---------------------------- |
| clean       | `bun tools/clean.ts`         |
| cache-clean | `bunx vp cache clean`        |
| commits     | `bun run check:commits`      |
| secrets     | `bun run check:secrets`      |
| notices     | `bun tools/check-notices.ts` |
| lint        | `bun run lint`               |
| typecheck   | `bun run typecheck`          |
| test        | `bun run test`               |
| build       | `bun run build`              |
| check-pkg   | `bun run check:pkg`          |
| visual      | `bun run test:visual`        |
| consumer    | `bun run test:consumer`      |

The visual step renders each web specimen state in isolation in the pinned Chromium image. Besides
static captures it drives the declared hover, press, focus and overlay cases, captures settled portal
content, scans every case with axe for serious or critical violations, and compares pixel-exact
baselines. The default state of every component adds one right-to-left image and one largest-text
image (both light, 375px). Regenerate reviewed baseline changes with `bun run test:visual
--update-snapshots`.

Resume from a step with `bun tools/gate.ts --from <step>` or run one with `--only <step>`.

## Component conformance

`bun tools/check-conformance.ts` runs in lint. Fetch `origin/main` first. Each component in
`packages/ui/src/index.ts` belongs to exactly one list in `tools/component-registry.ts`. Delete
its legacy entry when removing or migrating it. The merge base sets the ceiling for legacy
membership. A gallery exemption only affects screenshot coverage.

To register a component, key `components` by its public name and use its kebab-case name for
the package subpath, source files in `packages/ui/src/components`, docs and packed fixture.
The complete fixture in `tools/check-conformance.test.ts` illustrates the checks.

- Export one lower-camel-case `cva` recipe per part from `<name>.styles.ts` with literal
  arguments. Use `root` for a single part. Keep classes in that file. Register the text and
  fill colour pairs from the token contrast gate.
- Record the behaviour base and APG pattern. Map each part's applicable states and the
  accessibility settings to specimen names on web, iOS and Android. The shared tests in
  `packages/ui/conformance` render each part at rest and in each registered state.
- Provide `<name>.types.ts`, `<name>.types.test.ts`, `<name>.web.test.tsx` and
  `<name>.native.test.tsx` beside the implementation. Provide light and dark gallery baselines.
  Native paths follow `tests/visual/native/<platform>/gallery-<group>-<Name>-<State>-<platform>-<theme>.png`.
  Add `docs/components/<name>.mdx` and a changelog entry.
- Point the export conditions directly at the component and add its native declaration entry.
  Run `bun tools/check-api.ts packages/ui --update` after packing. Add `<name>.html` and
  `src/<name>.tsx` in the Vite fixture. Record the allowed UI dependencies and gzip bytes for
  that isolated build in the registry. Explain growth over 5% in the pull request.

### How to verify [RFC 0002 §8](docs/rfc/0002-design-system-v2.md#8-component-conventions-definition-of-done)

The checker verifies exports, recipes, class strings and file evidence. Test runners execute
the cases and the visual lane compares images. Button remains in the legacy list until
[#48](https://github.com/qntx/ui/issues/48) adds the first registered component, rendered
checks for recipe wiring and caller-supplied copy, and the shared vocabulary type tests.

| Rule                         | Proof required for registration                                                                                                                                                                     |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Entry points and parts    | The checker compares barrel names, subpaths, conditions and resolved platform exports. Packed tests compare identity. The reviewer compares part names and namespace shape with Base UI.            |
| 2. Content                   | Type tests exercise `children` and permitted string props. Rendered tests check that text and accessible names come from callers. The reviewer checks platform string exceptions.                   |
| 3. Vocabulary                | The type checker enforces the shared variant, tone and size vocabulary. Negative type tests reject synonyms. The reviewer checks state names and `onPress` on both trees.                           |
| 4. Part props and attributes | Type tests cover `className` and web `render`. Rendered tests check recipe results with caller classes last. Shared slot tests check `data-slot` and registered state attributes on both trees.     |
| 5. Recipes                   | The checker requires one exported `cva` per part, rejects outside classes and checks token utilities, logical directions and compilation.                                                           |
| 6. Type declarations         | The checker requires the types file. The type checker and API reports cover declarations and platform parity. The reviewer checks placement and documentation of platform-only props.               |
| 7. Native composition        | The first platform control adds a rendered test for direct Compose `Host` children, Compose `Text` slots, full token colours and the SwiftUI host colour scheme. The reviewer checks applicability. |
| 8. Keyboard                  | Rendered web interactions exercise the APG keyboard model. The reviewer matches the registered pattern to the docs.                                                                                 |
| 9. Accessible names          | Positive and negative type cases prove that an unlabelled part requires `aria-label`. Rendered tests verify the resulting name.                                                                     |
| 10. Nested controls          | Rendered web tests check interactive descendants. The reviewer checks that independent actions are siblings.                                                                                        |
| 11. Native accessibility     | Native slot and interaction tests assert role, state and value on the owning element. The reviewer checks Maestro accessibility goldens.                                                            |
| 12. axe                      | Run axe on rendered specimens with overlays open. The reviewer verifies zero serious or critical violations.                                                                                        |
| 13. Accessibility settings   | The checker requires reduced motion, reduced transparency and large text specimens. Rendered tests and visual review verify behaviour and text scaling.                                             |
| 14. RTL                      | The checker enforces logical utilities and an RTL specimen on each platform. Visual review verifies Arabic content and mirrored directional icons.                                                  |
| 15. States                   | The reviewer identifies applicable states. The checker verifies their specimen references per platform. Shared tests render each registered part and state.                                         |
| 16. Themes and contrast      | The checker matches recipe colours to token contrast pairs. The token gate checks contrast. Visual review covers the applicable theme, brand and density combinations.                              |
| 17. Behaviour                | The checker requires web, native and type test files. Rendered unit and interaction tests exercise composition, state and events. The reviewer checks coverage.                                     |
| 18. Baselines                | The checker requires light and dark files per platform and specimen state. Visual runners compare captures. The reviewer verifies runner provenance and open overlays.                              |
| 19. Packed consumer          | The checker requires the isolated Vite fixture. The consumer gate builds and renders the packed entry without native peers and inspects the module graph and gzip size.                             |
| 20. Component page           | The checker requires the page. The reviewer checks the description, example, variant grid, anatomy, API, state and keyboard tables, native screenshots, behaviour base and lifecycle badge.         |
| 21. Release notes            | The checker finds the component name in the changelog. The reviewer checks the release section and migration paragraph for breaking changes.                                                        |

## Native runtime proof

`bun run test:native-runtime` runs the iOS simulator runtime proof outside the gate. It prepares
fixture d in `.cache/native-runtime/`, prebuilds it, builds the app with `xcodebuild` using
project-local DerivedData at `<fixture>/ios/build`, then starts one persistent
`bunx expo run:ios --binary <built .app> --port 8096 --device <udid>` process that owns Metro,
installation and launch. The harness creates or reuses its own `qntx-ui-runtime` simulator
(`QNTX_UI_SIMULATOR_UDID` overrides that selection), waits for the app's `QNTX_RUNTIME_READY`
markers, failing early on Metro error lines, screenshots each state and writes `expo.log`,
`build.log`, PNGs and `summary.json` under `.logs/native-runtime/`. The simulator is shut down at
the end. `--prepare-only` stops after the
packed fixture is installed.

## Gallery media fixtures

`bun run gen:media` regenerates the committed audio/video fixtures with the system `ffmpeg` on
PATH. Encoder output is not byte-reproducible across ffmpeg versions, so there is no drift check;
regenerate and commit the files only when the fixture definition changes.

## Releases

The packages carry one lockstep version. `bun run release` (bumpp) bumps the lockstep manifests,
synchronizes the internal dependency through `tools/sync-versions.ts`, refreshes `bun.lock`,
commits `chore(release): v<version>`, and opens a `release/v<version>` pull request. Move the
`CHANGELOG.md` unreleased notes into the release section on that branch before merge. Bumpp
deliberately does not tag in pull-request mode. After the release pull request merges, create
and push the annotated `v<version>` tag by hand; the first release is `0.1.0`, tagged `v0.1.0`.
The tag starts `.github/workflows/publish.yml`, which publishes `@qntx/ui-tokens` before
`@qntx/ui`; `@qntx/ui-emoji` joins the version lockstep but is not published yet. See
[docs/publish.md](docs/publish.md) for the required npm bootstrap,
trusted-publisher setup, dry-run validation command, and exact tagging procedure.

## CI

`.github/workflows/ci.yml` runs on pull requests and pushes to `main` through qntx/workflows
`ci-bun.yml` pinned by commit. The same entry also calls `ci-conformance.yml` in report mode.
The reusable workflow runs install, lint, typecheck, build and
test, then the caller runs `bun run check` through `scripts: "check"` — the full gate: clean,
cache-clean, commits, secrets, notices, lint, typecheck, test, build, check-pkg, visual and
consumer, in that order. The local gate and the commit hooks remain the way to run it before pushing.

## Ports

`QNTX_UI_PORT_BASE` (default 4950, in `tools/ports.ts`) allocates every dev and test port: the
gallery is the base (4950), the consumer vite preview base + 1 (4951), the visual Playwright
run-server base + 2 (4952) and the consumer Playwright run-server base + 3 (4953).

## License

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in
this project is licensed under the MIT License, without any additional terms or conditions.
