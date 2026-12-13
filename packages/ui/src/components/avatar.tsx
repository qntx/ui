import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import type { MediaSource } from "../media/source";
import { Image } from "../primitives/image";
import type { ImagePlaceholder } from "../primitives/image.types";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn, useUiStrings } from "../provider/ui-hooks";
import { avatarSizeClasses } from "./avatar-sizes";
import type { AvatarSize } from "./avatar-sizes";

/**
 * `xl` is the 134px web profile avatar; `xxl` the 80pt native one (X sizes differ per platform).
 * `post` is the note card's 46pt native/40px web avatar; `reply`/`child` are the thread reply
 * tree's 28pt/24pt avatars; `stack` is the 16pt "Show N more replies" stack avatar.
 */

export type AvatarProps = {
  src?: MediaSource | undefined;
  /**
   * Drawn instead of the initial until the picture loads, e.g. art generated from the person's key;
   * it should fill the circle (`absolute inset-0 size-full`).
   */
  fallback?: ReactNode | undefined;
  /** Used for the alt text and the initial-letter fallback. */
  name: string;
  size?: AvatarSize | undefined;
  placeholder?: ImagePlaceholder | undefined;
  /** 4px ring matching the page behind the profile header avatar. */
  ring?: boolean | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};

type LoadState = "pending" | "loaded" | "failed";

const INITIAL_CLASSES: Record<AvatarSize, string> = {
  xs: "text-2xs",
  sm: "text-xs",
  md: "text-body",
  lg: "text-lg",
  xl: "text-3xl",
  xxl: "text-3xl",
  post: "text-body",
  reply: "text-xs",
  child: "text-xs",
  stack: "text-2xs",
  fill: "text-hero",
};

export function Avatar({
  src,
  name,
  size = "md",
  placeholder,
  ring,
  className,
  testID,
  fallback,
}: AvatarProps): ReactElement {
  const cn = useCn();
  const strings = useUiStrings();
  // Keyed on src: a different src reads as pending until its own onLoad/onError lands.
  const [status, setStatus] = useState<{ src: string | undefined; state: LoadState }>({
    src,
    state: "pending",
  });
  const state = status.src === src ? status.state : "pending";
  const loaded = src !== undefined && state === "loaded";
  const alt = strings.avatarAlt(name);
  // The fallback stays mounted until the picture reports loaded — a pending or errored src never
  // leaves a bare circle, and a fallback stops costing once the real image covers it.
  return (
    <View
      className={cn(
        "bg-surface items-center justify-center overflow-hidden rounded-full",
        avatarSizeClasses[size],
        ring === true && "border-base border-4",
        className,
      )}
      role="img"
      accessibilityLabel={alt}
      testID={testID}
    >
      {loaded
        ? undefined
        : (fallback ?? (
            <Text className={cn("text-muted font-bold", INITIAL_CLASSES[size])}>
              {name.charAt(0).toUpperCase()}
            </Text>
          ))}
      {src !== undefined && state !== "failed" ? (
        <Image
          src={src}
          alt={alt}
          placeholder={placeholder}
          className="absolute inset-0 size-full"
          onLoad={() => {
            setStatus({ src, state: "loaded" });
          }}
          onError={() => {
            setStatus({ src, state: "failed" });
          }}
        />
      ) : null}
    </View>
  );
}

export type { AvatarSize } from "./avatar-sizes";
