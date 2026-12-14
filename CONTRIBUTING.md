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

## Gallery media fixtures

`bun run gen:media` regenerates the committed audio/video fixtures with the system `ffmpeg` on
PATH. Encoder output is not byte-reproducible across ffmpeg versions, so there is no drift check;
regenerate and commit the files only when the fixture definition changes.

## Releases

Both packages carry one version. `bun run release` (bumpp) bumps both manifests, commits
`chore(release): v<version>`, tags `v<version>`, and pushes the release commit and tag after
confirmation; a `v*` tag on `main` publishes them through qntx/workflows `publish-npm.yml`
with npm provenance. For a dry run, use a scratch copy and pass
`--no-commit --no-tag --no-push --yes` to bumpp; `bun pm pack --dry-run` in each package lists
the tarball contents without writing one.
