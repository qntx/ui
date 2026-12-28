# RFC 0008: the product leads the look

- Status: accepted in [#98](https://github.com/qntx/ui/issues/98)
- Author: QuantX
- Date: 2026-12-28
- Replaces: RFC 0005 R2, R5 to R8, §4.3 and §5. RFC 0006 D2 to D4, the values of its §3 and its §§4 to 6. RFC 0007 "Adoption and removal", "Dependency order" and the comparison requirements. The public theme API of RFC 0006, the package and host boundaries of RFC 0007 and the component conventions of RFC 0002 §8 stay.

## 1. Why the plan changed

Between 2026-12-23 and 2026-12-28 this repository gained about 1,900 lines of component source and 10,400 lines of documents, tools and tests. The products still run `0.1.0`. No person saw a better screen.

Three causes:

1. **The look was studied outside the product.** Five offline studies had no faces, no bubbles and no color. They looked like a web form. The conversation in Meowl already followed the geometry of a leading messenger and never served as the base.
2. **The values worked against the goal.** Achromatic surfaces, small radii and dense controls suit a code tool. The references that the owner chose have faces, soft shapes and controls that float above the content.
3. **Nothing could finish.** Each component had to beat every leading library in blind comparisons before a product could use it.

## 2. Decisions

1. **The product is the canvas.** A look is decided on whole screens of a shipping product, with the production components and realistic content. The first screens are the inbox and the conversation of Meowl.
2. **The library follows.** A value or a shape enters the default theme after a product screen proved it. A component enters or changes when a product screen needs it.
3. **Working behavior stays.** We restyle in place. A component gets a new interface only when a person or a caller gains something observable. A consistent name alone is not a gain, because each rename touches hundreds of files in the products.
4. **One reference per screen.** The contract of a change names the screen of one leading product that sets the level. Reach it, ship it, then improve it again. A screen does not have to beat every reference in every detail.
5. **Ship often.** A `next` prerelease goes out when `main` has a change that a product needs. Exact versions, provenance, `latest` untouched. Stable releases keep their own approval.

## 3. The look

**Two layers.** Content is solid and lies on the page. Controls that stay in place, such as the top bar, the composer, the tab bar and menus, float above it as capsules or rounded panels. They use the glass of the platform where it exists, blur where that is cheap, and a solid surface everywhere else and when a person asks for less transparency. Apple gives the same rule: [no Liquid Glass in the content layer, and only on the most important controls](https://developer.apple.com/design/human-interface-guidelines/materials).

**Color belongs to people.** Avatars and names carry color, for bots as well. The interface around them is neutral. One accent marks the main action, the own message, unread and what is on. Success, warning and danger appear only with that meaning and never as color alone.

**Shape.** Capsules for buttons, chips, search and the composer. An inner radius is never larger than the outer one minus the gap between them.

| Part                           | Radius |
| ------------------------------ | ------ |
| bubble                         | 18     |
| card, grouped list             | 20     |
| card inside a card or a bubble | 12     |
| sheet, window                  | 26     |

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

| Question                     | Decision                                                                         | Reason                                                                                                                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Web behavior                 | Base UI                                                                          | In use and proven in the products. Four common controls cost 65 kB gzip against 81 kB for the same four of HeroUI 3.2.9, measured on 2026-12-28 with one minified bundle each. |
| Native rendering             | Uniwind, Reanimated, native sheet, SwiftUI and Compose controls where they exist | Real platform behavior. A drawn copy of a switch or a menu is never as good.                                                                                                   |
| HeroUI Native 1.1.2          | Reference                                                                        | It has the same base as we do and a mature look. Its interface differs from its own web version, so it would not give us one interface.                                        |
| One source for all platforms | No                                                                               | Browser forms, focus and portals differ from gestures and system sheets. We share names, types, tokens and recipes.                                                            |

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
