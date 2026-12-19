# Copyright/license header audit

Date: 2026-12-19

Method: inspected the first eight lines of every tracked source-like file with extensions `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.css`, `.sh`, `.svg`, `.html`, `.yaml`, `.yml`, `.toml`, and `.jsonc` (plus `.d.ts`/`.d.mts` names) for comment-line legal headers containing copyright, SPDX, license-grant, or license-name markers. Package manifest license fields and prose comments that merely mention license files were not counted as file headers.

Scanned files: 825

## Result

Files with copyright/license header comments: 0

None. The repository has no source-file copyright or license header comments.

## Scan counts by extension

- `.cjs`: 14
- `.css`: 10
- `.html`: 2
- `.jsx`: 2
- `.mjs`: 3
- `.svg`: 85
- `.toml`: 2
- `.ts`: 332
- `.tsx`: 372
- `.yml`: 3

## Organization comparison

The same first-eight-line scan over the audit clones of qntx/tsconfig, qntx/oxc, qntx/nostr, and qntx/erc8004 found zero copyright/license header comments in their TypeScript/JavaScript sources. Those repositories carry license information in root/package license files and package manifests instead. The absence of source-file headers in qntx/ui therefore matches the observed organization TypeScript practice; no new header rule was invented.
