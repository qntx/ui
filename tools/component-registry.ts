export type State =
  | "hovered"
  | "pressed"
  | "focus-visible"
  | "selected"
  | "checked"
  | "disabled"
  | "loading"
  | "invalid"
  | "open";
export type Part = {
  readonly states: Partial<Record<State, string>>;
} & ({ readonly kind: "content" } | { readonly kind: "action" | "control"; readonly role: string });

type Bundle = { readonly gzip: number; readonly dependencies: ReadonlyArray<string> };

export type Component = {
  readonly bundle: Bundle;
  readonly parts: Readonly<Record<string, Part>>;
  readonly behaviour: string;
  readonly apg: string;
  readonly contrast: ReadonlyArray<readonly [foreground: string, background: string]>;
  readonly specimens: Readonly<
    Record<"rest" | "rtl" | "reducedMotion" | "reducedTransparency" | "largeText", string>
  >;
};

export const components: Readonly<Record<string, Component>> = {};

/** Root-only context providers, never rendered controls or standalone entries. */
export const providers = ["GestureBoundary", "ScrollInset"] as const;

// Literal membership is read from the merge base without executing code from another revision.
export const legacy: ReadonlyArray<string> = [
  "ActionSheet",
  "ActionSheetSlot",
  "AddressText",
  "Amount",
  "AssetMark",
  "Audio",
  "Avatar",
  "AvatarStack",
  "BlurTarget",
  "BlurTargetProvider",
  "Button",
  "Card",
  "Checkbox",
  "Chip",
  "ChipRow",
  "ChromeBlurTargetProvider",
  "ConfirmDialog",
  "ConfirmDialogSlot",
  "ContextMenu",
  "Counter",
  "DateTimeField",
  "Dialog",
  "Divider",
  "EdgeFade",
  "EmptyState",
  "Entrance",
  "ErrorState",
  "Glass",
  "GlassPillButton",
  "GlassSurface",
  "GrowingTextInput",
  "HoverCard",
  "Icon",
  "IconButton",
  "IconButtonFace",
  "Image",
  "ImageViewer",
  "InfoRow",
  "InfoSection",
  "InlineImage",
  "InlineLink",
  "KeyboardAvoid",
  "KeyboardSticky",
  "LineChart",
  "Link",
  "List",
  "MenuButton",
  "NetworkMark",
  "NoticeRow",
  "NumericKeypad",
  "Path",
  "Pressable",
  "PressableSurface",
  "ProgressRing",
  "QrCode",
  "Rect",
  "RelativeTime",
  "ReorderList",
  "Reveal",
  "SafeArea",
  "ScopedTheme",
  "ScreenBlurTarget",
  "ScrollToTopScope",
  "ScrollView",
  "SegmentedControl",
  "SettingsRow",
  "SettingsSection",
  "SettingsSectionSlice",
  "SettingsSwitchRow",
  "Sheet",
  "SheetHeader",
  "SheetTitle",
  "ShellGestureBlocker",
  "Skeleton",
  "Slider",
  "SoftEdgeBand",
  "Spacer",
  "Spinner",
  "SquircleView",
  "Sticky",
  "StreamTap",
  "Svg",
  "Switch",
  "TabPager",
  "TabPagerHeader",
  "Text",
  "TextArea",
  "TextField",
  "ThemeSync",
  "ToastHost",
  "Tooltip",
  "TopBarScreen",
  "UiProvider",
  "UnreadDot",
  "Video",
  "View",
];

export const slug = (name: string): string =>
  name
    .replaceAll(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();

export const packedEntries = new Map(
  Object.entries(components).map(([name, entry]) => [name, entry.bundle]),
);
if (legacy.includes("Button")) {
  packedEntries.set("Button", {
    gzip: 100_170,
    dependencies: [
      "web/cn.mjs",
      "web/generated/icons.gen.mjs",
      "web/generated/tokens.gen.mjs",
      "web/provider/strings.mjs",
      "web/provider/ui-context.mjs",
      "web/provider/ui-hooks.mjs",
      "web/primitives/icon-names.mjs",
      "web/primitives/icon-spec.mjs",
      "web/primitives/icon.web.mjs",
      "web/primitives/interactive.web.mjs",
      "web/primitives/pressable.web.mjs",
      "web/primitives/spinner.web.mjs",
      "web/primitives/text-ancestor.mjs",
      "web/primitives/text.web.mjs",
      "web/primitives/view.web.mjs",
    ],
  });
}
