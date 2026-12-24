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
baselines. The default state of every component adds one right-to-left image, one largest-text image
(both light, 375px) and one QNTX-brand image per theme. Regenerate reviewed baseline changes with
`bun run test:visual --update-snapshots`.

Resume from a step with `bun tools/gate.ts --from <step>` or run one with `--only <step>`.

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
