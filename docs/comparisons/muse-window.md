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

| Slot                                                                                                                                                                                             | Source size | Window           | Eligibility                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | ---------------- | ------------------------------------------------------ |
| Profile and activity · [light](https://crossframe.co/data/mac/meta-muse/11-drawer-profile.webp) · [dark](https://crossframe.co/data/mac/meta-muse/11-drawer-profile-dark.webp)                   | 1200 × 800  | `0 0 1200 800`   | Public full windows, activity open                     |
| Waiting for a decision · [light](https://crossframe.co/data/mac/meta-muse/29-agent-waiting-decision.webp) · [dark](https://crossframe.co/data/mac/meta-muse/29-agent-waiting-decision-dark.webp) | 1312 × 912  | `56 38 1200 800` | Public full windows, identity open                     |
| Synthetic light                                                                                                                                                                                  | Missing     | Unmeasured       | No authorized synthetic source or capture metadata     |
| Synthetic dark                                                                                                                                                                                   | Missing     | Unmeasured       | No corresponding authorized original or verified scale |

The SHA-256 digests follow table order, light then dark within each row.

```text
f1476af03b164120e3d596e69b5437c234c625e174248723c3eff186bdfa4a36
0299623adca8a550321b4900d208a8deb784a469228ead9fce186f0a06d19621
93109972351e44c6ab54027655c4c2d859cec217eae0386bb8d91537f5657135
262eca81d80bde99920ef0f969ca9fd94c97c8f9163ec8383bea54fddbd3ec8d
```

I checked the two public pairs and the repository for a synthetic thread. The dark profile matches the light profile’s bot, overview reply, unfinished draft, drawer, viewport and reported scale. The decision pair changes the reply and drawer. Neither pair has documented synthetic provenance. The repository supplies only the insets. I stopped before accessing any private session. Both synthetic slots lack a capture date, build, dimensions, scale and bounds.

[Meta’s design article](https://muse.ai/blog/how-we-designed-muse) (8 September 2026) explains why the avatar leads to activity and why bubbles separate interleaved messages. Its illustrations supply rationale. The measurements come from site captures. No live interaction was tested.

## Find the bot and resume reading

Cover filenames, source labels and occurrences of the bot name. Keep the avatar and status visible. View the complete decision window then the profile in light, and the profile then the decision in dark. Reverse the sequence. Point to the identity group, summarize the last reply and identify the next action before touching the draft. Reveal the names to check attribution. Then inspect the regions at 1× and swap sides with each reference. Mark unreadable or disputed observations uncovered.

### Whole windows

I knew the sources before masking. These observations need an independent repeat.

- **Profile.** In both orders the right-aligned blue question led me back to the five-line answer below it, especially in dark. The right drawer groups the avatar, Muse and Connected above the activity log. The reply describes background work and checking back for a decision or result. Resume the unfinished draft at the bottom. The activity tab shows the completed overview but hides the identity cards.
- **Decision.** In light the saturated red and blue cards drew me right first. In dark the bright browser preview drew me up first. Swapping order did not remove either distraction. The same Muse identity sits above the cards, which replace the activity log. The reply reports a completed logout but explains that clearing site data needs the reader’s help. Choose between taking over and leaving the session signed out. Both choices sit inside the reply, above an unrelated draft. The preview text is unreadable at 1×.

Neither drawer covers the last message or draft. Earlier text at the top is clipped. The left strip contains navigation icons and Chats is collapsed. A selected bot row, the thread with the drawer closed and the effect of opening a panel on scroll position are uncovered.

### Check the edges

Measure the thread as the entire centre pane between the two vertical rules, excluding both rules. Include floating controls in the pane and both choices in the decision bubble. Measure fills through straight edges, excluding shadows. Each row below held in light and dark.

| Window   | Bot list | Thread           | Last reply        | Composer         |
| -------- | -------- | ---------------- | ----------------- | ---------------- |
| Profile  | Absent   | `78 0 762 800`   | `102 562 597 132` | `94 726 730 58`  |
| Decision | Absent   | `134 38 762 800` | `158 414 597 318` | `150 764 730 58` |

For a one-pixel check in the profile, scan row 403 for the rules, row 620 and column 411 for the reply, row 755 and column 512 for the composer. Add 56 to the columns and 38 to the rows for the decision. In both windows the reply starts 24 px into the pane, the composer 16 px in. The taller answer starts 186 px higher and leaves the same 32 px gap before the draft.

### Compare only the regions in [RFC 0006 §4](../rfc/0006-design-direction.md#4-scenes)

I viewed the following pairs with Muse on the left, then on the right, in both appearances. The reading cues survived the swap. The [pinned references](../rfc/0006-design-direction.md#bots) use different tasks and scales, so these observations cannot rank products.

- **Grok guide** ([light](../rfc/0006/grok-light.png) · [dark](../rfc/0006/grok-dark.png)). The 672 × 45 field uses 15/20 type and one 28 px action at each end. In Muse the draft still reads left to right from add to send, but a microphone competes with send at the trailing edge. Muse’s exact type metrics and the guide’s filled state are uncovered.
- **Dots conversation** ([light](../rfc/0006/dots-light.png) · [dark](../rfc/0006/dots-dark.png)). Left replies and a right outgoing bubble make the turn legible even without names. Muse leaves 16 px between the overview question and answer. In dark the reply edge is subtler than in Dots. At window-relative (550, 570) versus (800, 400), Muse goes from 31 to 24 per RGB channel, against the 15-level step in the Dots illustration. Alignment carries more of the grouping.
- **Dots list** ([light](../rfc/0006/dots-list-light.png) · [dark](../rfc/0006/dots-list-dark.png)). Aligned titles and quieter second lines separate tasks without rules. The profile’s activity rows use the same cues, with extra time labels. They identify work. Neither list establishes which bot is selected. The decision view has no such rows.

**Test** a persistent avatar and name at the thread edge, followed by the reply, any decision and then the composer. Check whether the reader can name the bot and explain the next step with the drawer shut, without opening it or editing the draft.

**Reject** relying on a prominent profile drawer alone for identity. The decision cards pull attention away from the unresolved question, and closing the drawer would remove the only consistent name group visible in these examples.

Keyboard focus, announcements, bilingual wrapping, motion and recovery after an action need an interactive task. A caret in the light decision draft cannot prove focus order. No component, theme or scene is selected here.
