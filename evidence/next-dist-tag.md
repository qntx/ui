# Evidence: prerelease `next` dist-tag channel

## Exact shape validation

The publish workflow and `tools/check-versions.ts` use strict semver numeric identifiers:

```text
NUMERIC = 0|[1-9][0-9]*
stable  = ^(NUMERIC)\.(NUMERIC)\.(NUMERIC)$
next    = ^(NUMERIC)\.(NUMERIC)\.(NUMERIC)-next\.(NUMERIC)$
```

In TypeScript the equivalent regexps are constructed as:

```ts
const NUMERIC = String.raw`(?:0|[1-9]\d*)`;
const STABLE_VERSION = new RegExp(`^${NUMERIC}\\.${NUMERIC}\\.${NUMERIC}$`);
const NEXT_VERSION = new RegExp(`^${NUMERIC}\\.${NUMERIC}\\.${NUMERIC}-next\\.${NUMERIC}$`);
```

The leading-zero rejection is intentional: a prerelease numeric identifier is not valid semver when
it has leading zeroes. The workflow first runs the lockstep checker, then independently classifies
the lockstep version, requires a pushed tag to equal `v<version>`, and requires the tagged commit to
be an ancestor of `origin/main`.

## Tag-shape outcomes

| Version in both manifests | Ref / event                 | Outcome                                                                                                                |
| ------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `1.2.3`                   | pushed tag `v1.2.3`         | `channel=stable`; real publish through the unchanged pinned stable workflow; no `--tag` argument, so npm uses `latest` |
| `1.2.3-next.1`            | pushed tag `v1.2.3-next.1`  | `channel=next`; real publish through the local next publisher; every npm publish invocation carries `--tag next`       |
| `1.2.3-rc.1`              | pushed tag `v1.2.3-rc.1`    | rejected by `check-versions.ts` and by channel classification; no publish job starts                                   |
| `1.2.3-alpha.1`           | pushed tag `v1.2.3-alpha.1` | rejected as an unsupported prerelease shape; no publish job starts                                                     |
| garbage                   | any matching pushed tag     | rejected as neither stable nor `X.Y.Z-next.N`; no publish job starts                                                   |
| `1.2.3-next.01`           | pushed tag `v1.2.3-next.01` | rejected because the numeric prerelease identifier has a leading zero                                                  |
| `1.2.3`                   | pushed tag `v1.2.3-next.1`  | rejected because tag and version differ                                                                                |
| `1.2.3-next.1`            | pushed tag `v1.2.3`         | rejected because tag and version differ                                                                                |
| either supported shape    | `workflow_dispatch`         | same validation and pack/publish path, but `dry-run=true`; no real publish exists for dispatch                         |

## Proof that `latest` cannot move

npm's default dist-tag is `latest` only when `npm publish` is invoked without an explicit `--tag`.
An explicit `--tag next` writes the `next` dist-tag instead and does not update `latest`.

The workflow closes both sides of that rule:

1. Stable versions still use the pinned `qntx/workflows` publish workflow at
   `97f588fd85fe4c68c91ae4072ea6a80a30469400`. That workflow's publish command has no dist-tag
   input and no `--tag` flag, so the real stable npm invocation remains the existing latest-channel
   invocation. The new `stable-channel` job independently rereads the manifest and fails if a non-stable
   version ever reaches that lane.
2. Next versions use only `publish-next-npm.yml`. Its privileged job independently rejects any
   version that does not match exact `X.Y.Z-next.N` before contacting npm. Both npm commands in that
   file are static and explicit:
   - `npm publish "$tgz" --access public --ignore-scripts --dry-run --tag next`
   - `npm publish "$tgz" --access public --ignore-scripts --provenance --tag next`
3. There is no conditional form of the next publish command that omits `--tag next`, and no other
   job performs a real npm publish for a `-next.N` version. If channel classification ever selected
   the wrong lane, the independent stable/next guards fail closed rather than publishing.
4. `workflow_dispatch` still has no inputs. Both stable and next publish paths receive
   `dry-run=true` for dispatch, so no human-triggered real publish path exists.
5. The unprivileged pack jobs have only `contents: read`, perform checkout/install/build/test/pack,
   and upload the tarball plus SHA-256. The privileged publish job has no checkout, install or
   build; it downloads that artifact and verifies the SHA-256 before publishing. The next lane is
   ordered pack tokens → publish tokens → pack ui → publish ui, matching the stable release order.
6. The protected `npm` environment is passed only to privileged publish jobs on pushed tags. Pack
   jobs never use the environment, and dry-run-only manual dispatches pass an empty environment so
   they can validate the path without production approval. npm trusted publishers must therefore
   match both `publish.yml` and environment `npm`, and GitHub requires the protected-environment
   approval before a real privileged publish job can start.

## Local verification

| Check                                                                    | Result            |
| ------------------------------------------------------------------------ | ----------------- |
| `bash` regex probe: stable, next, rc, alpha, garbage, leading-zero cases | pass              |
| `bun test tools/check-versions.test.ts`                                  | 18 pass, 0 fail   |
| `bun tools/check-workflows.ts`                                           | pass              |
| `actionlint .github/workflows/*.yml`                                     | pass, no findings |
| `zizmor --offline .github/workflows/*.yml`                               | pass, no findings |
| `QNTX_UI_PORT_BASE=6200 bun run check`                                   | pass              |
