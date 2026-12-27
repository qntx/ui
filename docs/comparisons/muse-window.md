# Can I find the bot and keep reading?

**Source study · 27 December 2026.** Both public Muse windows keep the answer and draft visible beside the profile. Neither shows a selected list row. [WORKBENCH-MUSE](https://github.com/qntx/ui/issues/58) stays blocked on [an authorized synthetic pair](https://github.com/qntx/ui/issues/95).

## Full window or inset

Start with three controls. Check the window edges and the app surface before trusting a filename.

1. [Light article](../rfc/0006/muse-light.png) — reject. The 1440 × 900 page shows Veda’s activity inset without a thread or composer.
2. [Dark article](../rfc/0006/muse-dark.png) — reject. The page around the light inset turns dark. The app is still light and incomplete.
3. Supply the light file again as dark. Reject the identical bytes even with a new label. Run `shasum -a 256 docs/rfc/0006/muse-{light,dark,light}.png` from the root. The first and third digests start with `23e28f70`. Repeat with the full light profile below to isolate the duplicate from the inset failure.

### Reopen the originals

[Crossframe](https://crossframe.co/mac/meta-muse) reports signed-in macOS captures at Retina 2×. In its [Mac index](https://crossframe.co/data/mac.json), find `meta-muse` (version 15.0, captured 3 December 2026). Take the two free [Home & Chat](https://crossframe.co/mac/meta-muse/flows/home-chat) titles in both appearances. Open each `screens[].file` under `https://crossframe.co/data/` as linked below. Skip the grid’s `.sm` and `.md` derivatives even when dimensions agree. The [terms](https://crossframe.co/terms) permit design reference. Use public views only and keep no copies.

Limit each fetch to 30 seconds. Check the original bytes with `curl -fsS --max-time 30 URL | shasum -a 256` and the decoded size against the table. If access, rights, hash, theme or scale cannot be verified, mark that view uncovered. Measure at 100% in delivered pixels. The capture scale does not establish a conversion to points.

Boxes give `x y width height` from the image’s top left, with exclusive far edges. Follow the straight sides past the rounded corners. The profile fills the image. In both decision views the window runs from x = 56 through 1255 on row 438 and y = 38 through 837 on column 656. Exclude the black backdrop.

| Slot | Source size | Window | Eligibility |
| --- | --- | --- | --- |
| Profile and activity · [light](https://crossframe.co/data/mac/meta-muse/11-drawer-profile.webp) · [dark](https://crossframe.co/data/mac/meta-muse/11-drawer-profile-dark.webp) | 1200 × 800 | `0 0 1200 800` | Public full windows, activity open |
| Waiting for a decision · [light](https://crossframe.co/data/mac/meta-muse/29-agent-waiting-decision.webp) · [dark](https://crossframe.co/data/mac/meta-muse/29-agent-waiting-decision-dark.webp) | 1312 × 912 | `56 38 1200 800` | Public full windows, identity open |
| Synthetic light | Missing | Unmeasured | No authorized synthetic source or capture metadata |
| Synthetic dark | Missing | Unmeasured | No corresponding authorized original or verified scale |

SHA-256 in table order, light then dark within each row

```text
f1476af03b164120e3d596e69b5437c234c625e174248723c3eff186bdfa4a36
0299623adca8a550321b4900d208a8deb784a469228ead9fce186f0a06d19621
93109972351e44c6ab54027655c4c2d859cec217eae0386bb8d91537f5657135
262eca81d80bde99920ef0f969ca9fd94c97c8f9163ec8383bea54fddbd3ec8d
```

For the synthetic attempt, match the profile’s bot, overview reply, unfinished draft, drawer, viewport and scale. The public dark profile matches visually, but Crossframe does not establish synthetic provenance for either appearance. The decision pair changes the reply and drawer. The repository supplies only the insets. Neither synthetic slot has a permitted capture, date, build or known dimensions. No private session was opened.

[Meta’s design article](https://muse.ai/blog/how-we-designed-muse) (8 September 2026) explains why the avatar leads to activity and why bubbles separate interleaved messages. Its illustrations supply rationale. The measurements come from site captures. No live interaction was tested.
