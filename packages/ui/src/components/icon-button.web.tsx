import type { ReactElement, ReactNode } from "react";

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
  resolveIconButton,
} from "./icon-button-spec";
import type {
  IconButtonFaceProps,
  IconButtonProps,
  IconButtonTone,
  IconButtonVariant,
} from "./icon-button.types";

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
    <div className="flex" style={{ width: diameter, height: diameter }}>
      <GlassSurface
        interactive
        blur={blur}
        className="border-glass-highlight shadow-float flex size-full items-center justify-center rounded-full border"
      >
        {children}
      </GlassSurface>
    </div>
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
  if (variant === "glass") {
    return (
      <div
        className={cn("inline-flex", className)}
        style={{ width: diameter, height: diameter }}
        data-testid={testID}
      >
        <DrawnGlassCircle diameter={diameter} blur={blur}>
          {glyphNode}
        </DrawnGlassCircle>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "inline-flex items-center justify-center rounded-full",
        ICON_BUTTON_CIRCLE[variant].base,
        className,
      )}
      style={{ width: diameter, height: diameter }}
      data-testid={testID}
    >
      {glyphNode}
    </div>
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
  const { hitSlop } = resolveIconButton(size);
  const dimmed =
    disabled === true
      ? ICON_BUTTON_DISABLED_CLASS
      : accessibilityDisabled === true
        ? ICON_BUTTON_A11Y_DISABLED_CLASS
        : undefined;
  const hover =
    disabled === true || variant === "glass" ? undefined : ICON_BUTTON_CIRCLE[variant].hover;

  return (
    <Pressable
      feedback="control"
      ref={ref}
      className={cn(
        "relative inline-flex items-center justify-center rounded-full",
        hover,
        dimmed,
        className,
      )}
      disabled={disabled}
      accessibilityDisabled={accessibilityDisabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      expanded={expanded}
      checked={checked}
      onPress={onPress}
      testID={testID}
    >
      {/* The invisible overhang keeps the click target at 44px on the smaller sizes. */}
      {hitSlop > 0 ? (
        <span aria-hidden className="absolute" style={{ inset: -hitSlop }} />
      ) : undefined}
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
