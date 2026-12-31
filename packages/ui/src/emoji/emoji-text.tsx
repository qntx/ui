import type { ReactElement } from "react";

import { Text } from "../primitives/text";
import type { TextProps } from "../primitives/text.types";
import { Emoji } from "./emoji";
import { EmojiImage } from "./emoji-image";

/** One tokenized inline run inside `EmojiText`. */
export type EmojiTextPart =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "glyph"; readonly glyph: string; readonly alt?: string | undefined }
  | {
      readonly type: "image";
      readonly src: string | undefined;
      readonly stillSrc?: string | undefined;
      readonly alt: string;
    };

export type EmojiTextProps = Omit<TextProps, "children"> & {
  readonly parts: ReadonlyArray<EmojiTextPart>;
  readonly animate?: boolean | undefined;
};

/** Inline text block mixing plain text, Unicode emoji, and custom image emoji runs. */
export function EmojiText({ parts, animate = false, ...rest }: EmojiTextProps): ReactElement {
  const seen = new Map<string, number>();
  const keyedParts = parts.map((part) => {
    if (part.type === "text") {
      return { part, key: undefined };
    }
    const base = part.type === "glyph" ? `g:${part.glyph}` : `i:${part.src ?? ""}:${part.alt}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return { part, key: `${base}#${count}` };
  });
  return (
    <Text {...rest}>
      {keyedParts.map(({ part, key }) => {
        if (part.type === "text") {
          return part.text;
        }
        if (part.type === "glyph") {
          return (
            <Emoji key={key} glyph={part.glyph} alt={part.alt} size="inline" animate={animate} />
          );
        }
        return (
          <EmojiImage
            key={key}
            src={part.src}
            stillSrc={part.stillSrc}
            alt={part.alt}
            size="inline"
            animate={animate}
          />
        );
      })}
    </Text>
  );
}
