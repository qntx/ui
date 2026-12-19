## CI / Conformance

Report mode: findings do not fail the job.

- strictness: report
- languages: typescript
- release-kinds: npm
- license-policy: ts-mit
- exceptions: none
- versions: bun 1.4.5, node 26.15.0, python 3.15.2, uv 0.13.13, rust 1.100.0, rust-nightly nightly-2026-11-14
- packages: typescript 7.0.2, @qntx/tsconfig 1.0.1, @qntx/oxlint 2.0.0, @qntx/oxfmt 2.0.0

| Check               | Result  | Findings | Excepted |
| ------------------- | ------- | -------: | -------: |
| pinned-uses         | pass    |        0 |        0 |
| dependabot          | pass    |        0 |        0 |
| lockfiles           | pass    |        0 |        0 |
| version-files       | pass    |        0 |        0 |
| license             | pass    |        0 |        0 |
| required-files      | pass    |        0 |        0 |
| readme-style        | pass    |        0 |        0 |
| symlinks            | pass    |        0 |        0 |
| tsconfig            | pass    |        0 |        0 |
| oxc-presets         | pass    |        0 |        0 |
| typescript-packages | pass    |        0 |        0 |
| rustfmt             | skipped |        0 |        0 |
| clippy              | skipped |        0 |        0 |
| workspace-lints     | skipped |        0 |        0 |
| cargo-deny          | skipped |        0 |        0 |
| exceptions          | pass    |        0 |        0 |

### Findings

None.

### Applied exceptions

None.

### Excepted findings

None.
