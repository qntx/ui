export type ParityReason = {
  readonly match: RegExp;
  readonly reason: string;
};

export const PARITY_REASONS: ReadonlyArray<ParityReason> = [
  {
    match: /^gallery-actions-IconButton-Grid-375-(light|dark)\.png$/,
    reason:
      "Only isolated subpixel rasterization of the unchanged explore glyph differs; the specimen, glyph data, sizes and colours are the same, so this is gallery-frame raster noise rather than a product change.",
  },
  {
    match: /^gallery-content-Amount-Units-375-(light|dark)\.png$/,
    reason:
      "Only isolated subpixel rasterization inside the nested unit spans differs; the Amount specimen, markup, typography tokens and colours are unchanged.",
  },
  {
    match: /^gallery-content-AssetMark-/,
    reason:
      "USDC and Base brand artwork stays out of the org package for licensing reasons (RFC §9.1); the specimen uses neutral generated coin and square logo stand-ins instead.",
  },
  {
    match: /^gallery-content-NetworkMark-/,
    reason:
      "The Base brand mark stays out of the org package for licensing reasons (RFC §9.1); the specimen uses a neutral generated square logo stand-in instead.",
  },
  {
    match:
      /^gallery-(content-ReorderList-Single|forms-Slider-Default|forms-TextField-Multiline|identity-Avatar-Fallback|media-Audio-(Idle|LongDuration|PlayingShaped)|settings-SettingsRow-Bare)-375-dark\.png$/,
    reason:
      "The seed image still rasterizes muted text or glyphs at the older #7D7D7D dark value, while the seed token at the compared commit and qntx/ui both use the contrast-corrected #8C8C8C.",
  },
  {
    match: /^gallery-settings-SettingsRow-Variants-375-light\.png$/,
    reason:
      "The seed image still rasterizes muted text or glyphs at the older #737373 light value, while the seed token at the compared commit and qntx/ui both use the contrast-corrected #707070.",
  },
  {
    match: /^gallery-identity-AvatarStack-/,
    reason:
      "Avatar.seed became Avatar.fallback (RFC §7.9): Meowl-generated identity art is no longer drawn by the org package, so the seeded avatars render fallback initials instead.",
  },
  {
    match: /^gallery-navigation-TopBarScreen-WithBack-/,
    reason:
      "The glass top bar fades in only after window scroll; the social gallery frame was scrolled while the standalone qntx frame is at scrollY 0, so the seed shows the scrolled glass material and qntx shows the documented transparent top state.",
  },
  {
    match: /^gallery-overlays-Sheet-ScrollableList-/,
    reason:
      "The popup is fixed in the viewport while the element screenshot is only a 32px host-frame strip; social's extra locale control shifts that strip downward, so it clips Row 4 instead of Row 1. The measured sheet height and list scrollTop are unchanged.",
  },
  {
    match: /^gallery-settings-SettingsSectionSlice-List-375-dark\.png$/,
    reason:
      "Only isolated antialiasing on the unchanged card outline, note glyph and carets differs; the specimen, geometry, glyph data and colours are the same.",
  },
  {
    match: /^gallery-surfaces-EdgeFade-/,
    reason:
      "The specimen chips moved from Meowl-only zap/like/repost roles to core warning/danger/gain tokens; the fade geometry is unchanged.",
  },
  {
    match: /^gallery-surfaces-Glass-Default-375-light\.png$/,
    reason:
      "The seed image still has the older repost-green wash (#00BA7C at 20%); the compared seed tokens and qntx/ui use the light accent #008932 at 20%, producing the duller green strip.",
  },
  {
    match: /^gallery-surfaces-LineChart-/,
    reason:
      "The specimen series colour moved from the Meowl-only repost role to the core gain token; the series geometry is unchanged.",
  },
  {
    match: /^gallery-surfaces-SoftEdgeBand-/,
    reason:
      "The specimen chips moved from Meowl-only zap/like/repost roles to core warning/danger/gain tokens; the band geometry is unchanged.",
  },
];
