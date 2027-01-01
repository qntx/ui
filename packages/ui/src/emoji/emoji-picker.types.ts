import type { ReactNode } from "react";

import type { SkinTone } from "@qntx/ui-emoji";

export type EmojiPickerCategoryKey =
  | "smileys"
  | "people"
  | "animals"
  | "food"
  | "travel"
  | "activities"
  | "objects"
  | "symbols"
  | "flags";

/** Required caller-supplied localized UI copy; `@qntx/ui/emoji-picker` ships zero English defaults. */
export type EmojiPickerStrings = {
  readonly searchLabel: string;
  readonly searchPlaceholder: string;
  readonly clearSearch: string;
  readonly recent: string;
  readonly categoriesLabel: string;
  readonly sourceTabsLabel: string;
  readonly skinToneLabel: string;
  readonly resultsLabel: string;
  readonly emptyTitle: string;
  readonly emptyDescription?: string | undefined;
  readonly categories: Readonly<Record<EmojiPickerCategoryKey, string>>;
  readonly skinTones: Readonly<Record<"default" | SkinTone, string>>;
};

export type EmojiPickerItem =
  | {
      readonly kind: "glyph";
      readonly key: string;
      readonly glyph: string;
      readonly label: string;
    }
  | {
      readonly kind: "image";
      readonly key: string;
      readonly src: string;
      readonly stillSrc?: string | undefined;
      readonly label: string;
      readonly width?: number | undefined;
      readonly height?: number | undefined;
    };

export type EmojiPickerSectionLayout = "emoji" | "pack" | "media";

export type EmojiPickerSectionAction = {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean | undefined;
  readonly testID?: string | undefined;
};

export type EmojiPickerEmpty = {
  readonly title: string;
  readonly description?: string | undefined;
};

export type EmojiPickerSection = {
  readonly key: string;
  readonly title: string;
  readonly icon?:
    | { readonly glyph: string }
    | { readonly src: string; readonly alt: string }
    | undefined;
  readonly items: ReadonlyArray<EmojiPickerItem>;
  readonly layout?: EmojiPickerSectionLayout | undefined;
  readonly kicker?: string | undefined;
  readonly subtitle?: string | undefined;
  readonly action?: EmojiPickerSectionAction | undefined;
};

export type EmojiPickerSource = {
  readonly key: string;
  readonly label: string;
  readonly sections: ReadonlyArray<EmojiPickerSection>;
  readonly search?: ((query: string) => ReadonlyArray<EmojiPickerItem>) | undefined;
  readonly skinTones?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly empty?: EmojiPickerEmpty | undefined;
  readonly onEndReached?: (() => void) | undefined;
};

export type EmojiPickerRootProps = {
  readonly sources: ReadonlyArray<EmojiPickerSource>;
  readonly strings: EmojiPickerStrings;
  readonly source?: string | undefined;
  readonly onSourceChange?: ((key: string) => void) | undefined;
  readonly query?: string | undefined;
  readonly onQueryChange?: ((query: string) => void) | undefined;
  readonly skinTone?: SkinTone | undefined;
  readonly onSkinToneChange?: ((tone: SkinTone | undefined) => void) | undefined;
  readonly onSelect: (item: EmojiPickerItem) => void;
  readonly onLongPressItem?: ((item: EmojiPickerItem) => void) | undefined;
  readonly animate?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
  readonly children: ReactNode;
};

export type EmojiPickerHeaderProps = {
  readonly className?: string | undefined;
  readonly children: ReactNode;
};

export type EmojiPickerSearchProps = {
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};

export type EmojiPickerSkinToneProps = {
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};

export type EmojiPickerTabsProps = {
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};

export type EmojiPickerGridProps = {
  readonly columns?: number | undefined;
  readonly emptyState?: ReactNode;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};

export type UnicodeEmojiSourceOptions = {
  readonly locale: string;
  readonly skinTone?: SkinTone | undefined;
  readonly recent?: ReadonlyArray<string> | undefined;
  readonly maxRecent?: number | undefined;
  readonly strings: EmojiPickerStrings;
  readonly customItems?: ReadonlyArray<EmojiPickerItem> | undefined;
  readonly key?: string | undefined;
  readonly label?: string | undefined;
  readonly searchLimit?: number | undefined;
};
