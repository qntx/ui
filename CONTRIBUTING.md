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

## Gates

`bun run check` is the gate before every pull request. It runs, from an empty cache, each step
below and writes its output to `.logs/<step>.log`:

| Step        | Command                 |
| ----------- | ----------------------- |
| clean       | `bun tools/clean.ts`    |
| cache-clean | `bunx vp cache clean`   |
| commits     | `bun run check:commits` |
| secrets     | `bun run check:secrets` |
| lint        | `bun run lint`          |
| typecheck   | `bun run typecheck`     |
| test        | `bun run test`          |
| build       | `bun run build`         |
| check-pkg   | `bun run check:pkg`     |
| visual      | `bun run test:visual`   |
| consumer    | `bun run test:consumer` |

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

Both packages carry one version. `bun run release` (bumpp) bumps both manifests, commits
`chore(release): v<version>`, tags `v<version>`, and pushes the release commit and tag after
confirmation. Publishing is not set up yet: there is no publish workflow and a `v*` tag
publishes nothing. For a dry run, use a scratch copy and pass
`--no-commit --no-tag --no-push --yes` to bumpp; `bun pm pack --dry-run` in each package lists
the tarball contents without writing one.

## CI

`.github/workflows/ci.yml` runs on pull requests and pushes to `main` through qntx/workflows
`ci-bun.yml` pinned by commit. The reusable workflow runs install, lint, typecheck, build and
test, then the caller runs `bun run check` through `scripts: "check"` — the full gate: clean,
cache-clean, commits, secrets, lint, typecheck, test, build, check-pkg, visual and consumer,
in that order. The local gate and the commit hooks remain the way to run it before pushing.

## Ports

`QNTX_UI_PORT_BASE` (default 4950, in `tools/ports.ts`) allocates every dev and test port: the
gallery is the base (4950), the consumer vite preview base + 1 (4951), the visual Playwright
run-server base + 2 (4952) and the consumer Playwright run-server base + 3 (4953).
