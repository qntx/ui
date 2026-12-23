/**
 * The resolution contract for Unicode emoji art. Assets are content-addressed by sha256 and carry
 * their byte size; the package never names an origin, host or URL — the render layer injects asset
 * location.
 */
export type EmojiAsset = { readonly sha256: string; readonly bytes: number };

export type EmojiResolution =
  | {
      readonly type: "animated";
      readonly key: string;
      readonly still: EmojiStill;
      readonly animated: EmojiAsset & { readonly durationMs: number };
    }
  | { readonly type: "static"; readonly key: string; readonly still: EmojiStill }
  | { readonly type: "system"; readonly glyph: string };

export type EmojiStill = EmojiAsset & { readonly bundled: boolean };

export type EmojiArt = Exclude<EmojiResolution, { readonly type: "system" }>;
