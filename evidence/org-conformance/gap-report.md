# qntx/ui organization-conformance gap report

Date: 2026-12-19  
Base: `origin/main` `ba272338a71c2e00289b05e96837c74ca49fab1a`  
Branch: `ui-org-conformance`

## Method

The 2026-12-15 audit matrix row for `ui` described an empty default-branch repository (`92f2ac9`, zero tracked files), so there was no meaningful prior per-cell value to preserve. This report therefore compares the current repository with the recommended standard represented by the 62 matrix columns, the 2026-12-15 config rulings, and `qntx/workflows` conformance v4.1.0. Rust-only columns are marked not applicable because this repository has no root `Cargo.toml` or Rust crate layout.

## Result summary

Mechanical gaps fixed in this branch:

- TypeScript-only MIT licensing: root `LICENSE`, package `LICENSE` copies, exact `"license": "MIT"` fields, single-license README sections, and updated third-party-notice header text.
- Third-party notices ship inside both publishable tarballs. `evidence/org-conformance/npm-pack-files.txt` is the real `npm pack` tarball listing evidence; the `@qntx/ui-tokens` tarball contains `THIRD_PARTY_NOTICES.md` with the `## culori 4.0.2` section.
- The notices gate now also requires each publishable package to list and carry byte-identical `LICENSE` and `THIRD_PARTY_NOTICES.md` copies, while retaining the bundled-dependency/version and vendored-asset checks. `notices` is an explicit uncached `bun run check` step.
- Bun is exact `1.4.5`; `bunfig.toml` now uses exact installs and the seven-day minimum release age.
- Root README now has the required markdownlint sentinel, `# ui` title, single `## License` section, and QuantX public-footer form.
- `.editorconfig` and the shared semantic `.markdownlint.jsonc` were added.
- A root `fmt` write-mode companion script was added.
- `CONTRIBUTING.md` now names the layout, gate, commit rule, release process, and contribution license consequence.
- `ci.yml` now calls `ci-conformance.yml` in report mode at exactly `a4d30143c131c2220153323fd3090cac9c65e5e2 # v4.1.0` with `languages: typescript`, `release-kinds: npm`, `license-policy: ts-mit`, and `strictness: report`.

The local conformance checker (`languages typescript`, `release-kinds npm`, `license-policy ts-mit`, public visibility) reports zero findings after the license, README, and Bun fixes; the captured report is `evidence/org-conformance/conformance-report.md` with machine-readable data in `conformance-report.json`.

## Remaining deviations and decisions

These are the remaining gaps against the matrix recommendations. They were not rewritten mechanically because they need an owner/maintainer decision or a certified version source rather than inference.

1. **Publish approval environment:** the two `publish-npm.yml` callers do not pass `environment`, even though the pinned reusable workflow supports that input. The matrix requires owner-approved protected publication. This lane was explicitly forbidden from touching publish behavior, so the environment name, protection rules, and trusted-publisher update remain an owner decision.
2. **Vite+ generation:** the repository uses `vite-plus` `1.8.0` with `@voidzero-dev/vite-plus-core` `8.3.8001`. The audit identified `1.9.0` plus core `8.4.0` only as a candidate; `versions.json` does not yet certify a Vite+ pair. Upgrading without that certification would invent a second version source.
3. **`SECURITY.md` override shape:** the local file has reporting instructions but lacks the recommended supported-versions, scope/threat-model, and supply-chain/platform boundary sections. Those are semantic security-policy decisions, not text to copy blindly.
4. **CODEOWNERS absent:** the matrix recommends `.github/CODEOWNERS` with wildcard and sensitive-path ownership. Choosing owners/teams and connecting required review rules is an organizational decision.
5. **`AGENTS.md` skeleton:** the file is intentionally concise and check-oriented, but does not use the recommended purpose/architecture/source-of-truth/dependency/gate/testing/release skeleton. Expanding it is a maintainer documentation decision because the current file deliberately says that rules that matter belong in checks.
6. **Node engine evidence:** the root declares `node >=22.12.0`; the publishable packages declare no engines. The matrix standard is to declare only tested runtime floors. The repository needs either documented evidence for that floor or a decision to change/remove it.
7. **Reusable workflow generation mix:** `ci-bun.yml` remains at the correctly hash-pinned v2.16.0 release while publish uses v4.0.0 and conformance uses v4.1.0. All pins are immutable and correctly commented, so this is not a pinning violation; moving CI to the v4 generation is a separate compatibility decision.
8. **Docs lint execution:** the shared `.markdownlint.jsonc` now exists, but there is no local markdownlint script or `ci-docs.yml` caller. Conformance v1 explicitly does not implement the CI-entry/docs-shape follow-up. Whether this repository's Fumadocs tree should add the reusable docs lane is a rollout decision.

No other matrix deviation is currently known.

## 62-column comparison

|   # | Matrix column               | Current status                                                                                                        |
| --: | --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
|   1 | `repo`                      | `ui`                                                                                                                  |
|   2 | `primary_language`          | TypeScript; no Rust or other primary language detected                                                                |
|   3 | `visibility`                | Public                                                                                                                |
|   4 | `commit`                    | Branch started at `ba272338a71c2e00289b05e96837c74ca49fab1a`                                                          |
|   5 | `tracked_files`             | Populated TypeScript monorepo; audit's zero-file row is obsolete                                                      |
|   6 | `root_cargo`                | Not applicable; absent                                                                                                |
|   7 | `root_package_json`         | Present                                                                                                               |
|   8 | `rust_toolchain_channel`    | Not applicable                                                                                                        |
|   9 | `rust_toolchain_components` | Not applicable                                                                                                        |
|  10 | `rust_edition`              | Not applicable                                                                                                        |
|  11 | `rust_msrv_rust_version`    | Not applicable                                                                                                        |
|  12 | `rustfmt_toml`              | Not applicable                                                                                                        |
|  13 | `workspace_lints`           | Not applicable                                                                                                        |
|  14 | `clippy_settings`           | Not applicable                                                                                                        |
|  15 | `clippy_toml`               | Not applicable                                                                                                        |
|  16 | `deny_advisories`           | Not applicable                                                                                                        |
|  17 | `deny_bans`                 | Not applicable                                                                                                        |
|  18 | `deny_licenses`             | Not applicable                                                                                                        |
|  19 | `deny_sources`              | Not applicable                                                                                                        |
|  20 | `cargo_profiles`            | Not applicable                                                                                                        |
|  21 | `rust_test_runner`          | Not applicable                                                                                                        |
|  22 | `rust_unused_dep_tool`      | Not applicable                                                                                                        |
|  23 | `rust_feature_conventions`  | Not applicable                                                                                                        |
|  24 | `rust_crate_layout`         | Not applicable                                                                                                        |
|  25 | `tsconfig_extends`          | Conformant: root base reaches `@qntx/tsconfig/configs/strictest.json` exactly once                                    |
|  26 | `tsconfig_version`          | Conformant: `@qntx/tsconfig` `1.0.1` exact                                                                            |
|  27 | `oxlint_config`             | Conformant: `@qntx/oxlint` `2.0.0`, merged in `vite.config.ts`                                                        |
|  28 | `oxfmt_config`              | Conformant: `@qntx/oxfmt` `2.0.0`, shared `fmt` preset in `vite.config.ts`                                            |
|  29 | `package_manager`           | Conformant: Bun through root `packageManager`                                                                         |
|  30 | `bun_version`               | Fixed: exact `1.4.5`, matching `versions.json`                                                                        |
|  31 | `bunfig_toml`               | Fixed: `exact = true` and `minimumReleaseAge = 604800`                                                                |
|  32 | `typescript_version`        | Conformant: `7.0.2` exact                                                                                             |
|  33 | `vite_plus_version`         | Decision: `1.8.0` plus core `8.3.8001`; no certified target pair in `versions.json`                                   |
|  34 | `pkg_type`                  | Conformant: root and publishable packages are `type: module`                                                          |
|  35 | `pkg_exports`               | Conformant: explicit exports include `./package.json`                                                                 |
|  36 | `pkg_engines`               | Decision/evidence gap: root `node >=22.12.0`; publishable packages omit engines                                       |
|  37 | `pkg_sideEffects`           | Conformant: both publishable packages use `sideEffects: false`                                                        |
|  38 | `pkg_files`                 | Fixed: `dist`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, and `README.md` only                                              |
|  39 | `script_check`              | Conformant: root `check` composes the full gate                                                                       |
|  40 | `script_test`               | Conformant                                                                                                            |
|  41 | `script_typecheck`          | Conformant                                                                                                            |
|  42 | `script_build`              | Conformant                                                                                                            |
|  43 | `script_lint`               | Conformant; includes lint/format checking and repository checks                                                       |
|  44 | `script_fmt`                | Fixed: root `fmt` uses `vp check --fix`                                                                               |
|  45 | `catalogs`                  | No catalog needed; exact versions are direct root/package pins                                                        |
|  46 | `ts_test_runner`            | Conformant: Vite+ unit tests, with integration layers additional rather than replacements                             |
|  47 | `ts_build_tool`             | Conformant: Vite+ `vp pack`                                                                                           |
|  48 | `editorconfig`              | Fixed: shared two-space/LF/UTF-8 template added                                                                       |
|  49 | `gitattributes`             | Conformant: first rule `* text=auto eol=lf`, binary/generated rules present                                           |
|  50 | `gitignore_patterns`        | Conformant: OS/log/env/editor plus TypeScript build/coverage/package artifacts                                        |
|  51 | `markdownlint_config`       | Fixed: shared semantic `.markdownlint.jsonc` added; execution lane remains decision 8                                 |
|  52 | `license_files`             | Fixed: root MIT `LICENSE`; byte-identical package copies                                                              |
|  53 | `security_md`               | Present, but decision 3 remains for required override sections                                                        |
|  54 | `contributing_md`           | Fixed: prerequisites, layout, gate, commits, release, CI, and license consequence documented                          |
|  55 | `codeowners`                | Decision: absent                                                                                                      |
|  56 | `agents_md_structure`       | Decision: concise non-skeleton structure                                                                              |
|  57 | `dependabot_shape`          | Conformant: weekly Bun and GitHub Actions entries, seven-day cooldown, canonical minor/patch groups                   |
|  58 | `commitlint`                | Conformant through `tools/check-commits.ts`: English Conventional Commits, 50-character subject                       |
|  59 | `mise_or_devbox`            | Conformant: no per-repository mise/devbox files                                                                       |
|  60 | `ci_entry_workflows`        | Conformant: lowercase `ci.yml` is the CI entry                                                                        |
|  61 | `ci_reusable_workflows`     | Pin form conformant; generation mix recorded as decision 7                                                            |
|  62 | `release_flow`              | Strict `v*.*.*` tag flow, exact `bumpp` `12.3.0`, reusable npm OIDC path; approval environment recorded as decision 1 |

## Copyright/license header audit

`evidence/org-conformance/copyright-header-audit.md` records the scan. Result: zero source files have copyright or license header comments, matching the observed qntx TypeScript repositories (`tsconfig`, `oxc`, `nostr`, and `erc8004`), which carry license information in license files and manifests instead. No header rule was invented.

## Publication dependency and coordination note

The MIT license alignment **must land before the owner's first real npm publish**. Publishing `0.1.0` before this branch would ship dual-license metadata/text and tarballs without the required third-party notices.

The parallel `ui-npm-publish` lane also touches package manifests. This branch edits the root `package.json` (`license`, `packageManager`, `fmt`) and both publishable manifests (`license` and `files`). If the lanes race, conflicts are most likely in those exact fields; this branch was not rebased onto or merged with that lane.
