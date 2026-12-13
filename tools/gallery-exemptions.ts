/**
 * `@qntx/ui` exports that the gallery intentionally does not cover — each reason states what the
 * export is and where its visuals are already exercised, so a stale entry fails check-gallery.
 */
export const GALLERY_EXEMPTIONS: Readonly<Record<string, string>> = {
  UiProvider: "context provider; every specimen renders through its locale, class and glyph inputs",
  View: "layout primitive with no own styling; every specimen renders inside it",
  ScrollView: "layout primitive; the gallery page itself scrolls through it",
  Spacer: "whitespace primitive with no pixels of its own",
  SafeArea: "inset provider; the app shell owns the only meaningful rendering",
  KeyboardAvoid: "behaviour wrapper around the software keyboard, no visual of its own",
  KeyboardSticky: "behaviour wrapper that pins children to the keyboard, no visual of its own",
  Sticky: "positioning behaviour wrapper; the top bar specimens exercise it",
  List: "virtualized list needing data and height; page-level consumers own its visual frame",
  Pressable: "unstyled press target; its press visuals are covered by PressableSurface",
  IconButtonFace: "the IconButton specimens render the same face",
  Entrance: "mount animation wrapper; visual is motion over children, not a static state",
  Reveal: "scroll-driven animation wrapper; visual is motion over children, not a static state",
  ScrollToTopScope: "context provider; shell behaviour tests cover its scrolling contract",
  BlurTarget: "Android blur source marker; the Glass specimens sample it",
  BlurTargetProvider: "context provider for BlurTarget; the Glass specimens sample it",
  ChromeBlurTargetProvider: "context provider for BlurTarget; the Glass specimens sample it",
  ScreenBlurTarget: "Android blur source marker; the Glass specimens sample it",
  ShellGestureBlocker: "gesture guard with no own visuals; ChipRow wraps its scroller in it",
  ThemeSync: "applies the resolved theme to the document root; no renderable subtree",
  ScopedTheme: "theme wrapper with no own visuals; every state block renders through it",
  Svg: "SVG element passthrough; drawn by the Icon and QrCode specimens",
  Rect: "SVG element passthrough; drawn by the Icon and QrCode specimens",
  Path: "SVG element passthrough; drawn by the Icon and QrCode specimens",
  StreamTap: "video gesture layer; its visuals belong to the Video specimens",
  ActionSheetSlot: "lazy slot wrapper; the ActionSheet specimen renders the sheet body",
  ConfirmDialogSlot: "lazy slot wrapper; the ConfirmDialog specimen renders the dialog",
};
