# Publishing @qntx/ui-tokens and @qntx/ui

Both packages share one lockstep version. The first release is `0.1.0`, tagged `v0.1.0`.
Later releases use the next approved semantic version and a tag of exactly `v<version>`.
Only stable releases are supported: the publish workflow rejects prerelease-shaped tags such as
`v0.1.0-rc.1` because the publish path does not pass an npm dist-tag.

The npm registry already contains bootstrap entries for both package names. Those `0.0.0` entries
are not supported releases and must never be republished or reused. Because the package names
already exist, trusted publishing can be configured before the `0.1.0` release.

## Why the dependency is an exact version

`qntx/workflows` packs every package with `npm pack`, including callers that select Bun, and then
publishes that exact tarball with `npm publish`. `npm pack` does not rewrite `workspace:*` in a
manifest; `bun pm pack` does, but it is not the packing mechanism used by the publish workflow.
`@qntx/ui` therefore depends on `@qntx/ui-tokens` with the exact lockstep version. The release bump
runs `tools/sync-versions.ts` to keep that range and `bun.lock` synchronized, and
`tools/check-versions.ts` rejects workspace-protocol references or lockstep drift in publishable
manifests.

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
`npm publish --dry-run`; it does not use the npm OIDC token or create a provenance statement.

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

3. Install, gate, build and publish `@qntx/ui-tokens` first. Answer the interactive 2FA challenge:

   ```sh
   bun install --frozen-lockfile
   bun run check
   cd packages/ui-tokens
   bun run build
   npm publish --access public --ignore-scripts
   ```

4. Build and publish `@qntx/ui` second:

   ```sh
   cd ../ui
   bun run build
   npm publish --access public --ignore-scripts
   ```

   If npm briefly reports that `@qntx/ui-tokens@0.1.0` is missing, wait for registry propagation and
   retry the second publish. Never publish `@qntx/ui` before `@qntx/ui-tokens`.

5. Verify both registry entries:

   ```sh
   npm view @qntx/ui-tokens@0.1.0 version
   npm view @qntx/ui@0.1.0 version
   ```

## Configure npm trusted publishing

Trusted publishing needs npm CLI `>=11.5.1` in the publishing workflow. The `npm trust` command
itself needs npm `>=11.15.0`; use a current npm locally. The npm account needs 2FA, write access to
each package, and the package must already exist. Both bootstrap package entries already exist, so
no further manual publish is needed before this setup. Configure one trusted publisher per package:

```sh
npm trust github @qntx/ui-tokens --repo qntx/ui --file publish.yml --allow-publish --yes
npm trust github @qntx/ui --repo qntx/ui --file publish.yml --allow-publish --yes
```

The equivalent npmjs.com path for each package is **Packages → `<package>` → Settings → Trusted
Publisher → Select your publisher → GitHub Actions**. Use organization `qntx`, repository `ui`,
workflow filename `publish.yml`, a blank environment name, and allow direct `npm publish`. Repeat it
for `@qntx/ui-tokens` and `@qntx/ui`. If a GitHub environment is added to the publish workflow
later, update both trusted publishers with that environment name.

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

   `bumpp` updates both package manifests, `tools/sync-versions.ts` updates the internal dependency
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
   Never tag bare `main` HEAD: a later merge could move it. For `v0.1.0`, first confirm that both
   npm trusted publishers exist; the tag must not be pushed before that setup. Replace
   `<release-pr-number>` before running the exact first-release commands:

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
   rejects prerelease-shaped tags, checks that the tag equals both package versions, and checks
   that the tagged commit is on `main`; `ui-tokens` then packs and publishes first, and `ui` packs
   and publishes second. Version `0.1.0` and later versions publish with provenance. If the manual
   fallback already published a version, the publish step notices that it exists and skips it
   safely.

6. Watch and verify the release:

   ```sh
   gh run list --branch v0.1.0 --limit 10
   gh run watch <publish-run-id> --exit-status
   npm view @qntx/ui-tokens@0.1.0 version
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
