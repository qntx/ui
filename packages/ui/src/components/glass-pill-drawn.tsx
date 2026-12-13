import type { ReactElement } from "react";

import { fontScale } from "@qntx/ui-tokens";

import { Icon } from "../primitives/icon";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { useCn } from "../provider/ui-hooks";
import type { GlassPillButtonProps } from "./glass-pill-button.types";

/** The drawn pill: a card-coloured capsule with the optional leading glyph and label. */
export function DrawnGlassPillButton({
  label,
  icon,
  tone,
  disabled,
  accessibilityLabel,
  onPress,
  testID,
}: GlassPillButtonProps): ReactElement {
  const cn = useCn();
  return (
    <Pressable
      feedback="control"
      className={cn(
        "bg-card min-h-11 flex-row items-center gap-1 rounded-full",
        icon === undefined ? "px-4" : "ps-3 pe-4",
        disabled === true && "opacity-40",
      )}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      onPress={onPress}
    >
      {icon === undefined ? undefined : (
        <Icon
          name={icon}
          size="inline"
          className={tone === "danger" ? "text-danger" : "text-ink"}
          mirrorInRtl
        />
      )}
      <Text
        className={cn("text-body font-semibold", tone === "danger" ? "text-danger" : "text-ink")}
        maxFontSizeMultiplier={fontScale.chrome}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}
