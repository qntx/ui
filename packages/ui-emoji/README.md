# @qntx/ui-emoji

Unicode emoji data for the qntx design system: the generated English and zh-Hans catalog, ranked search, emoji-only text classification, skin-tone and sequence helpers, content-addressed Fluent art resolution metadata, playback slots, and the bundled 160 px still assets.

The package is React-free and has no runtime dependencies. Resolution assets carry a sha256 and byte size, never an origin; renderers inject asset location. Unicode catalog, search and text helpers are exported from `@qntx/ui-emoji/catalog`; art resolution is exported from `@qntx/ui-emoji`. Bundled still files are addressable as `@qntx/ui-emoji/assets/160/<sha256>.webp`.

Documentation and consumer guides live in [docs/](https://github.com/qntx/ui/tree/main/docs).

## License

Licensed under the MIT License ([LICENSE](LICENSE) or <https://opensource.org/licenses/MIT>).

Unless you explicitly state otherwise, any contribution intentionally submitted for inclusion in this project shall be licensed as above, without any additional terms or conditions.

---

<div align="center">

A **[QuantX](https://qntx.org)** open-source project.

<a href="https://qntx.org"><img alt="QuantX" width="369" src="https://raw.githubusercontent.com/qntx/.github/main/profile/qntx.svg" /></a>

Code is law. We write both.

</div>
