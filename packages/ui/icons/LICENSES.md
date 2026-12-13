# Icon licenses

Every `*-line.svg` / `*-fill.svg` in this directory except
`bookmarks-line.svg`, `bookmarks-fill.svg`, `drawer-line.svg`, `theme-line.svg` and
`wallet-line.svg` is
copied from Solar Icons (`@iconify-json/solar` 1.2.13, the Iconify mirror of the
Solar Icon Set by 480 Design). Line glyphs come from the Solar Linear style. Fill glyphs pair a Solar Bold
interior with the Solar Linear outer contour as a stroke node, so the active
glyph's outline always coincides with the line glyph's (`bookmarks-fill.svg`,
`like-fill.svg`, `profile-fill.svg`, `chat-fill.svg`,
`play-fill.svg`, `pause-fill.svg`, `skip-previous-fill.svg` and
`skip-next-fill.svg` fill the
line contour itself instead). Solar Icons are published under CC BY 4.0 —
<https://creativecommons.org/licenses/by/4.0/>. The package is vendored by copy
— it is not a dependency — so these files carry no runtime requirements beyond
this notice. Glyphs are unmodified except colour normalisation (`fill`/`stroke`
values are rewritten to `currentColor` so icons tint from CSS color) and the
fill composition above; `chat-line.svg` additionally drops the three-dot
subpath of `solar:chat-round-dots-linear` to match `reply-line.svg`.

The `bookmarks-*` pair, `theme-line.svg` and `grip-line.svg` are original glyphs
drawn for this project in the Solar style (24-unit grid, round caps/joins); they are
not Solar assets and carry no third-party licence. `drawer-line.svg` is an original glyph
drawn for this project after Threads' two-bar menu (two 2.25-unit round-capped
bars); it carries no third-party licence.

`wallet-line.svg` is Lucide's `wallet-cards` (`lucide-static` 1.65.0), published
under the ISC License — <https://lucide.dev/license>. Copyright (c) for portions
of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT); all other
copyright (c) for Lucide are held by Lucide Contributors 2022. Unmodified except
colour normalisation and moving the stroke attributes onto a wrapping group.

Attribution required by CC BY 4.0: Solar Icons — 480 Design, licensed under
Creative Commons Attribution 4.0 International.

| File in this directory   | Solar source                                   |
| ------------------------ | ---------------------------------------------- |
| `home-line.svg`          | `solar:home-linear`                            |
| `home-fill.svg`          | `solar:home-bold`                              |
| `explore-line.svg`       | `solar:magnifer-linear`                        |
| `explore-fill.svg`       | `solar:magnifer-bold`                          |
| `notifications-line.svg` | `solar:bell-linear`                            |
| `notifications-fill.svg` | `solar:bell-bold`                              |
| `chat-line.svg`          | `solar:chat-round-dots-linear`                 |
| `chat-fill.svg`          | `solar:chat-round-dots-bold`                   |
| `articles-line.svg`      | `solar:document-text-linear`                   |
| `articles-fill.svg`      | `solar:document-text-bold`                     |
| `profile-line.svg`       | `solar:user-linear`                            |
| `profile-fill.svg`       | `solar:user-bold`                              |
| `more-line.svg`          | `solar:menu-dots-bold`                         |
| `menu-line.svg`          | `solar:menu-dots-bold`                         |
| `reply-line.svg`         | `solar:chat-round-linear`                      |
| `repost-line.svg`        | `solar:repeat-linear`                          |
| `like-line.svg`          | `solar:heart-linear`                           |
| `like-fill.svg`          | `solar:heart-bold`                             |
| `share-line.svg`         | `solar:export-linear`                          |
| `back-line.svg`          | `solar:arrow-left-linear`                      |
| `backspace-line.svg`     | `solar:backspace-linear`                       |
| `close-line.svg`         | `solar:close-linear`                           |
| `compose-line.svg`       | `solar:pen-new-square-linear`                  |
| `note-line.svg`          | `solar:notes-linear`                           |
| `quote-line.svg`         | `solar:quote-linear`                           |
| `plus-line.svg`          | `solar:add-linear`                             |
| `media-line.svg`         | `solar:gallery-linear`                         |
| `poll-line.svg`          | `solar:chart-2-linear`                         |
| `emoji-line.svg`         | `solar:smile-circle-linear`                    |
| `settings-line.svg`      | `solar:settings-linear`                        |
| `verified-line.svg`      | `solar:verified-check-linear`                  |
| `link-line.svg`          | `solar:link-linear`                            |
| `copy-line.svg`          | `solar:copy-linear`                            |
| `qr-line.svg`            | `solar:qr-code-linear`                         |
| `lock-line.svg`          | `solar:lock-linear`                            |
| `mute-line.svg`          | `solar:muted-linear`                           |
| `report-line.svg`        | `solar:flag-linear`                            |
| `delete-line.svg`        | `solar:trash-bin-minimalistic-linear`          |
| `pin-line.svg`           | `solar:pin-linear`                             |
| `check-line.svg`         | `solar:check-linear`                           |
| `clock-line.svg`         | `solar:clock-circle-linear`                    |
| `display-line.svg`       | `solar:palette-linear`                         |
| `language-line.svg`      | `solar:globe-linear`                           |
| `globe-line.svg`         | `solar:global-linear`                          |
| `info-line.svg`          | `solar:info-circle-linear`                     |
| `caret-down-line.svg`    | `solar:alt-arrow-down-linear`                  |
| `caret-right-line.svg`   | `solar:alt-arrow-right-linear`                 |
| `arrow-up-line.svg`      | `solar:arrow-up-linear`                        |
| `arrow-down-line.svg`    | `solar:arrow-down-linear`                      |
| `play-line.svg`          | `solar:play-linear`                            |
| `play-fill.svg`          | `solar:play-linear` (filled interior)          |
| `pause-line.svg`         | `solar:pause-linear`                           |
| `pause-fill.svg`         | `solar:pause-linear` (filled interior)         |
| `speaker-high-line.svg`  | `solar:volume-loud-linear`                     |
| `offline-line.svg`       | `solar:wi-fi-cross-linear`                     |
| `eye-slash-line.svg`     | `solar:eye-closed-linear`                      |
| `send-line.svg`          | `solar:plain-3-linear`                         |
| `swap-line.svg`          | `solar:transfer-horizontal-linear`             |
| `scan-line.svg`          | `solar:scanner-linear`                         |
| `mention-line.svg`       | `solar:mention-circle-linear`                  |
| `highlight-line.svg`     | `solar:highlighter-linear`                     |
| `warning-line.svg`       | `solar:danger-triangle-linear`                 |
| `options-line.svg`       | `solar:tuning-square-2-linear`                 |
| `camera-line.svg`        | `solar:camera-linear`                          |
| `retry-line.svg`         | `solar:refresh-linear`                         |
| `skip-previous-line.svg` | `solar:skip-previous-linear`                   |
| `skip-previous-fill.svg` | `solar:skip-previous-linear` (filled interior) |
| `skip-next-line.svg`     | `solar:skip-next-linear`                       |
| `skip-next-fill.svg`     | `solar:skip-next-linear` (filled interior)     |
| `music-line.svg`         | `solar:music-note-linear`                      |
| `queue-line.svg`         | `solar:playlist-minimalistic-linear`           |
| `download-line.svg`      | `solar:download-minimalistic-linear`           |
| `backspace-line.svg`     | `solar:backspace-linear`                       |
