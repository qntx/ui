import type { ReactElement } from "react";
import { Text as RNText } from "react-native";

import { fontScale } from "@qntx/ui-tokens";

import { useCn } from "../provider/ui-hooks";
import { canNestText, TextAncestorContext, useNestedText } from "./text-ancestor";
import type { TextProps } from "./text.types";

export function Text({
  children,
  className = "",
  role,
  numberOfLines,
  adjustsFontSizeToFit,
  minimumFontScale,
  ellipsizeMode,
  selectable,
  dir,
  onPress,
  onTextLayout,
  accessibilityLabel,
  testID,
  maxFontSizeMultiplier = fontScale.content,
}: TextProps): ReactElement {
  const cn = useCn();
  const nested = useNestedText();
  const marksDescendants = !nested && canNestText(children);
  return (
    <RNText
      className={cn(nested ? undefined : "text-body", className)}
      accessibilityRole={role === "heading" ? "header" : role === "alert" ? "alert" : undefined}
      accessibilityLiveRegion={role === "alert" ? "polite" : undefined}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      minimumFontScale={minimumFontScale}
      ellipsizeMode={ellipsizeMode}
      selectable={selectable}
      onPress={onPress}
      onTextLayout={onTextLayout}
      style={dir === undefined ? undefined : { writingDirection: dir }}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
    >
      {marksDescendants ? <TextAncestorContext value>{children}</TextAncestorContext> : children}
    </RNText>
  );
}
