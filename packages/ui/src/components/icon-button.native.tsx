import { Button as SwiftButton, HStack, Host, RNHostView } from "@expo/ui/swift-ui";
import {
  accessibilityHint as accessibilityHintModifier,
  accessibilityIdentifier,
  accessibilityLabel as accessibilityLabelModifier,
  buttonBorderShape,
  buttonStyle,
  contentShape,
  disabled as disabledModifier,
  frame,
  glassEffect,
  shapes,
} from "@expo/ui/swift-ui/modifiers";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { Platform, View as RNView } from "react-native";

import { GlassSurface } from "../primitives/glass-surface";
import { IconShape } from "../primitives/icon";
import type { IconSource } from "../primitives/icon.types";
import { Pressable } from "../primitives/pressable";
import { useCn } from "../provider/ui-hooks";
import {
  ICON_BUTTON_A11Y_DISABLED_CLASS,
  ICON_BUTTON_CIRCLE,
  ICON_BUTTON_DISABLED_CLASS,
  iconButtonGlyphClass,
  IOS_GLASS_BUTTON_LABEL_INSET,
  resolveIconButton,
} from "./icon-button-spec";
import type {
  IconButtonFaceProps,
  IconButtonProps,
  IconButtonTone,
  IconButtonVariant,
} from "./icon-button.types";

function nativeGlass(): boolean {
  return Platform.OS === "ios" && isLiquidGlassAvailable();
}

function Glyph({
  icon,
  variant,
  tone,
  selected,
  mirrorInRtl,
  px,
  stroke,
}: {
  icon: IconSource;
  variant: IconButtonVariant;
  tone: IconButtonTone;
  selected?: boolean | undefined;
  mirrorInRtl?: boolean | undefined;
  px: number;
  stroke: number;
}): ReactElement {
  return (
    <IconShape
      name={icon}
      px={px}
      stroke={stroke}
      active={selected}
      colorClassName={iconButtonGlyphClass(variant, tone, selected)}
      mirrorInRtl={mirrorInRtl}
    />
  );
}

function DrawnGlassCircle({
  diameter,
  blur,
  children,
}: {
  diameter: number;
  blur: boolean | undefined;
  children: ReactNode;
}): ReactElement {
  return (
    <RNView style={{ width: diameter, height: diameter }}>
      <GlassSurface
        interactive
        blur={blur}
        className="border-glass-highlight shadow-float size-full items-center justify-center rounded-full border"
      >
        {children}
      </GlassSurface>
    </RNView>
  );
}

/**
 * One iOS 26 liquid-glass circle. The system glass button style owns the press response — lift,
 * highlight and activation on release; the plain style was rejected because it dims the label. The
 * glyph is hosted inside the button label, so the circle and the glyph move as one. Without
 * `ignoreSafeArea` the hosting controller pads the host by however far it overlaps the status-bar
 * inset when it lays out (expo/expo#46278).
 */
function NativeGlassCircle({
  diameter,
  interactive,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  disabled,
  testID,
  glyph,
  glyphTestID,
}: {
  diameter: number;
  interactive?: boolean | undefined;
  onPress?: (() => void) | undefined;
  accessibilityLabel?: string | undefined;
  accessibilityHint?: string | undefined;
  disabled?: boolean | undefined;
  testID?: string | undefined;
  glyph: ReactNode;
  glyphTestID?: string | undefined;
}): ReactElement {
  const pressable = interactive === true && onPress !== undefined;
  const label = (
    <HStack
      modifiers={[
        frame({
          width: pressable ? diameter - IOS_GLASS_BUTTON_LABEL_INSET * 2 : diameter,
          height: pressable ? diameter - IOS_GLASS_BUTTON_LABEL_INSET * 2 : diameter,
        }),
        contentShape(shapes.circle()),
        ...(pressable
          ? []
          : [
              glassEffect({
                glass: { variant: "regular", interactive: interactive === true },
                shape: "circle" as const,
              }),
            ]),
      ]}
    >
      <RNHostView matchContents>
        <RNView
          pointerEvents="none"
          style={{
            width: diameter,
            height: diameter,
            alignItems: "center",
            justifyContent: "center",
          }}
          {...(glyphTestID === undefined ? {} : { testID: glyphTestID })}
        >
          {glyph}
        </RNView>
      </RNHostView>
    </HStack>
  );
  return (
    <Host style={{ width: diameter, height: diameter }} ignoreSafeArea="all">
      {pressable ? (
        <SwiftButton
          onPress={onPress}
          modifiers={[
            buttonStyle("glass"),
            buttonBorderShape("circle"),
            accessibilityLabelModifier(accessibilityLabel ?? ""),
            ...(accessibilityHint === undefined
              ? []
              : [accessibilityHintModifier(accessibilityHint)]),
            ...(disabled === true ? [disabledModifier(true)] : []),
            ...(testID === undefined ? [] : [accessibilityIdentifier(testID)]),
          ]}
        >
          {label}
        </SwiftButton>
      ) : (
        label
      )}
    </Host>
  );
}

/** The non-interactive circle-and-glyph look — for triggers where another element owns the press. */
export function IconButtonFace({
  icon,
  variant = "plain",
  size = "lg",
  tone = "ink",
  selected,
  mirrorInRtl,
  blur,
  className,
  testID,
}: IconButtonFaceProps): ReactElement {
  const cn = useCn();
  const { diameter, glyph } = resolveIconButton(size);
  const glyphNode = (
    <Glyph
      icon={icon}
      variant={variant}
      tone={tone}
      selected={selected}
      mirrorInRtl={mirrorInRtl}
      px={glyph.px}
      stroke={glyph.stroke}
    />
  );
  if (variant === "glass" && nativeGlass()) {
    return (
      <RNView
        {...(className === undefined ? {} : { className })}
        style={{ width: diameter, height: diameter }}
        {...(testID === undefined ? {} : { testID })}
      >
        <NativeGlassCircle diameter={diameter} glyph={glyphNode} />
      </RNView>
    );
  }
  if (variant === "glass") {
    return (
      <RNView
        {...(className === undefined ? {} : { className })}
        style={{ width: diameter, height: diameter }}
        {...(testID === undefined ? {} : { testID })}
      >
        <DrawnGlassCircle diameter={diameter} blur={blur}>
          {glyphNode}
        </DrawnGlassCircle>
      </RNView>
    );
  }
  return (
    <RNView
      className={cn(
        "items-center justify-center rounded-full",
        ICON_BUTTON_CIRCLE[variant].base,
        className,
      )}
      style={{ width: diameter, height: diameter }}
      {...(testID === undefined ? {} : { testID })}
    >
      {glyphNode}
    </RNView>
  );
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled,
  accessibilityDisabled,
  accessibilityHint,
  expanded,
  checked,
  variant = "plain",
  size = "lg",
  tone = "ink",
  selected,
  mirrorInRtl,
  blur,
  className,
  testID,
  ref,
}: IconButtonProps): ReactElement {
  const cn = useCn();
  const { diameter, glyph, hitSlop } = resolveIconButton(size);
  const dimmed =
    disabled === true
      ? ICON_BUTTON_DISABLED_CLASS
      : accessibilityDisabled === true
        ? ICON_BUTTON_A11Y_DISABLED_CLASS
        : undefined;

  if (variant === "glass" && nativeGlass()) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the shared host ref is a native view ref here
    const hostRef = ref as ComponentProps<typeof RNView>["ref"];
    return (
      <RNView
        {...(hostRef === undefined ? {} : { ref: hostRef })}
        className={cn(dimmed, className)}
        style={{ width: diameter, height: diameter }}
      >
        <NativeGlassCircle
          diameter={diameter}
          interactive
          onPress={onPress}
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint}
          disabled={disabled}
          testID={testID}
          glyphTestID={testID === undefined ? undefined : `${testID}-glyph`}
          glyph={
            <Glyph
              icon={icon}
              variant={variant}
              tone={tone}
              selected={selected}
              mirrorInRtl={mirrorInRtl}
              px={glyph.px}
              stroke={glyph.stroke}
            />
          }
        />
      </RNView>
    );
  }

  return (
    <Pressable
      feedback="control"
      ref={ref}
      className={cn("items-center justify-center", dimmed, className)}
      hitSlop={hitSlop}
      disabled={disabled}
      accessibilityDisabled={accessibilityDisabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      expanded={expanded}
      checked={checked}
      onPress={onPress}
      testID={testID}
    >
      <IconButtonFace
        icon={icon}
        variant={variant}
        size={size}
        tone={tone}
        selected={selected}
        mirrorInRtl={mirrorInRtl}
        blur={blur}
        testID={testID === undefined ? undefined : `${testID}-face`}
      />
    </Pressable>
  );
}
