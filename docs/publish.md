# Publishing @qntx/ui-tokens, @qntx/ui-emoji, and @qntx/ui

`@qntx/ui-tokens`, `@qntx/ui-emoji`, and `@qntx/ui` share one lockstep version and publish
together from `.github/workflows/publish.yml`. The first stable release is `0.1.0`, tagged `v0.1.0`.
Later releases use the next approved semantic version and a tag of exactly `v<version>`.
Stable versions publish to npm's default `latest` dist-tag. Versions of exactly `X.Y.Z-next.N`
publish to the `next` dist-tag instead; every other prerelease shape, such as `rc` or `alpha`,
is rejected.

Each package name must exist on npm with its own trusted publisher before automated publishing.
`@qntx/ui-tokens` and `@qntx/ui` already have `0.0.0` bootstrap entries (never republish or reuse
those).

## Why internal versions are exact

`qntx/workflows` packs every package with `npm pack`, including callers that select Bun, and then
publishes that exact tarball with `npm publish`. `npm pack` does not rewrite `workspace:*` in a
manifest; `bun pm pack` does, but it is not the packing mechanism used by the publish workflow.
`@qntx/ui` therefore pins `@qntx/ui-tokens` as an exact `dependencies` entry and pins
`@qntx/ui-emoji` as an exact optional `peerDependencies` entry
(`peerDependenciesMeta["@qntx/ui-emoji"].optional: true`). The release bump runs
`tools/sync-versions.ts` to keep those exact versions and `bun.lock` synchronized, and
`tools/check-versions.ts` rejects workspace-protocol references, lockstep drift, missing optional
peer metadata, or any runtime dependency or npm alias pulling `@qntx/ui-emoji` into
`dependencies` or `optionalDependencies`.

The local pack-inventory gate uses `bun pm pack --dry-run`, while the release workflow uses
`npm pack`. No byte identity is asserted between their tarballs; release validation must inspect
the `npm pack` artifact because that exact artifact is what the privileged publish job uploads.

## Validate without publishing

Run the local gate before a release pull request:

```sh
bun run check
```

After this workflow is on `main`, validate the complete GitHub Actions path with a dry run. During
a release, run it from the release branch so the packed version is the version about to publish:

```sh
gh workflow run publish.yml --ref release/v0.1.0
```

Manual dispatch is hard-wired to dry-run and can never publish. A dry run installs, builds, tests,
packs, checksums and downloads each tarball. When the version does not already exist, it also runs
`npm publish --dry-run`. npm may still use OIDC trusted-publishing authentication for that command,
but dry-run does not publish a version or create a provenance statement.

## Cut a `next` prerelease for wave adoption

The `next` channel is only for pre-stable wave adoption. It is not a channel for release candidates,
alphas, or stable patches. Choose a version of exactly `X.Y.Z-next.N`, where `N` is a numeric semver
identifier, and bump the lockstep packages to that same version together:

```sh
bun run release
```

Enter the exact prerelease version when the bumper asks for it. The bump updates the lockstep manifests,
the internal dependency, consumer fixtures and `bun.lock`; `tools/check-versions.ts` rejects lockstep
drift and non-`next` prerelease shapes. Open and merge the release pull request as usual, then create
an annotated tag on its merge commit and push that tag:

```sh
git switch main && git pull --ff-only
merge_sha="$(gh pr view <release-pr-number> --json mergeCommit --jq .mergeCommit.oid)"
git merge-base --is-ancestor "$merge_sha" origin/main
git tag -a vX.Y.Z-next.N -m vX.Y.Z-next.N "$merge_sha"
git cat-file -t vX.Y.Z-next.N
git push origin vX.Y.Z-next.N
```

The publish workflow verifies the exact shape, lockstep equality across all three packages, the
exact optional `@qntx/ui-emoji` peer on `@qntx/ui`, tag equality, and `main` ancestry. It then
publishes `@qntx/ui-tokens` and `@qntx/ui-emoji` before `@qntx/ui` with `npm publish --tag next`
(both `ui-tokens` and `ui-emoji` are required prerequisites for `pack-ui-next` and `ui-next`).
Because the tag is explicit, npm updates the `next` dist-tag and does not move `latest`. Consumers
install the wave with `npm install @qntx/ui@next` (adding `@qntx/ui-emoji@next` when using emoji
components).

## First-time manual npm publish (fallback)

The normal first release should use trusted publishing. Use these manual steps only when trusted
publishing cannot be configured in time or when an owner explicitly chooses a manual bootstrap. Run
them after the `release/v0.1.0` pull request has merged and before pushing the tag. The operator
needs write access to the `@qntx` npm organization, npm account 2FA, Git, Bun and the GitHub CLI.
Never use this procedure to republish the existing `0.0.0` bootstrap entries.

1. Check out the release merge commit SHA exactly, with a clean tree. Replace
   `<release-merge-sha>` with the merge commit of the release pull request, not with `main`:

   ```sh
   git switch main && git pull --ff-only
   git switch --detach <release-merge-sha>
   git status --short --branch
   ```

2. Sign in interactively and confirm the account. Do not paste an npm token into the repository or
   shell environment:

   ```sh
   npm login
   npm whoami
   ```

3. Install, gate, build and publish `@qntx/ui-tokens` and `@qntx/ui-emoji` before `@qntx/ui`.
   Answer the interactive 2FA challenge:

   ```sh
   bun install --frozen-lockfile
   bun run check
   cd packages/ui-tokens
   bun run build
   npm publish --access public --ignore-scripts
   cd ../ui-emoji
   bun run build
   npm publish --access public --ignore-scripts
   ```

4. Build and publish `@qntx/ui` after both prerequisites are live:

   ```sh
   cd ../ui
   bun run build
   npm publish --access public --ignore-scripts
   ```

   If npm briefly reports that `@qntx/ui-tokens@0.1.0` or `@qntx/ui-emoji@0.1.0` is missing, wait
   for registry propagation and retry `@qntx/ui`. Never publish `@qntx/ui` before `@qntx/ui-tokens`
   and `@qntx/ui-emoji`.

5. Verify all three registry entries:

   ```sh
   npm view @qntx/ui-tokens@0.1.0 version
   npm view @qntx/ui-emoji@0.1.0 version
   npm view @qntx/ui@0.1.0 version
   ```

## Configure npm trusted publishing

Trusted publishing needs npm CLI `>=11.5.1` in the publishing workflow. The `npm trust` command
itself needs npm `>=11.15.0`; use a current npm locally. The npm account needs 2FA, write access to
each package, and each package must already exist. Configure `@qntx/ui-emoji` independently on its
own npm package page alongside `@qntx/ui-tokens` and `@qntx/ui` (same repository and workflow
filename, separate Trusted Publisher entry).

Before configuring any package, list its existing trusted publishers:

```sh
npm trust list @qntx/ui-tokens
npm trust list @qntx/ui-emoji
npm trust list @qntx/ui
```

An existing trusted publisher cannot be edited. If any package already has a GitHub trusted
publisher for this repository and workflow with an empty or missing environment, revoke that
configuration before creating the correct one. A blank-environment publisher can match a job that
never enters the protected `npm` environment, bypassing the environment boundary:

```sh
npm trust revoke @qntx/ui-tokens --id <trust-id>
npm trust revoke @qntx/ui-emoji --id <trust-id>
npm trust revoke @qntx/ui --id <trust-id>
```

If a correct `npm`-environment publisher is already present, keep it and do not create a duplicate.
Otherwise configure one trusted publisher per package:

```sh
npm trust github @qntx/ui-tokens --repo qntx/ui --file publish.yml --environment npm --allow-publish --yes
npm trust github @qntx/ui-emoji --repo qntx/ui --file publish.yml --environment npm --allow-publish --yes
npm trust github @qntx/ui --repo qntx/ui --file publish.yml --environment npm --allow-publish --yes
```

A newly created trusted publisher configuration must complete its first successful real publish
within 2 days. That publish validates the configuration and binds it to the repository's immutable
identity; a dry-run is not a successful publish. Configure trusted publishing only when a release is
ready to run inside that window. If the configuration expires, delete or revoke it, create it again,
and complete the first publish within 2 days.

The equivalent npmjs.com path for each package is **Packages → `<package>` → Settings → Trusted
Publisher → Select your publisher → GitHub Actions**. Use organization `qntx`, repository `ui`,
workflow filename `publish.yml`, environment name `npm`, and allow direct `npm publish`. Repeat it
independently for `@qntx/ui-tokens`, `@qntx/ui-emoji`, and `@qntx/ui`. The environment must match
exactly: real tag publish jobs run as `environment: npm`, while the unprivileged pack jobs do not.

The protected `npm` environment is part of the publishing boundary. It is restricted to `v*.*.*`
tag deployments and requires reviewer approval. Publishing therefore needs both the immutable
release tag and the environment approval click in the workflow run; pushing the tag alone is not
enough. Approve the pending `npm` deployment only after checking the run's tag, commit and package
versions. Manual dispatches remain dry-run-only and do not enter the environment, so release-branch
validation does not wait for a production approval.

## Regular release flow

1. Start on the current default branch:

   ```sh
   git switch main && git pull --ff-only
   ```

2. Run the release bumper. For the first release choose version `0.1.0`; for later releases choose
   the approved version:

   ```sh
   bun run release
   ```

   `bumpp` updates the lockstep package manifests, `tools/sync-versions.ts` updates the internal dependency
   and `bun.lock`, and bumpp pushes a `release/v<version>` branch and opens its pull request. It
   does not create a tag locally.

3. Turn the release branch into the changelog release pull request. Move the `## [Unreleased]`
   notes into a `## [0.1.0] - YYYY-MM-DD` section (using the release date), commit that edit on
   `release/v0.1.0`, and push it:

   ```sh
   git checkout release/v0.1.0
   ${EDITOR:-vi} CHANGELOG.md
   git add CHANGELOG.md
   git commit -m "docs(release): add v0.1.0 changelog"
   git push origin release/v0.1.0
   git checkout main
   ```

   For a later release use its version and branch name. Wait for the required checks, obtain review
   and owner approval, then merge the release pull request.

4. Return to `main` and create an annotated tag on the release pull request's merge commit SHA.
   Never tag bare `main` HEAD: a later merge could move it. For `v0.1.0`, first confirm that all
   three npm trusted publishers exist (`@qntx/ui-tokens`, `@qntx/ui-emoji`, and `@qntx/ui`); the
   tag must not be pushed before that setup. Replace `<release-pr-number>` before running the exact
   first-release commands:

   ```sh
   git switch main && git pull --ff-only
   merge_sha="$(gh pr view <release-pr-number> --json mergeCommit --jq .mergeCommit.oid)"
   git merge-base --is-ancestor "$merge_sha" origin/main
   git tag -a v0.1.0 -m v0.1.0 "$merge_sha"
   git cat-file -t v0.1.0
   git push origin v0.1.0
   ```

   `git cat-file -t` must print `tag`; a lightweight tag is not a release. Use the same shape for
   later releases, replacing `0.1.0` with the release version.

5. The tag starts `.github/workflows/publish.yml`. Its verify job runs `tools/check-versions.ts`,
   rejects unsupported prerelease shapes, checks that the tag equals all three lockstep package
   versions and `@qntx/ui`'s exact optional `@qntx/ui-emoji` peer, and checks that the tagged commit
   is on `main`; `ui-tokens` and `ui-emoji` then publish first, and `ui` publishes after both
   succeed. Stable versions publish to `latest` with provenance, while exact `X.Y.Z-next.N`
   versions publish to `next` with provenance. If the manual fallback already published a version,
   the publish step notices that it exists and skips it safely.

6. Watch and verify the release:

   ```sh
   gh run list --branch v0.1.0 --limit 10
   gh run watch <publish-run-id> --exit-status
   npm view @qntx/ui-tokens@0.1.0 version
   npm view @qntx/ui-emoji@0.1.0 version
   npm view @qntx/ui@0.1.0 version
   ```

7. After the first release is visible on npm, deprecate every unsupported bootstrap version. This
   step needs the same interactive npm login and 2FA:

   ```sh
   deprecation_message="Unsupported bootstrap placeholder; use version 0.1.0 or later."
   npm deprecate @qntx/ui-tokens@0.0.0 "$deprecation_message"
   npm deprecate @qntx/ui-tokens@0.0.0-stage "$deprecation_message"
   npm deprecate @qntx/ui@0.0.0 "$deprecation_message"
   npm deprecate @qntx/ui@0.0.0-stage "$deprecation_message"
   ```

If a workflow fails before registry publication, fix the cause and rerun the failed run. If npm has
accepted a version, never reuse or move that version; fix forward in the next patch release.
