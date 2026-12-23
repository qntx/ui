# Third-party notices

The packages in this repository are licensed under the MIT License (`LICENSE`). They contain or
bundle the third-party material listed below, each under its own licence.

## @axe-core/playwright 4.14.1 and axe-core 4.14.1

Test-only accessibility scanner used by `tests/visual/gallery.spec.ts`; neither package is bundled
into a published `@qntx` package. Source: <https://github.com/dequelabs/axe-core-npm> and
<https://github.com/dequelabs/axe-core>. Licence: MPL-2.0 —
<https://www.mozilla.org/en-US/MPL/2.0/>.

## culori 4.0.2

Bundled into `@qntx/ui-tokens` (`dist/build.mjs`, the token generator) for OKLCH conversion and
WCAG contrast. Source: <https://github.com/Evercoder/culori>. Licence: MIT.

```text
MIT License

Copyright (c) 2018 Dan Burzo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Fluent Emoji, Fluent Emoji Animated and emojibase-data 18.0.0

`packages/ui-emoji/vendor/` records the upstream pins for the emoji source material. Microsoft
Fluent Emoji (`1ffb34c752ecf5d402f04cfb4b392c77f57c54bc`) and Microsoft Fluent Emoji Animated
(`daa0365c09795789ed2bc6e8b228c97736cb6669`) supply the source images encoded into the WebP stills
and animated assets; emojibase-data 18.0.0 supplies the Unicode catalog, labels and keywords. The
images are transcoded and the catalog is repacked, with upstream source links preserved in the
vendored manifests. Sources: <https://github.com/microsoft/fluentui-emoji>,
<https://github.com/microsoft/fluentui-emoji-animated> and
<https://github.com/milesj/emojibase>. Licence: MIT.

### Microsoft Fluent Emoji and Fluent Emoji Animated

```text
MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### emojibase-data 18.0.0

```text
MIT License

Copyright (c) 2017-2019 Miles Johnson

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Solar Icons 1.2.13 and Lucide wallet-cards 1.65.0

The third-party SVG glyphs under `packages/ui/icons/` are the Solar and Lucide material described
below. Original glyphs in the same directory carry no third-party licence; the exact per-file
inventory is `packages/ui/icons/LICENSES.md`.

### Solar Icons 1.2.13

Most SVG glyphs in the directory are copied from Solar Icons (`@iconify-json/solar` 1.2.13, the
Iconify mirror of the Solar Icon Set). They are licensed under CC BY 4.0 (Creative Commons
Attribution 4.0 International) — <https://creativecommons.org/licenses/by/4.0/>. Attribution:
**Solar Icons — 480 Design**. The glyphs are unmodified except colour normalisation to
`currentColor` and the fill composition documented in `packages/ui/icons/LICENSES.md`.

### Lucide `wallet-cards` from lucide-static 1.65.0

`packages/ui/icons/wallet-line.svg` is Lucide's `wallet-cards`, published under the ISC License —
<https://lucide.dev/license>. Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022
as part of Feather (MIT); all other copyright (c) for Lucide are held by Lucide Contributors 2022.
Unmodified except colour normalisation and moving the stroke attributes onto a wrapping group.

## cryptocurrency-icons

The SVG logos under `packages/ui/logos/` (`btc.svg` and `eth.svg`) are copied from
`spothq/cryptocurrency-icons` (`svg/color/btc.svg` and `svg/color/eth.svg` at
`1a63530be6e374711a8554f31b17e4cb92c25fa5`). The repository is published under CC0 1.0 —
<https://creativecommons.org/publicdomain/zero/1.0/>. The ETH logo's two nested `<g>` wrappers are
flattened into each path's own `fill` with identical pixels; `btc.svg` is unmodified.
