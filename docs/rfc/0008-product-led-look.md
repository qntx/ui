# RFC 0008: the product leads the look

- Status: accepted in [#98](https://github.com/qntx/ui/issues/98)
- Author: QuantX
- Date: 2026-12-28
- Replaces the look, comparison rules and rollout order in [RFC 0005](0005-rebuild.md), [RFC 0006](0006-design-direction.md) and [RFC 0007](0007-architecture.md). The public theme API, package and host boundaries and checks before removing an export stay.

## 1. Why the plan changed

The offline studies left out faces, message bubbles and color. They could not tell us whether people could follow a conversation in Meowl. The rejected studies and their captures stay in Git history only.

## 2. Decisions

1. **Real screens decide the look.** Start with the Meowl inbox and conversation in [qntx/social](https://github.com/qntx/social). Judge each whole screen with production components and realistic content.
2. **The library follows.** A value or a shape enters the default theme after a product screen proved it. A component enters or changes when a product screen needs it.
3. **Keep working behavior and names.** Restyle in place. Change an interface only for a benefit a user or developer can observe. Follow RFC 0002 §8 for new work, but never rename an existing component or prop for consistency alone.
4. **One reference per screen.** The contract of a change names the screen of one leading product that sets the level. Reach it, ship it, then improve it again. A screen does not have to beat every reference in every detail.
5. **Ship often.** A `next` prerelease goes out when `main` has a change that a product needs. Exact versions, provenance, `latest` untouched. Stable releases keep their own approval.

## 3. The look

**Two layers.** Content is solid and lies on the page. Controls that stay in place, such as the top bar, the composer, the tab bar and menus, float above it as capsules or rounded panels. They use the glass of the platform where it exists, blur where that is cheap, and a solid surface everywhere else and when a person asks for less transparency. Apple gives the same rule: [no Liquid Glass in the content layer, and only on the most important controls](https://developer.apple.com/design/human-interface-guidelines/materials).

**Color belongs to people and bots.** Give their avatars and names color. Keep the surrounding interface neutral. Use one accent for the main action, the user’s own messages, unread indicators and active states. Reserve success, warning and danger colors for those meanings and always pair them with a label or symbol.

**Shape.** Capsules for buttons, chips, search and the composer. Keep nested corners concentric: subtract the gap from the outer radius to get the inner radius, down to zero.

| Part                                    | Radius |
| --------------------------------------- | ------ |
| bubble                                  | 18     |
| card, grouped list                      | 20     |
| card inset 8 in a card or 6 in a bubble | 12     |
| sheet, window                           | 26     |

**Surfaces.** A step of background and space separates groups. A hairline is allowed inside a dense list. Cards, messages and panes have no outline. Only a floating part has a shadow.

| Role                      | Light     | Dark      |
| ------------------------- | --------- | --------- |
| page                      | `#FFFFFF` | `#101013` |
| page behind groups        | `#F3F3F6` | `#050506` |
| group on that page        | `#FFFFFF` | `#1A1A1E` |
| fill                      | `#ECECF0` | `#242429` |
| fill, pressed or selected | `#E2E2E8` | `#313138` |
| text                      | `#121216` | `#F4F4F6` |
| secondary text            | `#5B5B66` | `#A9A9B4` |
| hairline                  | black 8%  | white 10% |
| accent under white text   | `#1F62F0` | `#2C67EC` |

**Type.** The system font on Apple platforms with PingFang SC for Chinese, Roboto on Android, Inter elsewhere. Reading text is 15 on the desktop and 16 to 17 on phones. At most three sizes and two weights in one region. Secondary text keeps 4.5:1. Numbers and times are tabular.

**Touch.** Targets are at least 44 pt on iOS and 48 dp on Android, also when the visible shape is smaller.

These values are the start. The product screens may correct them, and the correction lands here in the same change that moves the default theme.

## 4. The stack

Use Base UI on the web. On native, use Uniwind, Reanimated, system sheets and platform controls from SwiftUI and Compose. Share names, types, tokens and recipes, not the implementation of browser focus, portals or native gestures. HeroUI is a reference, not a dependency.

## 5. How a change is accepted

1. The contract names the screens that decide, the reference and the task of a person on each screen.
2. An independent reviewer reads the whole change on its exact head.
3. CI proves the stored screenshots on the same head.
4. A second independent session opens the screens before and after, next to the reference, and writes down what it sees first. It blocks what a person would notice: a wrong reading order, unreadable or covered parts, missing states, a step back.
5. Screens on iOS and Android are looked at before a stable release of the product. A change that did not verify them says so.

Comparisons with several libraries, blind sheets and scores are not part of a change. They are useful as research and must not hold up a product.

## 6. Order

1. A reliable gate, then the first `next` prerelease.
2. Meowl: own theme, whole-screen scenes, the new base look, the inbox, the conversation.
3. Meowl: settings and forms, menus and sheets, then feed and wallet.
4. The default theme takes over the proven values. Exports without an importer leave the library.
5. ovo desktop on the same parts, after its core is complete.
