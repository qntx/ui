import {
  Button as SwiftButton,
  HStack,
  Host,
  RNHostView,
  Text as SwiftText,
} from "@expo/ui/swift-ui";
import {
  accessibilityIdentifier,
  accessibilityLabel as accessibilityLabelModifier,
  buttonBorderShape,
  buttonStyle,
  contentShape,
  disabled as disabledModifier,
  font,
  foregroundStyle,
  frame,
  padding,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import type { ReactElement } from "react";
import { Platform, View as RNView } from "react-native";

import { useTokenColor } from "../hooks/token-color";
import { Icon } from "../primitives/icon";
import { ICON_CONTEXTS } from "../primitives/icon-spec";
import type { GlassPillButtonProps } from "./glass-pill-button.types";
import { DrawnGlassPillButton } from "./glass-pill-drawn";
import { IOS_GLASS_BUTTON_LABEL_INSET } from "./icon-button-spec";

/** The system bar button's height — the same 44pt as the glass icon button beside it. */
const NATIVE_HEIGHT = 44;
const LABEL_SIZE = 16;
const PADDING_PT = 14;
const GLYPH_PX = ICON_CONTEXTS.inline.px;

/**
 * A capsule bar button on a glass surface (the Back pill). On iOS 26+ the system glass button style
 * owns the press response — lift, highlight and activation on release; the plain style was rejected
 * because it dims the label. The optional RN glyph is hosted inside the button label, so the glass,
 * glyph and label answer the press as one. Older iOS and Android keep the drawn pill.
 */
export function GlassPillButton(props: GlassPillButtonProps): ReactElement {
  const { label, icon, tone, disabled, accessibilityLabel, onPress, testID } = props;
  const ink = useTokenColor(tone === "danger" ? "text-danger" : "text-ink");
  if (Platform.OS === "ios" && isLiquidGlassAvailable()) {
    return (
      <RNView style={{ alignSelf: "flex-start" }}>
        <Host
          matchContents={{ horizontal: true }}
          ignoreSafeArea="all"
          style={{ height: NATIVE_HEIGHT }}
        >
          <SwiftButton
            onPress={onPress}
            modifiers={[
              buttonStyle("glass"),
              buttonBorderShape("capsule"),
              accessibilityLabelModifier(accessibilityLabel ?? label),
              ...(testID === undefined ? [] : [accessibilityIdentifier(testID)]),
              ...(disabled === true ? [disabledModifier()] : []),
            ]}
          >
            <HStack
              spacing={4}
              modifiers={[
                padding({ horizontal: PADDING_PT }),
                frame({
                  minHeight: NATIVE_HEIGHT - IOS_GLASS_BUTTON_LABEL_INSET * 2,
                  maxHeight: NATIVE_HEIGHT - IOS_GLASS_BUTTON_LABEL_INSET * 2,
                }),
                contentShape(shapes.capsule()),
              ]}
            >
              {icon === undefined ? undefined : (
                <RNHostView matchContents>
                  <RNView
                    pointerEvents="none"
                    style={{
                      width: GLYPH_PX,
                      height: GLYPH_PX,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon
                      name={icon}
                      size="inline"
                      className={tone === "danger" ? "text-danger" : "text-ink"}
                      mirrorInRtl
                    />
                  </RNView>
                </RNHostView>
              )}
              <SwiftText
                modifiers={[
                  font({ size: LABEL_SIZE, weight: "semibold" }),
                  ...(ink === undefined ? [] : [foregroundStyle(ink)]),
                ]}
              >
                {label}
              </SwiftText>
            </HStack>
          </SwiftButton>
        </Host>
      </RNView>
    );
  }
  return (
    <DrawnGlassPillButton
      label={label}
      icon={icon}
      tone={tone}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      testID={testID}
    />
  );
}
